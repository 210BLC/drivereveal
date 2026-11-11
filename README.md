# DriveReveal

Google-Drive-Dateien aus Chrome mit einem Klick im **Finder** öffnen – der lokale Pfad liegt danach in der Zwischenablage.

<img src="extension/icons/icon128.png" width="64" alt="DriveReveal">

## Installation

**1.** Terminal öffnen (<kbd>⌘</kbd> + <kbd>Leertaste</kbd>, »Terminal« tippen, Enter), diese Zeile einfügen, Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/main/install.sh | bash
```

**2.** Klick auf **Chrome öffnen** – Chrome zeigt die Erweiterungsseite. Dort:

- oben rechts **Entwicklermodus** einschalten
- **Entpackte Erweiterung laden** klicken
- <kbd>⌘</kbd><kbd>⇧</kbd><kbd>G</kbd> → <kbd>⌘</kbd><kbd>V</kbd> → Enter → **Auswählen** (der Pfad ist schon kopiert)

**3.** Die Willkommensseite öffnet sich – **Jetzt testen** klicken und bei der Chrome-Abfrage »Immer erlauben« wählen.

## Benutzung

- Drive-Datei öffnen → rechts am Rand **In Finder öffnen**
- Tastenkürzel <kbd>⌥</kbd><kbd>⇧</kbd><kbd>F</kbd>
- Rechtsklick auf einen Drive-Link → **Im Finder öffnen**

## Update

Dieselbe Zeile nochmal im Terminal ausführen. Die Erweiterung übernimmt die neue Version innert einer Minute von selbst (sonst Chrome einmal neu starten).
Ein **NEU** am DriveReveal-Symbol in Chrome zeigt, wenn es ein Update gibt.

## Voraussetzungen

- Mac mit Google Chrome
- Google Drive für Desktop, angemeldet, Modus »Streamen«
- Die Datei liegt in deinem Drive oder einer geteilten Ablage (nicht nur unter »Für mich freigegeben«)

## Datenschutz

Alles läuft lokal. Die Erweiterung liest nur die Datei-ID aus der Drive-Adresse. Der Helper schlägt sie in der lokalen
Datenbank von Google Drive für Desktop nach (nur lesend) und zeigt die Datei im Finder. Einzige Verbindung nach aussen:
die Erweiterung prüft hier auf GitHub, ob es eine neue Version gibt.

## Entfernen

```bash
curl -fsSL https://raw.githubusercontent.com/210BLC/drivereveal/main/uninstall.sh | bash
```

Danach die Erweiterung unter `chrome://extensions` entfernen.
