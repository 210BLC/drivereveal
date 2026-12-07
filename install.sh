#!/bin/bash
# DriveReveal – Installation (Helper + Setup-Guide)
#   curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/main/install.sh | bash
#
# 1. Installiert ~/Applications/DriveReveal.app, die gdreveal://-Links öffnet:
#    Drive-ID in der lokalen Datenbank von Google Drive für Desktop nachschlagen (nur lesend),
#    Datei im Finder zeigen, Pfad in die Zwischenablage kopieren.
# 2. Öffnet den Setup-Guide, der durch die Installation der Chrome-Erweiterung
#    (Chrome Web Store) und den ersten Test führt.

REPO_TAR="https://github.com/210BLC/drivereveal/archive/refs/heads/main.tar.gz"
EXT_ID="iknocnonekkjnaediooknfenddlnokio"
STORE_URL="https://chromewebstore.google.com/detail/$EXT_ID"
APP="$HOME/Applications/DriveReveal.app"
SUPPORT="$HOME/Library/Application Support/DriveReveal"
GUIDE="$SUPPORT/guide"
OLD_EXT="$SUPPORT/Chrome-Extension"

step() { printf '\n\033[1;34m▸ %s\033[0m\n' "$1"; }
fail() { printf '\n\033[1;31m✗ %s\033[0m\n' "$1"; exit 1; }

[ "$(uname)" = "Darwin" ] || fail "DriveReveal läuft nur auf dem Mac."

printf '\n\033[1;35mDriveReveal\033[0m – Installation\n'

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

step "Dateien laden"
curl -fsSL "$REPO_TAR" | tar -xz -C "$TMP" || fail "Download fehlgeschlagen – Internetverbindung prüfen."
SRC=$(ls -d "$TMP"/drivereveal-*/ 2>/dev/null | head -1)
[ -d "$SRC/guide" ] || fail "Download unvollständig."
echo "  ✓"

step "Google Drive für Desktop prüfen"
if ls "$HOME"/Library/Application\ Support/Google/DriveFS/*/metadata_sqlite_db >/dev/null 2>&1; then
  echo "  ✓ gefunden"
else
  echo "  ⚠︎ Nicht gefunden – DriveReveal funktioniert, sobald Google Drive für Desktop läuft."
fi

step "Alte Version entfernen"
pkill -9 -f "DriveReveal.app/Contents" >/dev/null 2>&1 || true
rm -rf "$APP"
mkdir -p "$HOME/Applications"
echo "  ✓"

step "Helper-App erstellen"

cat > "$TMP/main.applescript" <<'EOF'
on open location theURL
	set scriptPath to (POSIX path of (path to me)) & "Contents/Resources/reveal.sh"
	do shell script "/bin/bash " & quoted form of scriptPath & " " & quoted form of theURL
end open location

on run
	display dialog "DriveReveal ist installiert." & return & return & "In Chrome bei einer Drive-Datei auf »In Finder öffnen« klicken (oder ⌥⇧F)." buttons {"OK"} default button 1 with title "DriveReveal"
end run
EOF
osacompile -o "$APP" "$TMP/main.applescript" || fail "Helper-App konnte nicht erstellt werden."

cat > "$APP/Contents/Resources/reveal.sh" <<'EOF'
#!/bin/bash
URL="$1"

notify() {
  osascript -e 'on run a' -e 'display notification (item 2 of a) with title "DriveReveal" subtitle (item 1 of a)' -e 'end run' "$1" "$2" >/dev/null 2>&1
}
joinpath() { local IFS=/; echo "$*"; }

ID=$(printf '%s' "$URL" | sed -E 's#^gdreveal://([A-Za-z0-9_-]+).*#\1#')
if [ -z "$ID" ] || [ "$ID" = "$URL" ]; then notify "Kein Drive-Link" "Im Link wurde keine Datei-ID gefunden."; exit 0; fi

if [ "$ID" = "ping" ]; then
  mkdir -p "$HOME/Library/Application Support/DriveReveal" && touch "$HOME/Library/Application Support/DriveReveal/ping.ok"
  if ls "$HOME"/Library/Application\ Support/Google/DriveFS/*/metadata_sqlite_db >/dev/null 2>&1; then
    notify "Alles bereit ✓" "DriveReveal funktioniert. Öffne eine Drive-Datei und klicke »In Finder öffnen«."
  else
    notify "Helper läuft ✓" "Jetzt noch Google Drive für Desktop starten und anmelden."
  fi
  exit 0
fi

FOUND=""
LASTREL=""
HAVE_DB=0
for DB in "$HOME"/Library/Application\ Support/Google/DriveFS/*/metadata_sqlite_db; do
  [ -f "$DB" ] || continue
  HAVE_DB=1

  TITLES=()
  while IFS= read -r t; do TITLES+=("$t"); done < <(sqlite3 -readonly "$DB" "
    WITH RECURSIVE chain(sid, depth) AS (
      SELECT stable_id, 0 FROM items WHERE id='$ID' AND is_tombstone=0
      UNION ALL
      SELECT p.parent_stable_id, c.depth+1
        FROM stable_parents p JOIN chain c ON p.item_stable_id = c.sid
       WHERE c.depth < 64
    )
    SELECT i.local_title FROM chain c JOIN items i ON i.stable_id = c.sid
    ORDER BY c.depth DESC;" 2>/dev/null)
  [ ${#TITLES[@]} -eq 0 ] && continue

  REL_ALL=$(joinpath "${TITLES[@]}")
  REL_SUB=""
  [ ${#TITLES[@]} -gt 1 ] && REL_SUB=$(joinpath "${TITLES[@]:1}")
  LASTREL="$REL_ALL"

  for M in "$HOME"/Library/CloudStorage/GoogleDrive-*; do
    [ -d "$M" ] || continue
    for PREFIX in "" "Geteilte Ablagen" "Shared drives" "Meine Ablage" "My Drive" "Andere Computer" "Other computers"; do
      for REL in "$REL_ALL" "$REL_SUB"; do
        [ -z "$REL" ] && continue
        if [ -z "$PREFIX" ]; then C="$M/$REL"; else C="$M/$PREFIX/$REL"; fi
        if [ -e "$C" ]; then FOUND="$C"; break 4; fi
      done
    done
  done
done

if [ -z "$FOUND" ]; then
  if [ "$HAVE_DB" = "0" ]; then
    notify "Drive für Desktop fehlt" "Google Drive für Desktop starten und anmelden."
  elif [ -n "$LASTREL" ]; then
    printf '%s' "$LASTREL" | pbcopy
    notify "Nicht lokal gefunden" "Drive-Pfad kopiert: $LASTREL"
  else
    notify "Nicht in deinem Drive" "Nur »Für mich freigegeben«? Verknüpfung in »Meine Ablage« hinzufügen."
  fi
  exit 0
fi

printf '%s' "$FOUND" | pbcopy
if [ -d "$FOUND" ]; then open "$FOUND"; else open -R "$FOUND"; fi
notify "${FOUND##*/}" "Pfad in die Zwischenablage kopiert"
EOF
chmod +x "$APP/Contents/Resources/reveal.sh"

# App-Icon
[ -f "$SRC/DriveReveal.icns" ] && cp "$SRC/DriveReveal.icns" "$APP/Contents/Resources/applet.icns"

# gdreveal:// registrieren
PL="$APP/Contents/Info.plist"
PB=/usr/libexec/PlistBuddy
$PB -c "Set :CFBundleIdentifier ch.drivereveal.helper" "$PL" 2>/dev/null || $PB -c "Add :CFBundleIdentifier string ch.drivereveal.helper" "$PL"
$PB -c "Set :CFBundleName DriveReveal" "$PL" 2>/dev/null || true
$PB -c "Add :LSUIElement bool true" "$PL" 2>/dev/null || true
$PB -c "Delete :CFBundleURLTypes" "$PL" 2>/dev/null || true
$PB -c "Add :CFBundleURLTypes array" "$PL"
$PB -c "Add :CFBundleURLTypes:0 dict" "$PL"
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLName string DriveReveal" "$PL"
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PL"
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string gdreveal" "$PL"

codesign --force --deep -s - "$APP" >/dev/null 2>&1 || true
touch "$APP"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP"
echo "  ✓ $APP"

# ---------- old developer-mode version (before the Web Store) ----------
OLD_LOADED=0
for PREF in "$HOME"/Library/Application\ Support/Google/Chrome/*/Preferences \
            "$HOME"/Library/Application\ Support/Google/Chrome/*/Secure\ Preferences; do
  [ -f "$PREF" ] && grep -Fq "$OLD_EXT" "$PREF" 2>/dev/null && OLD_LOADED=1 && break
done
if [ "$OLD_LOADED" = "1" ]; then
  osascript <<'OSA' >/dev/null 2>&1
tell me to activate
display dialog "Vorher noch kurz aufräumen 🧹" & return & return & "In Chrome ist noch die alte Test-Version von DriveReveal geladen. Auf der Erweiterungsseite bei »DriveReveal« auf »Entfernen« klicken – danach installierst du die neue Version aus dem Chrome Web Store." buttons {"Erweiterungsseite öffnen"} default button 1 with title "DriveReveal"
OSA
  open -a "Google Chrome" "chrome://extensions/" >/dev/null 2>&1 || true
fi

# ---------- setup guide ----------
step "Setup-Guide öffnen"
mkdir -p "$SUPPORT"
rm -rf "$GUIDE" "$SUPPORT/ping.ok"
cp -R "$SRC/guide" "$GUIDE"
echo "  ✓ Der Guide ist oben rechts offen – folge einfach den Schritten dort."

START=$(date +%s)
osascript -l JavaScript "$GUIDE/guide.js" "$GUIDE" "$EXT_ID" "$STORE_URL" "$SUPPORT" >/dev/null 2>"$TMP/guide.log"
RC=$?
ELAPSED=$(( $(date +%s) - START ))

if [ "$RC" != "0" ] && [ "$ELAPSED" -lt 8 ]; then
  # Guide window could not open – simple dialogs instead
  echo "  (Guide-Fenster nicht verfügbar – einfache Variante)"
  osascript <<OSA >/dev/null 2>&1
tell me to activate
display dialog "Helper installiert ✓" & return & return & "Jetzt die Chrome-Erweiterung hinzufügen:" & return & "1.  Auf »Weiter« klicken – der Chrome Web Store öffnet sich" & return & "2.  »Zu Chrome hinzufügen« → »Erweiterung hinzufügen«" & return & return & "Danach öffnet sich die DriveReveal-Seite: dort »Jetzt testen«." buttons {"Weiter"} default button 1 with title "DriveReveal"
OSA
  open -a "Google Chrome" "$STORE_URL" >/dev/null 2>&1 || open "$STORE_URL"
fi

printf '\n\033[1;32m✓ Fertig!\033[0m Dieses Fenster kannst du schliessen.\n\n'
