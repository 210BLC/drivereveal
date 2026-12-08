#!/bin/bash
# DriveReveal – Installation (Helper + Setup-Guide)
#
#   curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/<COMMIT>/install.sh | bash -s -- <COMMIT>
#
# Everything is loaded from that one fixed commit and checked against the SHA-256 checksums
# below before anything is installed – a later change on GitHub cannot alter what this installs.
#
# 1. Installs ~/Applications/DriveReveal.app with the helper and registers it as the Chrome
#    native messaging host "ch.drivereveal.helper". Chrome starts it only for the DriveReveal
#    extension; websites cannot reach it.
# 2. Opens the setup guide (Chrome Web Store extension + first test).

main() {
  local COMMIT="$1"
  local REPO_RAW="https://raw.githubusercontent.com/210BLC/drivereveal"
  local EXT_ID="iknocnonekkjnaediooknfenddlnokio"
  local HOST_NAME="ch.drivereveal.helper"
  local STORE_URL="https://chromewebstore.google.com/detail/$EXT_ID"
  local APP="$HOME/Applications/DriveReveal.app"
  local RES="$APP/Contents/Resources"
  local SUPPORT="$HOME/Library/Application Support/DriveReveal"
  local GUIDE="$SUPPORT/guide"
  local OLD_EXT="$SUPPORT/Chrome-Extension"
  local LSREGISTER=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister

  step() { printf '\n\033[1;34m▸ %s\033[0m\n' "$1"; }
  fail() { printf '\n\033[1;31m✗ %s\033[0m\n' "$1"; exit 1; }

  [ "$(uname)" = "Darwin" ] || fail "DriveReveal läuft nur auf dem Mac."
  case "$HOME" in /Users/?*) [ -d "$HOME" ] || fail "Benutzerordner nicht gefunden." ;; *) fail "Unerwarteter Benutzerordner: $HOME" ;; esac
  case "$HOME" in *[\"\\]*) fail "Unerwarteter Benutzerordner: $HOME" ;; esac
  [[ "$COMMIT" =~ ^[0-9a-f]{40}$ ]] || fail "Bitte den vollständigen Installationsbefehl verwenden (mit der langen Versionsnummer am Ende)."
  set -o pipefail

  printf '\n\033[1;35mDriveReveal\033[0m – Installation\n'

  TMP=$(mktemp -d)
  trap 'rm -rf "$TMP"' EXIT
  local SRC="$TMP/src"

  # ---------- download from the fixed commit + verify checksums ----------
  step "Dateien laden und prüfen"
  local SUM FILE GOT
  while read -r SUM FILE; do
    [ -n "$FILE" ] || continue
    mkdir -p "$SRC/$(dirname "$FILE")"
    curl -fsSL --proto '=https' "$REPO_RAW/$COMMIT/$FILE" -o "$SRC/$FILE" || fail "Download fehlgeschlagen ($FILE) – Internetverbindung prüfen."
    GOT=$(shasum -a 256 "$SRC/$FILE" | cut -d' ' -f1)
    [ "$GOT" = "$SUM" ] || fail "Prüfsumme stimmt nicht ($FILE) – Installation aus Sicherheitsgründen abgebrochen."
  done <<'SUMS'
a7ec72fd7af8b4282abe4b8b6f52f4f45e67758d70c0eaf4a425ba12baf6829a  helper/reveal.sh
2f4393c3aeae256bbda8e909113560a243e944a169fdc6c68812fd4b3e2896b5  helper/native-host
d4876a3afeed5e6483e242dc0385d34d11c931547ac07dc5c5935947133244dd  guide/guide.html
2f5c887632913825ceb9216ab172589cb3113605708b8baeb357eb648fa83806  guide/guide-ui.js
55f3072c341003a1891f5ddb45ab6f3c9ddf2272ed269cbf96dfc5b67c5c4ec0  guide/guide.js
88f6482a25453be6a50b5192cdbb6fdee5ca2db070c74578e4d7a72a8367bb90  guide/art.js
fb662d77284c955392de003c289e29f03ac47244e21f7425a2c225fd92386915  guide/icon128.png
b81ae5a4d371e8df6d8291437bcdb416f577886cd7325f544dfc218fac601b0e  guide/pattern.png
94252ccf2fe9558b8b73d6a4e1857eb06856b869b5a8e06e2be6271487cfd8b6  DriveReveal.icns
SUMS
  echo "  ✓ alle Dateien geprüft"

  step "Google Drive für Desktop prüfen"
  if ls "$HOME"/Library/Application\ Support/Google/DriveFS/*/metadata_sqlite_db >/dev/null 2>&1; then
    echo "  ✓ gefunden"
  else
    echo "  ⚠︎ Nicht gefunden – DriveReveal funktioniert, sobald Google Drive für Desktop läuft."
  fi

  # ---------- remove old version (incl. the old gdreveal:// link handler) ----------
  step "Alte Version entfernen"
  pkill -9 -f "DriveReveal.app/Contents" >/dev/null 2>&1 || true
  [ -d "$APP" ] && "$LSREGISTER" -u "$APP" >/dev/null 2>&1
  rm -rf "$APP"
  mkdir -p "$HOME/Applications"
  echo "  ✓"

  # ---------- helper app ----------
  step "Helper installieren"
  cat > "$TMP/main.applescript" <<'EOF'
on run
	display dialog "DriveReveal ist installiert." & return & return & "In Chrome bei einer Drive-Datei auf »In Finder öffnen« klicken (oder ⌥⇧F)." buttons {"OK"} default button 1 with title "DriveReveal"
end run
EOF
  osacompile -o "$APP" "$TMP/main.applescript" || fail "Helper-App konnte nicht erstellt werden."
  cp "$SRC/helper/reveal.sh" "$RES/reveal.sh" && cp "$SRC/helper/native-host" "$RES/native-host" || fail "Helper-Dateien fehlen."
  chmod 755 "$RES/reveal.sh" "$RES/native-host"
  cp "$SRC/DriveReveal.icns" "$RES/applet.icns"

  local PL="$APP/Contents/Info.plist" PB=/usr/libexec/PlistBuddy
  $PB -c "Set :CFBundleIdentifier ch.drivereveal.helper" "$PL" 2>/dev/null || $PB -c "Add :CFBundleIdentifier string ch.drivereveal.helper" "$PL"
  $PB -c "Set :CFBundleName DriveReveal" "$PL" 2>/dev/null || true
  $PB -c "Add :LSUIElement bool true" "$PL" 2>/dev/null || true
  $PB -c "Delete :CFBundleURLTypes" "$PL" >/dev/null 2>&1 || true
  codesign --force --deep -s - "$APP" >/dev/null 2>&1 || true
  touch "$APP"
  "$LSREGISTER" -f "$APP" >/dev/null 2>&1
  echo "  ✓ $APP"

  # ---------- native messaging host: only the DriveReveal extension may start the helper ----------
  step "Mit Chrome verbinden"
  local BASE DIR
  for BASE in "Google/Chrome" "Google/Chrome Beta" "Chromium" "BraveSoftware/Brave-Browser" "Microsoft Edge" "Arc/User Data"; do
    DIR="$HOME/Library/Application Support/$BASE"
    [ "$BASE" = "Google/Chrome" ] || [ -d "$DIR" ] || continue
    mkdir -p "$DIR/NativeMessagingHosts"
    cat > "$DIR/NativeMessagingHosts/$HOST_NAME.json" <<JSON
{
  "name": "$HOST_NAME",
  "description": "DriveReveal Helper – zeigt Google-Drive-Dateien im Finder",
  "path": "$RES/native-host",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXT_ID/"]
}
JSON
  done
  echo "  ✓"

  # ---------- old developer-mode version (before the Web Store) ----------
  local PREF OLD_LOADED=0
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
  echo "    (Dieses Terminal-Fenster bitte offen lassen, bis der Guide fertig ist.)"

  local START RC ELAPSED
  START=$(date +%s)
  osascript -l JavaScript "$GUIDE/guide.js" "$GUIDE" "$EXT_ID" "$STORE_URL" "$SUPPORT" >/dev/null 2>"$TMP/guide.log"
  RC=$?
  ELAPSED=$(( $(date +%s) - START ))

  if [ "$RC" != "0" ] && [ "$ELAPSED" -lt 8 ]; then
    # Guide window could not open – simple dialogs instead
    echo "  (Guide-Fenster nicht verfügbar – einfache Variante)"
    osascript <<'OSA' >/dev/null 2>&1
tell me to activate
display dialog "Helper installiert ✓" & return & return & "Jetzt die Chrome-Erweiterung hinzufügen:" & return & "1.  Auf »Weiter« klicken – der Chrome Web Store öffnet sich" & return & "2.  »Zu Chrome hinzufügen« → »Erweiterung hinzufügen«" & return & return & "Danach öffnet sich die DriveReveal-Seite: dort »Jetzt testen«." buttons {"Weiter"} default button 1 with title "DriveReveal"
OSA
    open -a "Google Chrome" "$STORE_URL" >/dev/null 2>&1 || open "$STORE_URL"
  fi

  printf '\n\033[1;32m✓ Fertig!\033[0m Dieses Fenster kannst du schliessen.\n\n'
}

# Only runs once the whole script has been downloaded
main "$@"
