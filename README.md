# Ex Libris – deine private Bücher-App

> Arbeitstitel, Name noch offen (siehe `TODO.md`, E1).
> **Stand: Entwurf aus Phase 1.** Die Befehle unten werden in Phase 2 getestet und dann endgültig festgeschrieben.

Ex Libris ist deine persönliche digitale Bibliothek und dein Lesegedächtnis für Android. Du erfasst Bücher in Sekunden, hältst fest, wann und wie du sie gelesen hast, bewahrst Zitate und Gedanken auf und siehst, wie sich dein Lesen über die Jahre entwickelt.

**Deine Daten bleiben auf deinem Handy.** Es gibt kein Konto, keine Cloud und keine Werbung. Nur wenn du ein Buch online suchst, schickt die App deinen Suchbegriff an [Open Library](https://openlibrary.org), eine freie Bücherdatenbank des Internet Archive.

---

## Was die App kann

- **Bücher hinzufügen:** Titel, Autor oder ISBN eintippen, Treffer antippen, fertig. Cover und Buchdaten kommen automatisch. Ohne Internet kannst du Bücher von Hand anlegen.
- **Bibliothek:** als Cover-Raster oder Liste, mit Suche, Filtern und Sortierung.
- **Lesestatus:** Möchte ich lesen, Lese ich gerade, Gelesen, Pausiert, Abgebrochen. Bücher können mehrfach gelesen werden, frühere Lektüren bleiben erhalten.
- **Bewertungen, Rezensionen, Notizen, Zitate, Tags, Favoriten.**
- **Übersicht und Statistiken:** Jahresziel, gelesene Bücher und Seiten, Genres, Lieblingsautoren und mehr.
- **Datensicherung:** komplette Sicherung als ZIP-Datei, Wiederherstellung, CSV-Export für Excel.
- Später: Regale, Lesereise, Jahresrückblick, Barcode-Scanner und weitere kreative Funktionen.

---

## Wichtig: Datensicherung

Weil alles nur auf deinem Handy liegt, bist du selbst für Sicherungen verantwortlich. Die App erinnert dich, wenn die letzte Sicherung länger als 30 Tage her ist.

1. **Einstellungen → Datensicherung → Sicherung erstellen.**
2. Speicherort wählen (z. B. „Downloads“) oder per **Teilen** in Google Drive, per Mail oder auf den PC schicken.
3. Bewahre die Datei **außerhalb des Handys** auf. Wird das Handy gestohlen oder die App deinstalliert, ist das deine einzige Kopie.

Wiederherstellen: **Einstellungen → Datensicherung → Wiederherstellen**, Datei wählen. Die App prüft die Datei und zeigt, was sie enthält, bevor etwas ersetzt wird.

Die App ist absichtlich vom automatischen Android-Backup ausgenommen, damit deine Lesedaten nicht ungefragt in der Cloud landen.

---

## App auf dem Handy installieren

Die App wird nicht im Play Store veröffentlicht. Du installierst eine APK-Datei direkt.

1. Kopiere die Datei `ex-libris-<version>.apk` auf dein Handy (USB-Kabel, Google Drive oder Mail an dich selbst).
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

> Diesen Teil übernehme ich (Claude) in Phase 2 für dich per Fernsteuerung. Er ist hier dokumentiert, damit du unabhängig bleibst.

### Einmalige Einrichtung

1. **Node.js** (Version 22 LTS oder neuer) von nodejs.org installieren.
2. **Git** von git-scm.com installieren.
3. **Android Studio** von developer.android.com installieren. Beim ersten Start den Standard-Assistenten durchlaufen (installiert Android SDK und ein passendes Java/JDK).
4. Umgebungsvariablen setzen (Windows-Suche → „Umgebungsvariablen“):
   - `ANDROID_HOME` = `C:\Users\<Name>\AppData\Local\Android\Sdk`
   - `JAVA_HOME` = `C:\Program Files\Android\Android Studio\jbr`
5. Projekt holen und Abhängigkeiten installieren:
   ```
   git clone <Repository-Adresse> ex-libris
   cd ex-libris
   npm install
   ```

### Signierschlüssel (nur ein einziges Mal!)

```
mkdir %USERPROFILE%\.exlibris
keytool -genkeypair -v -storetype PKCS12 -keystore %USERPROFILE%\.exlibris\release.keystore -alias exlibris -keyalg RSA -keysize 2048 -validity 20000
```

Dann in `%USERPROFILE%\.gradle\gradle.properties` (Datei anlegen, falls nicht vorhanden):

```
EXLIBRIS_STORE_FILE=C:/Users/<Name>/.exlibris/release.keystore
EXLIBRIS_KEY_ALIAS=exlibris
EXLIBRIS_STORE_PASSWORD=<dein Passwort>
EXLIBRIS_KEY_PASSWORD=<dein Passwort>
```

**Sichere `release.keystore` und die Passwörter** an einem zweiten Ort (Passwortmanager, USB-Stick). Geht der Schlüssel verloren, kann die App nie wieder aktualisiert werden. Der Schlüssel gehört **nie** ins Git-Repository.

### Bauen

```
npm run build:apk
```

Das erzeugt das Android-Projekt neu und baut die signierte Release-APK. Ergebnis: `dist\ex-libris-<version>.apk`.

Vor jedem neuen Release erhöht das Skript automatisch die interne Versionsnummer (`versionCode`), sonst lehnt Android das Update ab.

---

## Beispieldaten

Zum Ausprobieren: **Einstellungen → Beispieldaten laden.** Es erscheinen rund 25 Klassiker mit erfundener Lesehistorie. **Beispieldaten entfernen** löscht genau diese wieder, deine echten Bücher bleiben unberührt.

## Datenschutz in Kürze

- Gespeichert wird nur auf deinem Gerät (App-interner Speicher, wird beim Leeren des Caches nicht gelöscht).
- Ins Internet geht nur dein Suchbegriff an Open Library und der einmalige Download eines Covers.
- Keine Analyse, keine Absturzberichte, keine Werbung, keine Konten.

## Für Entwickler

Technische Details: [`CLAUDE.md`](CLAUDE.md) · Fachliche Regeln: [`SPEC.md`](SPEC.md) · Design: [`DESIGN.md`](DESIGN.md) · Plan & Fortschritt: [`TODO.md`](TODO.md)

Buchdaten und Cover: [Open Library](https://openlibrary.org) (Internet Archive).
