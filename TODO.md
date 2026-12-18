# TODO – Implementierungsplan und Fortschritt

Legende: `[ ]` offen · `[~]` in Arbeit · `[x]` erledigt · `[!]` blockiert / Test nicht durchführbar

## Phase 1 – Konzeption ✅ (wartet auf Freigabe)

- [x] Anforderungen analysiert → `SPEC.md`
- [x] Architektur, Datenmodell, Technik-Leitplanken → `CLAUDE.md`
- [x] Designsystem → `DESIGN.md`
- [x] Anleitung für Installation und Updates (Entwurf) → `README.md`
- [x] Implementierungsplan, Vereinfachungen, offene Entscheidungen → dieses Dokument
- [ ] **Freigabe durch Diego** – vorher keine Implementierung

---

## Offene Entscheidungen

| # | Frage | Vorschlag | Warum wichtig |
|---|---|---|---|
| E1 | App-Name und Application-ID | ✅ „Ex Libris“, `de.privat.exlibris` (Diego, 18.12.) | ID ist nach der ersten Installation fest. |
| E2 | Wo liegt der Code? | ✅ Privates GitHub-Repository (Diego, 18.12.) | |
| E3 | Wo wird die APK gebaut? | ✅ Auf Diegos Windows-PC mit Android Studio (Diego, 18.12.) | |
| E4 | Kontakt-E-Mail an Open Library? | ✅ Nein (selbst entschieden) | Keine persönlichen Daten nach außen. |
| E5 | Testgeräte | ✅ Google Pixel (Android); zusätzlich ein iPhone (nicht ganz neu) | |
| E6 | iPhone: wann und wie? | ✅ Erst Android-MVP, iPhone-Weg nach dem MVP entscheiden; Code bleibt iOS-tauglich (Diego, 18.12.) | iOS-Apps lassen sich nur mit Mac oder Cloud-Build bauen und ohne App Store nur mit kostenpflichtigem Apple-Developer-Konto (99 €/Jahr) dauerhaft installieren. Mit kostenloser Apple-ID läuft die App nur 7 Tage und braucht einen Mac. |

Alle übrigen Entscheidungen habe ich selbst getroffen; sie stehen in `SPEC.md`/`CLAUDE.md` und lassen sich jederzeit ändern.

## Bewusste Vereinfachungen (für das MVP)

1. **Wiederherstellung ersetzt vollständig**, kein Zusammenführen zweier Bibliotheken.
2. **Ein Hauptgenre pro Buch** aus fester Liste + Belletristik/Sachbuch; Open-Library-Themen werden zusätzlich gespeichert (für Konstellation & Filter später).
3. **Kein Volltextindex** (FTS) – normalisierte `LIKE`-Suche reicht für tausende Bücher.
4. **Keine Push-Benachrichtigungen**; „Erinnerungen“ erscheinen als Karte in der App.
5. **Leseliste**: Reihenfolge im MVP per „nach oben/unten“, Ziehen kommt mit Phase 3 (Reanimated).
6. **Lesefortschritt** nur als aktueller Stand pro Lesevorgang, kein Tagesprotokoll von Leseeinheiten.
7. **Reihen** nur als Freitext + Bandnummer, keine eigene Reihenverwaltung.
8. **Nur Open Library** als Quelle; Schnittstelle für Google Books vorbereitet, nicht gebaut.
9. **Regale-Tabellen** sind ab Migration 1 vorhanden (keine spätere Migration nötig), die UI folgt in Phase 3.
10. **iOS**: Code bleibt plattformneutral, aber kein iOS-Build, keine iOS-Tests.

## Kompatibilitätsprüfung (18.12.2026)

| Technologie | Ergebnis |
|---|---|
| Expo SDK 58 / RN 0.88 / React 19.3 | ✅ aktuell stabil, Android 7+, targetSdk 36 |
| Expo Router | ✅ Teil des SDK; SDK 58 mit umgebautem Navigationskern → aktuelle Doku nutzen |
| expo-sqlite | ✅ Async-API, Transaktionen; libSQL entfernt (brauchen wir nicht) |
| expo-file-system | ✅ neue API (`File`/`Directory`/`Paths`), SAF-Ordnerauswahl auf Android; `File.write()` jetzt async |
| lucide-react-native + react-native-svg (15.16) | ✅ react-native-svg ist im SDK enthalten |
| react-native-gifted-charts | ⚠️ JS-only auf react-native-svg; Kompatibilität mit SDK 58 / New Architecture nicht offiziell dokumentiert → Spike in Schritt 1, sonst eigene SVG-Diagramme |
| Open Library Search/Books/Covers API | ✅ kostenlos, kein Schlüssel; Limits 1 Anfr./s, Cover 100 je 5 Min. → Drosselung eingeplant |
| fflate (ZIP) | ✅ reines JS, läuft in Hermes |
| Lokaler Android-Build unter Windows | ✅ via `expo prebuild` + Gradle; ⚠️ `eas build --local` nicht unter Windows |
| `android.allowBackup: false` | ✅ in `app.json` konfigurierbar → kein Google-Drive-Auto-Backup |
| expo-camera Barcode (Phase 3) | ✅ EAN-13 wird unterstützt, Berechtigung zur Laufzeit |

---

## Phase 2 – MVP

Jeder Schritt endet mit: Typecheck ✔ · Tests ✔ · Commit · Haken hier.

### 1. Grundstruktur, Navigation, Designsystem
- [ ] Expo-Projekt (SDK 58, TypeScript strict, `src/app`), ESLint, Jest, Skripte `typecheck`/`test`/`lint`
- [ ] `app.json`: Name, Application-ID, `allowBackup: false`, `userInterfaceStyle: automatic`, blockierte Berechtigungen, Schriften-Plugin
- [ ] Theme-Tokens hell/dunkel, ThemeProvider, Schriften eingebettet
- [ ] Tab-Navigation (5 Tabs) + FAB „Hinzufügen“ + leere Bildschirme
- [ ] UI-Grundkomponenten: Text, Button, IconButton, Chip, Card, Sheet, EmptyState, Cover-Platzhalter
- [ ] Spike Diagrammbibliothek (Balken + Donut im Dunkelmodus auf Gerät) → Entscheidung in CLAUDE.md festhalten
- [ ] Erste Test-APK auf dem Gerät (prüft Build-Kette früh)

### 2. Persistente SQLite-Datenbank
- [ ] `Db`-Adapter (expo-sqlite / better-sqlite3 für Tests), Öffnen mit WAL + Foreign Keys
- [ ] Migrations-Runner mit Sicherheitskopie, Migration 001 (vollständiges Schema), Genre-Startliste
- [ ] Repositories: books, authors, sessions, notes, tags, settings
- [ ] `useQuery`/`invalidate`
- [ ] Tests: Migrationen, Repositories, Löschkaskaden, verwaiste Autoren/Tags

### 3. Lokale Cover-Speicherung
- [ ] `storage/covers.ts`: Download → Prüfung → atomar speichern, Galerie-Bild verkleinern, löschen, Pfad auflösen
- [ ] `Cover`-Komponente mit lokalem Bild bzw. typografischem Platzhalter
- [ ] Aufräumen verwaister Cover-Dateien beim Start (nur Dateien ohne DB-Verweis)

### 4. Automatische Buchsuche und Datenübernahme
- [ ] `BookSource`-Interface, Open-Library-Client (Drosselung, Timeout, Abbruch, Fehlerklassen, LRU-Cache)
- [ ] Mapper + zod-Schemas, Fixtures aus echten Antworten (deutsche & englische Titel, ISBN, Werk ohne Cover, Ausgabe ohne Seiten)
- [ ] ISBN-Erkennung/Prüfziffer, Genre-Vorschlag aus Themen
- [ ] Bildschirme: Suche, Ausgabenwahl (Deutsch/Alle), vorausgefülltes Formular, manuelles Anlegen
- [ ] Duplikatwarnung (ISBN stark, Werk/Titel+Autor weich)
- [ ] Verständliche Fehlermeldungen (offline, Timeout, Limit, keine Treffer)

### 5. Buchverwaltung und Detailseite
- [ ] Detailseite mit allen Abschnitten, Bearbeiten-Formular, Löschen mit Bestätigung
- [ ] Notizen & Zitate (anlegen, bearbeiten, löschen, Lieblingszitat), Tags, Favorit
- [ ] Cover ändern (Galerie, neu laden, entfernen)

### 6. Lesestatus und Bewertungen
- [ ] `domain/status.ts`: Statusübergänge nach SPEC 4.2 (vollständig getestet)
- [ ] Status-Sheet, Fortschritt (Seiten/Prozent), Bewertung mit Halbsternen, Rezension je Lesevorgang
- [ ] „Erneut lesen“, Liste früherer Lektüren, Lesevorgänge bearbeiten/löschen, ungenaue Daten

### 7. Bibliothek und Filter
- [ ] Raster/Liste mit FlashList, Ansicht wird gemerkt
- [ ] Suche (Titel, Autor, Tags), Filter (Genre, Status, Bewertung, Lesejahr, Favoriten), Sortierung, Anzahl
- [ ] Leseliste mit Reihenfolge
- [ ] Performance-Test mit 5.000 generierten Büchern

### 8. Datensicherung und Wiederherstellung
- [ ] Backup-Format v1 (manifest, data, covers), Export als ZIP, Speichern über Ordnerauswahl oder Teilen
- [ ] Import: Validierung, Zusammenfassung, Sicherheitsabfrage, interne Sicherheitskopie, transaktionales Ersetzen
- [ ] CSV-Export, „Letzte Sicherung“, Erinnerung nach 30 Tagen
- [ ] Alle Daten löschen (zweistufig), Beispieldaten laden/entfernen
- [ ] Tests: Roundtrip, beschädigte Datei, fremde ZIP, neueres Format, fehlende Cover

### 9. Dashboard und grundlegende Statistiken
- [ ] `domain/stats.ts` nach SPEC 8 (Mehrfachlektüren, fehlende Daten, Datumsgenauigkeit) – vollständig getestet
- [ ] Übersicht: Aktuell, Jahresziel, Kennzahlen, Monatsaktivität, Zuletzt beendet, Leseliste-Vorschau, Backup-Hinweis
- [ ] Statistik-Tab (MVP-Umfang) mit Zeitraumfilter, Jahresziel in Einstellungen, Design-Umschalter

### 10. Offline-Funktionalität
- [ ] Netzstatus-Erkennung nur für die Suche (Fehler statt Vorabprüfung), alle anderen Bildschirme ohne Netz
- [ ] Gerätetests: Flugmodus, Cache leeren, Neustart, API nicht erreichbar (siehe Testprotokoll)

### 11. Installierbarer Android-Release-Build
- [ ] Keystore erzeugen (außerhalb Repo), `withReleaseSigning`-Plugin, `gradle.properties`
- [ ] Skript `npm run build:apk`, versionCode-Erhöhung
- [ ] Update-Test: Version 1 mit Daten installieren → Version 2 darüber installieren → Daten vollständig da
- [ ] README finalisieren

## Phase 3 – Erweiterungen (nach MVP)
- [ ] Persönliche Bücherregale (UI)
- [ ] Lesereise (Zeitleiste nach Jahr/Monat, Sprungmarken)
- [ ] Erweiterte Statistiken (Neue Autoren, Jahrzehnte, Genrewandel, Belletristik/Sachbuch, längstes/kürzestes)
- [ ] ISBN-Barcode-Scanner (expo-camera)
- [ ] Leseroulette
- [ ] Erinnerungen-Karte
- [ ] Persönliches Ranking (Drag & Drop, Reanimated)
- [ ] Reading Wrapped (inkl. Teilen als Bild)
- [ ] Bücher-Mosaik (Bild speichern/teilen)
- [ ] Bücher-Konstellation
- [ ] Optional: Google Books als zweite Quelle, Zusammenführen beim Import

---

## Testprotokoll (wird in Phase 2 gefüllt)

| Test | Ergebnis | Datum | Gerät |
|---|---|---|---|
| Suche nach Titel (live) | – | | |
| Suche nach ISBN (live) | – | | |
| Übernahme echter Metadaten + Cover | – | | |
| Speichern & Neustart der App | – | | |
| Flugmodus: alle Kernfunktionen | – | | |
| Smartphone-Neustart | – | | |
| App-Cache leeren (Android-Einstellungen) | – | | |
| API nicht erreichbar (simuliert) | – | | |
| Statistikberechnung (Unit-Tests) | – | | |
| Backup-Export → Import | – | | |
| Backup nach Deinstallation + Neuinstallation | – | | |
| Update über ältere Version, Daten erhalten | – | | |
| Release-APK ohne Dev-Server / ohne Expo Go | – | | |
| 5.000 Bücher Performance | – | | |
