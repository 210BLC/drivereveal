# DriveReveal

Google-Drive-Dateien aus Chrome mit einem Klick im **Finder** öffnen – der lokale Pfad liegt danach in der Zwischenablage.

<img src="extension/icons/icon128.png" width="64" alt="DriveReveal">

## Installation (1 Minute)

1. **Terminal** öffnen: <kbd>⌘</kbd> + <kbd>Leertaste</kbd>, »Terminal« tippen, <kbd>Enter</kbd>
2. Diese Zeile einfügen und <kbd>Enter</kbd> drücken:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/main/install.sh | bash
   ```

3. Oben rechts öffnet sich der **Setup-Guide** – er zeigt dir jeden Klick und hakt die Schritte selbst ab.

**Nur die Chrome-Erweiterung:** [DriveReveal im Chrome Web Store](https://chromewebstore.google.com/detail/iknocnonekkjnaediooknfenddlnokio)

## Benutzung

- Drive-Datei öffnen → rechts am Rand **In Finder öffnen**
- Tastenkürzel <kbd>⌥</kbd><kbd>⇧</kbd><kbd>F</kbd>
- Rechtsklick auf einen Drive-Link → **Im Finder öffnen**

## Updates

Die Chrome-Erweiterung aktualisiert sich über den Chrome Web Store von selbst.

## Voraussetzungen

- Mac mit Google Chrome
- Google Drive für Desktop, angemeldet, Modus »Streamen«
- Die Datei liegt in deinem Drive oder einer geteilten Ablage (nicht nur unter »Für mich freigegeben«)

## Datenschutz

Alles läuft lokal. Die Erweiterung liest nur die Datei-ID aus der Drive-Adresse. Der Helper schlägt sie in der lokalen
Datenbank von Google Drive für Desktop nach (nur lesend) und zeigt die Datei im Finder. Es werden keine Daten gesendet.

## Entfernen

```bash
curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/main/uninstall.sh | bash
```

Danach die Erweiterung unter `chrome://extensions` entfernen.
