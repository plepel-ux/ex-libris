# TODO – Implementierungsplan und Fortschritt

Legende: `[ ]` offen · `[~]` in Arbeit · `[x]` erledigt · `[!]` blockiert / Test nicht durchführbar

## Phase 1 – Konzeption ✅

- [x] Anforderungen analysiert → `SPEC.md`
- [x] Architektur, Datenmodell, Technik-Leitplanken → `CLAUDE.md`
- [x] Designsystem → `DESIGN.md`
- [x] Anleitung für Installation und Updates (Entwurf) → `README.md`
- [x] Implementierungsplan, Vereinfachungen, offene Entscheidungen → dieses Dokument
- [x] **Freigabe durch Diego** (18.12.2026)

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
| react-native-gifted-charts | ❌ nicht verwendet: SDK-58-Kompatibilität unbestätigt → eigene SVG-Diagramme (Balken, Donut, Rangbalken) |
| Open Library Search/Books/Covers API | ✅ kostenlos, kein Schlüssel; Limits 1 Anfr./s, Cover 100 je 5 Min. → Drosselung eingeplant |
| fflate (ZIP) | ✅ reines JS, läuft in Hermes |
| Lokaler Android-Build unter Windows | ✅ via `expo prebuild` + Gradle; ⚠️ `eas build --local` nicht unter Windows |
| `android.allowBackup: false` | ✅ in `app.json` konfigurierbar → kein Google-Drive-Auto-Backup |
| expo-camera Barcode (Phase 3) | ✅ EAN-13 wird unterstützt, Berechtigung zur Laufzeit |

---

## Phase 2 – MVP (Stand 18.12.2026)

Jeder Schritt endet mit: Typecheck ✔ · Tests ✔ · Commit. Automatische Tests: 73 (Jest, Node + better-sqlite3).

### 1. Grundstruktur, Navigation, Designsystem
- [x] Expo-Projekt (SDK 58.1, TypeScript strict, `src/app`), ESLint, Jest, Skripte
- [x] `app.json`: Name, Application-ID, `allowBackup: false`, Hell/Dunkel, blockierte Berechtigungen, Schriften eingebettet
- [x] Theme-Tokens hell/dunkel, ThemeProvider, Newsreader + Inter lokal
- [x] Tab-Navigation (5 Tabs) + Plus-Button „Hinzufügen“
- [x] UI-Grundkomponenten
- [x] Diagramme: eigene SVG-Komponenten (Entscheidung in CLAUDE.md)
- [!] Erste Test-APK auf dem Gerät – braucht Diegos PC (siehe Testprotokoll)

### 2. Persistente SQLite-Datenbank
- [x] `Db`-Adapter, WAL + Foreign Keys, Migrations-Runner mit Sicherheitskopie, Migration 001 + 002 (Index)
- [x] Repositories, `useQuery`/`invalidate`
- [x] Tests: Migrationen (inkl. Upgrade v1→v2 mit Daten, Rollback, neueres Schema), Repositories, Löschkaskaden

### 3. Lokale Cover-Speicherung
- [x] Download → Prüfung → atomar speichern, Galerie-Bild verkleinern, löschen, relative Pfade
- [x] `Cover`-Komponente mit typografischem Platzhalter
- [x] Aufräumen verwaister Cover-Dateien beim Start

### 4. Automatische Buchsuche und Datenübernahme
- [x] `BookSource`-Interface, Open-Library-Client (1 Anfrage/s, Timeout, Abbruch, Fehlerklassen, LRU-Cache)
- [x] Mapper + zod, Fixtures aus echten Open-Library-Antworten
- [x] ISBN-Erkennung, Genre-Vorschlag, Suche, Ausgabenwahl (Deutsch/Alle), Formular, manuelles Anlegen
- [x] Duplikatwarnung, verständliche Fehlermeldungen

### 5. Buchverwaltung und Detailseite
- [x] Detailseite, Bearbeiten, Löschen mit Bestätigung
- [x] Notizen & Zitate, Tags, Favorit, Cover ändern (Galerie, neu laden, entfernen)

### 6. Lesestatus und Bewertungen
- [x] Statusübergänge nach SPEC 4.2 (getestet), Fortschritt, Halbsterne, Rezension, „Erneut lesen“, Lektüren nachtragen/bearbeiten/löschen, ungenaue Daten

### 7. Bibliothek und Filter
- [x] Raster/Liste (FlashList), Ansicht und Sortierung werden gemerkt
- [x] Suche, Filter (Status, Genre, Bewertung, Lesejahr, Favoriten), Anzahl
- [x] Leseliste mit Reihenfolge, Lesereise (Zeitleiste)
- [x] Performance: 5.000 Bücher in Node gemessen (Liste 70 ms, Suche 17 ms, Statistik 51 ms; vorher 2,4 s → Index ergänzt)

### 8. Datensicherung und Wiederherstellung
- [x] Backup-Format v1, Export als ZIP, Speichern über Ordnerauswahl oder Teilen
- [x] Import mit Validierung, Zusammenfassung, Sicherheitsabfrage, interner Sicherheitskopie, transaktionalem Ersetzen
- [x] CSV-Export, „Letzte Sicherung“, Hinweis nach 30 Tagen, Alle Daten löschen (Eingabe LÖSCHEN), Beispieldaten
- [x] Tests: Roundtrip, beschädigte/fremde/neuere Datei, fehlende Cover

### 9. Dashboard und Statistiken
- [x] `domain/stats.ts` nach SPEC 8 (getestet), Übersicht, Statistik-Tab mit Zeitraum, Jahresziel, Hell/Dunkel

### 10. Offline-Funktionalität
- [x] Netz nur in der Suche und beim Cover-Laden; alle anderen Bildschirme ohne Netz
- [!] Gerätetests ausstehend (siehe Testprotokoll)

### 11. Installierbarer Android-Release-Build
- [x] `npm run keystore` (Schlüssel außerhalb des Repos), `withReleaseSigning`-Plugin (per `expo prebuild` geprüft)
- [x] `npm run build:apk` (+ `--bump` für Updates)
- [!] Gradle-Build und Update-Test – nur auf Diegos PC möglich
- [x] README finalisiert

## Phase 3 – Erweiterungen (nach MVP)
- [ ] Persönliche Bücherregale (UI)
- [x] Lesereise (Grundversion im MVP; Sprungmarken offen)
- [~] Erweiterte Statistiken (Neue Autoren, Jahrzehnte, Belletristik/Sachbuch, längstes/kürzestes sind im MVP; Genrewandel offen)
- [ ] ISBN-Barcode-Scanner (expo-camera)
- [ ] Leseroulette
- [ ] Erinnerungen-Karte
- [ ] Persönliches Ranking (Drag & Drop, Reanimated)
- [ ] Reading Wrapped (inkl. Teilen als Bild)
- [ ] Bücher-Mosaik (Bild speichern/teilen)
- [ ] Bücher-Konstellation
- [ ] Optional: Google Books als zweite Quelle, Zusammenführen beim Import

---

## Testprotokoll

`✔` bestanden · `✖` fehlgeschlagen · `[!]` **nicht durchgeführt** (Grund steht dabei)

| Test | Ergebnis | Datum | Umgebung |
|---|---|---|---|
| Suche nach Titel/ISBN: Mapping echter Antworten | ✔ (Fixtures echter Open-Library-Antworten, Unit-Tests) | 18.12.2026 | Node |
| Suche nach Titel/ISBN live aus der App | [!] nicht durchgeführt – Open Library ist aus der Entwicklungsumgebung gesperrt; `npm run test:live` auf dem PC ausführen | | |
| Übernahme echter Metadaten + Cover auf dem Gerät | [!] nicht durchgeführt – braucht Gerät | | |
| Speichern & Neustart der App | [!] nicht durchgeführt – braucht Gerät | | |
| Flugmodus: alle Kernfunktionen | [!] nicht durchgeführt – braucht Gerät | | |
| Smartphone-Neustart | [!] nicht durchgeführt – braucht Gerät | | |
| App-Cache leeren (Android-Einstellungen) | [!] nicht durchgeführt – braucht Gerät (Daten liegen laut Konfiguration nicht im Cache) | | |
| API nicht erreichbar | ✔ simuliert (Unit-Tests: offline, Timeout, 429/403, 5xx) | 18.12.2026 | Node |
| Statistikberechnung | ✔ Unit-Tests inkl. Mehrfachlektüre, fehlender Daten, Jahresgenauigkeit | 18.12.2026 | Node |
| Backup-Export → Import (Format, Validierung, Ersetzen) | ✔ Unit-Tests | 18.12.2026 | Node |
| Backup speichern/öffnen über Android-Dateiauswahl | [!] nicht durchgeführt – braucht Gerät | | |
| Backup nach Deinstallation + Neuinstallation | [!] nicht durchgeführt – braucht Gerät | | |
| Migration v1 → v2 mit Daten | ✔ Unit-Test | 18.12.2026 | Node |
| Update über ältere Version, Daten erhalten | [!] nicht durchgeführt – braucht signierte APKs vom PC | | |
| `expo prebuild` + Signierung im Gradle-Skript | ✔ geprüft (Signierung, Application-ID, allowBackup=false, entfernte Berechtigungen) | 18.12.2026 | Linux-Container |
| Gradle-Release-Build / APK ohne Dev-Server | [!] nicht durchgeführt – kein Android SDK im Container; auf Diegos PC | | |
| 5.000 Bücher Performance (SQL + Statistik) | ✔ Liste 70 ms, Suche 17 ms, Statistik 51 ms | 18.12.2026 | Node (Gerät kann langsamer sein) |
| 5.000 Bücher flüssiges Scrollen | [!] nicht durchgeführt – braucht Gerät | | |
