# Ex Libris – deine private Bücher-App

> **Stand: MVP (Phase 2), 18.12.2026.** Welche Tests auf einem echten Gerät noch ausstehen, steht im Testprotokoll in `TODO.md`.

Ex Libris ist deine persönliche digitale Bibliothek und dein Lesegedächtnis für Android. Du erfasst Bücher in Sekunden, hältst fest, wann und wie du sie gelesen hast, bewahrst Zitate und Gedanken auf und siehst, wie sich dein Lesen über die Jahre entwickelt.

**Deine Daten bleiben auf deinem Handy.** Es gibt kein Konto, keine Cloud und keine Werbung. Nur wenn du ein Buch online suchst, schickt die App deinen Suchbegriff an [Open Library](https://openlibrary.org), eine freie Bücherdatenbank des Internet Archive.

---

## Was die App kann

- **Bücher hinzufügen:** Titel, Autor oder ISBN eintippen, Treffer antippen, fertig. Cover und Buchdaten kommen automatisch. Ohne Internet kannst du Bücher von Hand anlegen.
- **Bibliothek:** als Cover-Raster oder Liste, mit Suche, Filtern und Sortierung.
- **Lesestatus:** Möchte ich lesen, Lese ich gerade, Gelesen, Pausiert, Abgebrochen. Bücher können mehrfach gelesen werden, frühere Lektüren bleiben erhalten.
- **Bewertungen, Rezensionen, Notizen, Zitate, Tags, Favoriten.**
- **Leseliste** in deiner Wunschreihenfolge, **Lesereise** als Zeitleiste nach Jahren und Monaten.
- **Übersicht und Statistiken:** Jahresziel, gelesene Bücher und Seiten, Genres, Lieblingsautoren, Jahrzehnte und mehr.
- **Datensicherung:** komplette Sicherung als ZIP-Datei, Wiederherstellung, CSV-Export für Excel.
- Später: Regale, Jahresrückblick, Barcode-Scanner und weitere kreative Funktionen.

---

## Wichtig: Datensicherung

Weil alles nur auf deinem Handy liegt, bist du selbst für Sicherungen verantwortlich. Die App erinnert dich, wenn die letzte Sicherung länger als 30 Tage her ist.

1. **Einstellungen → Datensicherung → Sicherung erstellen.**
2. **In Ordner speichern** (z. B. „Downloads“) oder **Teilen …** (z. B. per Mail an dich selbst oder auf den PC).
3. Bewahre die Datei **außerhalb des Handys** auf. Wird das Handy gestohlen oder die App deinstalliert, ist das deine einzige Kopie.

Wiederherstellen: **Einstellungen → Datensicherung → Aus Sicherung wiederherstellen**, Datei wählen. Die App prüft die Datei und zeigt, was sie enthält, bevor etwas ersetzt wird.

Die App ist absichtlich vom automatischen Android-Backup ausgenommen, damit deine Lesedaten nicht ungefragt in der Cloud landen.

---

## App auf dem Handy installieren

Die App wird nicht im Play Store veröffentlicht. Du installierst eine APK-Datei direkt.

1. Kopiere die Datei `ExLibris-<version>-<nummer>.apk` aus dem Ordner `dist` auf dein Handy (USB-Kabel, Google Drive oder Mail an dich selbst).
2. Tippe die Datei in der App **Dateien** an.
3. Android fragt beim ersten Mal, ob diese App (z. B. „Dateien“ oder „Drive“) **unbekannte Apps installieren** darf → **Einstellungen** → Schalter aktivieren → zurück.
4. **Installieren** tippen. Google Play Protect warnt eventuell, weil die App unbekannt ist → **Trotzdem installieren**.
5. Fertig. Die App läuft komplett eigenständig, ohne PC, ohne Expo Go, ohne Internet.

## App aktualisieren

1. Neue APK genauso aufs Handy kopieren und antippen.
2. Android zeigt **Aktualisieren** (nicht „Installieren“). Antippen.
3. Deine Bibliothek bleibt vollständig erhalten.

Das klappt nur, weil jede Version mit **demselben digitalen Schlüssel** signiert und unter **derselben App-ID** gebaut wird. Zeigt Android „App nicht installiert“ oder „Konflikt mit vorhandenem Paket“, ist der Schlüssel falsch. **Dann auf keinen Fall die alte App deinstallieren**, sondern erst eine Sicherung exportieren.

Tipp: Vor jedem Update kurz eine Sicherung erstellen.

---

## APK selbst bauen (Windows-PC)

### Einmalige Einrichtung

1. **Node.js** (Version 22 LTS oder neuer) von nodejs.org installieren.
2. **Git** von git-scm.com installieren.
3. **Android Studio** von developer.android.com installieren und einmal starten. Den Standard-Assistenten durchlaufen (installiert Android SDK und Java). Umgebungsvariablen sind nicht nötig: das Build-Skript findet Java und SDK an den Standardorten selbst.
4. Projekt holen und Abhängigkeiten installieren (in der „Eingabeaufforderung“):
   ```
   git clone https://github.com/plepel-ux/ex-libris.git
   cd ex-libris
   npm install
   ```

### Signierschlüssel (nur ein einziges Mal!)

```
npm run keystore
```

Das Skript fragt nach einem Passwort und legt dann an:
- den Schlüssel `%USERPROFILE%\.exlibris\release.keystore`
- die Zugangsdaten in `%USERPROFILE%\.gradle\gradle.properties`

Beides liegt **außerhalb** des Projektordners und kommt nie ins Git-Repository. **Sichere `release.keystore` und das Passwort zusätzlich** (Passwortmanager + USB-Stick). Geht der Schlüssel verloren, kann die App nie wieder aktualisiert werden, nur neu installiert (die Daten rettest du dann über die ZIP-Sicherung).

### Bauen

Erste Version:
```
npm run build:apk
```

Jede weitere Version (Update):
```
npm run build:apk -- --bump
```

`--bump` erhöht die interne Versionsnummer (`versionCode` in `app.json`). Ohne höhere Nummer lehnt Android ein Update ab. Danach die geänderte `app.json` committen.

Das Skript erzeugt das Android-Projekt neu (`expo prebuild`), baut mit Gradle die signierte Release-APK und legt sie als `dist\ExLibris-<version>-<nummer>.apk` ab. Der erste Build dauert 10–20 Minuten, weitere gehen schneller.

Fehlt der Schlüssel, bricht der Release-Build mit einer deutschen Meldung ab, statt heimlich einen Testschlüssel zu verwenden.

### Für die Entwicklung

```
npm run typecheck   # TypeScript prüfen
npm run lint        # Code-Stil prüfen
npm test            # alle automatischen Tests
npm run test:live   # echte Suche gegen Open Library (braucht Internet)
npx expo run:android  # Entwicklungsversion auf angeschlossenem Handy/Emulator
```

---

## Beispieldaten

Zum Ausprobieren: auf der leeren Übersicht **Beispieldaten ansehen** oder **Einstellungen → Beispieldaten laden.** Es erscheinen rund 25 Klassiker mit erfundener Lesehistorie. **Beispieldaten entfernen** löscht genau diese wieder, deine echten Bücher bleiben unberührt.

## Datenschutz in Kürze

- Gespeichert wird nur auf deinem Gerät (App-interner Speicher, wird beim Leeren des Caches nicht gelöscht).
- Ins Internet geht nur dein Suchbegriff an Open Library und der einmalige Download eines Covers.
- Keine Analyse, keine Absturzberichte, keine Werbung, keine Konten.

## Für Entwickler

Technische Details: [`CLAUDE.md`](CLAUDE.md) · Fachliche Regeln: [`SPEC.md`](SPEC.md) · Design: [`DESIGN.md`](DESIGN.md) · Plan & Fortschritt: [`TODO.md`](TODO.md)

Buchdaten und Cover: [Open Library](https://openlibrary.org) (Internet Archive).
