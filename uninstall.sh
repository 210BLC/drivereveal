#!/bin/bash
# DriveReveal – Helper entfernen
#   curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/<COMMIT>/uninstall.sh | bash
main() {
  case "$HOME" in /Users/?*) [ -d "$HOME" ] || exit 1 ;; *) echo "Unerwarteter Benutzerordner: $HOME"; exit 1 ;; esac
  local APP="$HOME/Applications/DriveReveal.app" BASE
  pkill -9 -f "DriveReveal.app/Contents" >/dev/null 2>&1 || true
  /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -u "$APP" >/dev/null 2>&1 || true
  rm -rf "$APP" "$HOME/Library/Application Support/DriveReveal"
  for BASE in "Google/Chrome" "Google/Chrome Beta" "Chromium" "BraveSoftware/Brave-Browser" "Microsoft Edge" "Arc/User Data"; do
    rm -f "$HOME/Library/Application Support/$BASE/NativeMessagingHosts/ch.drivereveal.helper.json"
  done
  echo "✓ DriveReveal-Helper entfernt. Die Chrome-Erweiterung unter chrome://extensions entfernen."
}

# Only runs once the whole script has been downloaded
main "$@"
