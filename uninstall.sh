#!/bin/bash
# DriveReveal – Helper entfernen
#   curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/main/uninstall.sh | bash
pkill -9 -f "DriveReveal.app/Contents" >/dev/null 2>&1 || true
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -u "$HOME/Applications/DriveReveal.app" >/dev/null 2>&1 || true
rm -rf "$HOME/Applications/DriveReveal.app" "$HOME/Library/Application Support/DriveReveal"
echo "✓ DriveReveal-Helper entfernt. Die Chrome-Erweiterung unter chrome://extensions entfernen."
