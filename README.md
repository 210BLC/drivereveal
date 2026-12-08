# DriveReveal

Google-Drive-Dateien aus Chrome mit einem Klick im **Finder** öffnen – der lokale Pfad liegt danach in der Zwischenablage.

<img src="extension/icons/icon128.png" width="64" alt="DriveReveal">

## Installation (1 Minute)

1. **Terminal** öffnen: <kbd>⌘</kbd> + <kbd>Leertaste</kbd>, »Terminal« tippen, <kbd>Enter</kbd>
2. Diese Zeile einfügen und <kbd>Enter</kbd> drücken:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/172032e9f389c7a806c5f583ae4f72356ba35a05/install.sh | bash -s -- 172032e9f389c7a806c5f583ae4f72356ba35a05
   ```

3. Oben rechts öffnet sich der **Setup-Guide** – er zeigt dir jeden Klick und hakt die Schritte selbst ab.

Die lange Nummer in der Zeile ist eine feste Version: Der Installer lädt genau diese Version und prüft jede Datei
mit einer Prüfsumme. Spätere Änderungen auf GitHub können eine bereits verteilte Zeile nicht verändern.

> 🔒 **Installationszeilen nur von der Startseite github.com/210BLC/drivereveal (Adresse ohne lange Nummer dahinter)
> oder von der DriveReveal-Seite in Chrome verwenden** – nie aus Chat-Nachrichten, E-Mails, anderen Webseiten oder
> GitHub-Adressen mit einer langen Nummer darin, auch wenn sie echt aussehen.

**Nur die Chrome-Erweiterung:** [DriveReveal im Chrome Web Store](https://chromewebstore.google.com/detail/iknocnonekkjnaediooknfenddlnokio)

## Benutzung

- Drive-Datei öffnen → rechts am Rand **In Finder öffnen**
- Tastenkürzel <kbd>⌥</kbd><kbd>⇧</kbd><kbd>F</kbd>
- Rechtsklick auf einen Drive-Link → **Im Finder öffnen**

## Updates

Die Chrome-Erweiterung aktualisiert sich über den Chrome Web Store von selbst.
Eine neue Helper-Version erscheint nur hier im README und auf der DriveReveal-Seite in Chrome.

## Voraussetzungen

- Mac mit Google Chrome
- Google Drive für Desktop, angemeldet, Modus »Streamen«
- Die Datei liegt in deinem Drive oder einer geteilten Ablage (nicht nur unter »Für mich freigegeben«)

## Sicherheit & Datenschutz

- **Alles läuft lokal.** Es werden keine Daten gesendet – weder von der Erweiterung noch vom Helper.
- **Nur die DriveReveal-Erweiterung erreicht den Helper.** Chrome startet ihn über Native Messaging ausschliesslich
  für diese eine Erweiterung; Webseiten können ihn nicht ansprechen.
- **Kein Zugriff auf Google-Konten.** Weder Erweiterung noch Helper melden sich an oder lesen Zugangsdaten.
  Der Helper liest nur die lokale Datenbank von Google Drive für Desktop (nur lesend), um den lokalen Pfad zu finden.
- **Nichts wird gestartet.** Dateien und Ordner werden im Finder nur angezeigt – Programme werden nie geöffnet.
- **Unklare Fälle werden abgelehnt:** ungewöhnliche Dateinamen, mehrdeutige Treffer, Pfade ausserhalb des Drive-Ordners.
- Der lokale Pfad landet in der Zwischenablage (bei aktivierter Universal-Zwischenablage auch auf deinen anderen
  Apple-Geräten). Dateinamen erscheinen kurz in den Mitteilungen.

## Entfernen

```bash
curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/172032e9f389c7a806c5f583ae4f72356ba35a05/uninstall.sh | bash
```

Danach die Erweiterung unter `chrome://extensions` entfernen.
