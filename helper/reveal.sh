#!/bin/bash
# DriveReveal helper – shows a Google Drive item in Finder.
#
#   reveal.sh <Drive-ID>   look up the item, show it in Finder, copy its local path
#   reveal.sh ping         connection test (writes a marker for the setup guide)
#
# Prints exactly one status word on stdout:
#   revealed | opened | notlocal | ambiguous | badname | incomplete | notindrive | nodb | invalid | pong
#
# Security rules:
#   • Called only by the DriveReveal native messaging host, which Chrome starts only for the
#     DriveReveal extension. There is no URL scheme – websites cannot reach this script.
#   • Only a strict Drive ID is accepted; anything else is rejected before any command runs.
#   • Drive for Desktop's database is read read-only, in sqlite's -safe mode, ignoring ~/.sqliterc.
#   • File and folder names from Drive are never trusted: empty names, . / .., slashes, control,
#     zero-width and bidi characters are rejected, and the final path must lie inside the Drive folder.
#   • Identity is proven with the Drive item ID that Drive for Desktop stores on local items
#     (com.google.drivefs.item-id#S): either on the item itself or, if the item has none, on its
#     nearest tagged parent folder. Untagged files are never trusted; an untagged folder is only
#     used if it is the single exact match. Anything unclear is reported, never guessed.
#   • Nothing is ever launched or executed: items are only shown in Finder via NSWorkspace
#     (reveal / open a plain folder window). Apps, packages and links are only revealed.
#   • No network access. Writes only the clipboard and the ping marker.

export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
PATH=/usr/bin:/bin:/usr/sbin:/sbin

SQLITE=/usr/bin/sqlite3
OSASCRIPT=/usr/bin/osascript
OPEN=/usr/bin/open
PBCOPY=/usr/bin/pbcopy
XATTR=/usr/bin/xattr
ID_ATTR='com.google.drivefs.item-id#S'

ARG="$1"
SUPPORT="$HOME/Library/Application Support/DriveReveal"

notify() {
  "$OSASCRIPT" -e 'on run a' -e 'display notification (item 2 of a) with title "DriveReveal" subtitle (item 1 of a)' -e 'end run' "$1" "$2" >/dev/null 2>&1
}
finish() { printf '%s\n' "$1"; exit 0; }
have_db() { ls "$HOME"/Library/Application\ Support/Google/DriveFS/*/metadata_sqlite_db >/dev/null 2>&1; }

# ---------- 1. strict argument check ----------
case "$ARG" in *$'\n'* | *$'\r'*) ARG="" ;; esac

if [ "$ARG" = "ping" ]; then
  mkdir -p "$SUPPORT" && touch "$SUPPORT/ping.ok"
  if have_db; then
    notify "Alles bereit ✓" "DriveReveal funktioniert. Öffne eine Drive-Datei und klicke »In Finder öffnen«."
  else
    notify "Helper läuft ✓" "Jetzt noch Google Drive für Desktop starten und anmelden."
  fi
  finish pong
fi

if ! [[ "$ARG" =~ ^[A-Za-z0-9_-]{10,128}$ ]]; then
  notify "Kein gültiger Drive-Link" "Der Link enthält keine gültige Datei-ID."
  finish invalid
fi
ID="$ARG"

# ---------- helpers ----------
joinpath() { local IFS=/; printf '%s' "$*"; }

bad_name() {
  case "$1" in "" | . | .. | */*) return 0 ;; esac
  [[ "$1" == *[[:cntrl:]]* ]] && return 0
  return 1
}

# Physical path of $1 with all parent directories resolved (the item itself is not followed).
physical() {
  local dir
  dir=$(cd -P -- "$(dirname -- "$1")" 2>/dev/null && pwd -P) || return 1
  printf '%s/%s' "$dir" "$(basename -- "$1")"
}

# Drive item ID stored on the local item by Drive for Desktop (empty if none).
item_id_of() { "$XATTR" -s -p "$ID_ATTR" "$1" 2>/dev/null | tr -d '\n'; }

# Proves which Drive item a candidate path is, using the Drive item IDs on the local items.
#   $1: base folder the chain starts in, $2: first chain index used in the path (0 = full, 1 = without top)
# Prints: item (the item itself carries our ID) | ancestor (nearest tagged parent is the right folder)
#         mismatch (tag belongs to another item) | unknown (no tags at all)
verify_candidate() {
  local base="$1" start="$2" n=${#TITLES[@]} j path tag
  local -a levels
  path="$base"
  for ((j = start; j < n; j++)); do path="$path/${TITLES[j]}"; levels[j]="$path"; done
  tag=$(item_id_of "${levels[n-1]}")
  if [ -n "$tag" ]; then
    if [ "$tag" = "$ID" ]; then echo item; else echo mismatch; fi
    return
  fi
  for ((j = n - 2; j >= start; j--)); do
    tag=$(item_id_of "${levels[j]}")
    if [ -n "$tag" ]; then
      if [ "$tag" = "${IDS[j]}" ]; then echo ancestor; else echo mismatch; fi
      return
    fi
  done
  echo unknown
}

contains() {   # contains <value> <array elements...>
  local needle="$1" v
  shift
  for v in "$@"; do [ "$v" = "$needle" ] && return 0; done
  return 1
}

# Could this be opened as a plain folder? (directory, no link, no extension, no app layout)
folder_candidate() {
  local p="$1"
  [ -d "$p" ] && [ ! -L "$p" ] || return 1
  case "${p##*/}" in *.*) return 1 ;; esac
  [ -e "$p/Contents/Info.plist" ] && return 1
  [ -e "$p/Contents/MacOS" ] && return 1
  return 0
}

# Show the item in Finder without ever launching anything.
#   folder mode: open a Finder window for a plain folder (re-checked: never a package)
#   reveal mode: select the item in its parent folder
show_in_finder() {
  local mode="$1" p="$2" r
  r=$("$OSASCRIPT" -l JavaScript -e '
function run(a) {
  ObjC.import("AppKit");
  const ws = $.NSWorkspace.sharedWorkspace, mode = a[0], p = a[1];
  if (mode === "folder" && !ws.isFilePackageAtPath(p)) {
    if (ws.selectFileInFileViewerRootedAtPath(null, p)) return "opened";
  }
  ws.activateFileViewerSelectingURLs($([$.NSURL.fileURLWithPath(p)]));
  return "revealed";
}' "$mode" "$p" 2>/dev/null)
  case "$r" in
    opened | revealed) printf '%s' "$r" ;;
    *) "$OPEN" -R "$p" >/dev/null 2>&1; printf 'revealed' ;;   # fallback: reveal only
  esac
}

SAFE=""
"$SQLITE" -init /dev/null -batch -safe :memory: 'select 1' >/dev/null 2>&1 && SAFE="-safe"

# ---------- 2. look up the item and its parent folders ----------
SEP=/                      # separator between ID and name: IDs never contain "/", names with "/" are //BAD//
VERIFIED=""
ANCESTOR=()                # untagged item, but its nearest tagged parent folder is the right one
UNVERIFIED=()              # untagged folders without any tagged parent (exact path matches only)
LASTREL=""
HAVE_DB=0
BADNAME=0
INCOMPLETE=0
INDRIVE=0

for DB in "$HOME"/Library/Application\ Support/Google/DriveFS/*/metadata_sqlite_db; do
  [ -f "$DB" ] || continue
  HAVE_DB=1

  IDS=()
  TITLES=()
  ROWS=0
  STATE=ok
  while IFS= read -r row; do
    ROWS=$((ROWS + 1))
    case "$row" in *"$SEP"*) ;; *) STATE=bad; continue ;; esac
    IDS+=("${row%%"$SEP"*}")
    TITLES+=("${row#*"$SEP"}")
  done < <("$SQLITE" -init /dev/null -batch -list -noheader -readonly $SAFE "$DB" "
    WITH RECURSIVE chain(sid, depth) AS (
      SELECT (SELECT stable_id FROM items WHERE id = '$ID' AND is_tombstone = 0 ORDER BY stable_id LIMIT 1), 0
       WHERE EXISTS (SELECT 1 FROM items WHERE id = '$ID' AND is_tombstone = 0)
      UNION ALL
      SELECT (SELECT p.parent_stable_id FROM stable_parents p
               WHERE p.item_stable_id = c.sid ORDER BY p.parent_stable_id LIMIT 1), c.depth + 1
        FROM chain c
       WHERE c.depth < 64
         AND EXISTS (SELECT 1 FROM stable_parents p WHERE p.item_stable_id = c.sid)
    )
    SELECT coalesce(i.id, '') || '/' || CASE
             WHEN i.stable_id IS NULL THEN '//MISSING//'
             WHEN i.local_title IS NULL OR i.local_title = '' OR i.local_title IN ('.', '..')
               OR instr(i.local_title, '/') > 0
               OR instr(CAST(i.local_title AS BLOB), x'00') > 0
               OR i.local_title GLOB ('*[' || char(1) || '-' || char(31) || char(127) || '-' || char(159) || ']*')
               OR i.local_title GLOB ('*[' || char(0x061C, 0x200B, 0x200E, 0x200F, 0x2028, 0x2029, 0x202A, 0x202B,
                                                   0x202C, 0x202D, 0x202E, 0x2060, 0x2066, 0x2067, 0x2068, 0x2069,
                                                   0xFEFF) || ']*')
             THEN '//BAD//' ELSE i.local_title END
      FROM chain c LEFT JOIN items i ON i.stable_id = c.sid
     ORDER BY c.depth DESC;" 2>/dev/null)
  [ "$ROWS" -eq 0 ] && continue
  INDRIVE=1
  [ "$STATE" = ok ] && [ ${#TITLES[@]} -eq "$ROWS" ] || { BADNAME=1; continue; }

  for t in "${TITLES[@]}"; do
    if [ "$t" = "//MISSING//" ]; then INCOMPLETE=1; continue 2; fi
    if [ "$t" = "//BAD//" ] || bad_name "$t"; then BADNAME=1; continue 2; fi
  done
  [ "${IDS[${#IDS[@]}-1]}" = "$ID" ] || { BADNAME=1; continue; }   # last row must be the item itself

  REL_ALL=$(joinpath "${TITLES[@]}")
  LASTREL="$REL_ALL"

  for M in "$HOME"/Library/CloudStorage/GoogleDrive-*; do
    [ -d "$M" ] || continue
    MREAL=$(cd -P -- "$M" 2>/dev/null && pwd -P) || continue
    for PREFIX in "" "Geteilte Ablagen" "Shared drives" "Meine Ablage" "My Drive" "Andere Computer" "Other computers"; do
      if [ -z "$PREFIX" ]; then BASE="$M"; else BASE="$M/$PREFIX"; fi
      for START in 0 1; do                                          # 1 = without the top folder
        [ "$START" -lt ${#TITLES[@]} ] || continue
        C="$BASE/$(joinpath "${TITLES[@]:$START}")"
        [ -e "$C" ] || [ -L "$C" ] || continue
        P=$(physical "$C") || continue
        case "$P" in "$MREAL"/*) ;; *) continue ;; esac          # must stay inside the Drive folder
        case "${P##*/}" in "" | . | ..) continue ;; esac
        case "$(verify_candidate "$BASE" "$START")" in
          item)     VERIFIED="$P"; break 4 ;;                      # proven: this is the item
          ancestor) contains "$P" "${ANCESTOR[@]}" || ANCESTOR+=("$P") ;;
          unknown)  # untagged files are never trusted; untagged folders only as exact full-path match
                    if [ "$START" = 0 ] && [ -d "$P" ] && [ ! -L "$P" ]; then
                      contains "$P" "${UNVERIFIED[@]}" || UNVERIFIED+=("$P")
                    fi ;;
          *)        ;;                                             # mismatch: a different Drive item
        esac
      done
    done
  done
done

# ---------- 3. result ----------
FOUND=""
if [ -n "$VERIFIED" ]; then
  FOUND="$VERIFIED"
elif [ ${#ANCESTOR[@]} -eq 1 ]; then
  FOUND="${ANCESTOR[0]}"
elif [ ${#ANCESTOR[@]} -eq 0 ] && [ ${#UNVERIFIED[@]} -eq 1 ]; then
  FOUND="${UNVERIFIED[0]}"
fi

if [ -z "$FOUND" ]; then
  if [ "$HAVE_DB" = 0 ]; then
    notify "Drive für Desktop fehlt" "Google Drive für Desktop starten und anmelden."
    finish nodb
  elif [ ${#ANCESTOR[@]} -gt 1 ] || [ ${#UNVERIFIED[@]} -gt 1 ]; then
    printf '%s' "$LASTREL" | "$PBCOPY"
    notify "Nicht eindeutig" "Mehrere lokale Treffer – Drive-Pfad kopiert: $LASTREL"
    finish ambiguous
  elif [ "$BADNAME" = 1 ]; then
    notify "Ungewöhnlicher Dateiname" "Aus Sicherheitsgründen bitte diese Datei direkt in Drive suchen."
    finish badname
  elif [ "$INCOMPLETE" = 1 ]; then
    notify "Ordnerangaben unvollständig" "Drive für Desktop kennt nicht alle Ordner – bitte direkt in Drive suchen."
    finish incomplete
  elif [ "$INDRIVE" = 1 ] && [ -n "$LASTREL" ]; then
    printf '%s' "$LASTREL" | "$PBCOPY"
    notify "Nicht lokal gefunden" "Drive-Pfad kopiert: $LASTREL"
    finish notlocal
  else
    notify "Nicht in deinem Drive" "Nur »Für mich freigegeben«? Verknüpfung in »Meine Ablage« hinzufügen."
    finish notindrive
  fi
fi

printf '%s' "$FOUND" | "$PBCOPY"
if folder_candidate "$FOUND"; then MODE=folder; else MODE=reveal; fi
RESULT=$(show_in_finder "$MODE" "$FOUND")
notify "${FOUND##*/}" "Pfad in die Zwischenablage kopiert"
finish "$RESULT"
