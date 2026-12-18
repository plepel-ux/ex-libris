# CLAUDE.md – Technische Leitplanken und Entwicklungsregeln

> Dieses Dokument ist für jeden (Mensch oder KI), der am Code arbeitet. Fachliche Regeln: `SPEC.md`. Gestaltung: `DESIGN.md`. Plan: `TODO.md`.
> Stand: Phase 1 (Konzeption), 18.12.2026. Versionsangaben beim Projektstart in Phase 2 erneut prüfen.

## 1. Leitsätze

1. **Einfach vor clever.** Keine Abstraktion ohne zweiten Anwendungsfall. Keine State-Management-Frameworks, kein ORM, kein eigenes Backend.
2. **Nutzerdaten sind heilig.** Jede Änderung an Datenbank, Dateispeicher oder Backup-Format braucht Migration + Test.
3. **Schichten trennen:** UI → Fachlogik → Datenhaltung / externe Quellen. UI spricht nie direkt SQL oder `fetch`.
4. **Offline ist der Normalfall.** Netzwerk nur in `src/sources/`.
5. **Neue Abhängigkeit nur mit Begründung** in diesem Dokument (Abschnitt 3). Bevorzugt Pakete aus dem Expo SDK.

## 2. Technologie-Stack (geprüft am 18.12.2026)

| Bereich | Wahl | Begründung / Hinweis |
|---|---|---|
| Framework | **Expo SDK 58** (React Native 0.88, React 19.3), TypeScript strict | Aktuelles stabiles SDK (erschienen 15.10.2026). Nur New Architecture. Mindest-Android: 7. compileSdk 37 / targetSdk 36. Node ≥ 22.13. |
| Navigation | **Expo Router** (dateibasiert, `src/app/`) | Vorgabe. Native Tabs + Stack, Modals für „Buch hinzufügen“. SDK 58 hat den Navigationskern umgebaut → nur aktuelle Doku verwenden. |
| Datenbank | **expo-sqlite** (asynchrone API, WAL) | Vorgabe. Liegt im internen App-Speicher (`files/SQLite`), nicht im Cache. Kein libSQL (in SDK 58 entfernt). |
| Dateien | **expo-file-system** (neue API: `File`, `Directory`, `Paths`) | Cover in `Paths.document/covers/`. Achtung SDK 58: `File.write()` ist async. |
| Bilder | **expo-image** | Schnelles Rendern lokaler Dateien, Platzhalter, Übergänge. |
| Icons | **lucide-react-native** + **react-native-svg** | Vorgabe; Icons sind Teil des JS-Bundles, offline. |
| Diagramme | **Eigene schlanke SVG-Diagramme** (`src/ui/charts/*`) auf Basis von react-native-svg | Entscheidung in Schritt 1 (18.12.2026): react-native-gifted-charts ist für SDK 58 / New Architecture nicht bestätigt und braucht zusätzlich expo-linear-gradient. Benötigt werden nur Balken, gestapelte Balken und Donut – das sind je ~80 Zeilen eigener Code, ohne zusätzliche Abhängigkeit und mit voller Kontrolle über das Design. |
| Listen | **@shopify/flash-list** | Performance bei mehreren tausend Covern im Raster. Im Expo SDK enthalten. |
| Schriften | **expo-font** (Config-Plugin, eingebettet) | Schriften werden beim Build in die APK eingebettet, kein Laden zur Laufzeit. |
| Theme/Systemleisten | **expo-system-ui**, `react-native-safe-area-context`, **expo-status-bar** | Hell/Dunkel, Edge-to-Edge, Gestennavigation. |
| Backup | **fflate** (ZIP, reines JS), **expo-sharing**, Dateiauswahl über `File.pickFileAsync` (expo-file-system) | fflate: klein, keine native Abhängigkeit. Speichern via Android-Ordnerauswahl (`Directory.pickDirectoryAsync`, SAF) oder Teilen. |
| Validierung | **zod** | Prüft Backup-Dateien und API-Antworten an einer Stelle. Einzige „Komfort“-Abhängigkeit, durch Datenschutzanforderung gerechtfertigt. |
| IDs | **expo-crypto** `randomUUID()` | UUIDs machen Backups/Zusammenführen später konfliktfrei. |
| Galerie-Cover | **expo-image-picker** | Eigenes Cover wählen. Fragt keine Dauerberechtigung an (Android Photo Picker). |
| Bild verkleinern | **expo-image-manipulator** | Galerie-Cover auf max. 800 px Breite, JPEG 85 %. |
| Animation | React Native `Animated` / `LayoutAnimation`; **react-native-reanimated** + **gesture-handler** erst in Phase 3 (Drag & Drop) | Kein Overhead im MVP. |
| Tests | **Jest** (`jest-expo`), **better-sqlite3** (nur Dev, SQL-Tests in Node), optional **Maestro** (E2E auf Emulator) | Siehe Abschnitt 9. |
| Phase 3 | expo-camera (Barcode), react-native-view-shot (Mosaik/Wrapped als Bild), expo-media-library (Bild speichern) | Erst installieren, wenn die Funktion gebaut wird. |

Bewusst **nicht** verwendet: Redux/Zustand/MobX, TanStack Query, Drizzle/TypeORM, NativeWind/Tamagui, Firebase/Sentry/Analytics, AsyncStorage für Nutzerdaten, WebView, Web/PWA-Ziel.

## 3. Projektstruktur

```
src/
  app/                    Expo-Router-Routen (nur dünne Bildschirme, keine Logik)
    _layout.tsx           Provider: Schriften, Theme, Datenbank, Migrationen
    (tabs)/_layout.tsx    Untere Navigation (5 Tabs) + „Hinzufügen“-Button
    (tabs)/index.tsx      Übersicht
    (tabs)/library/…      Bibliothek, shelves/ (Regale)
    (tabs)/reading-list.tsx
    (tabs)/journey.tsx    Lesereise
    (tabs)/stats.tsx      Statistiken
    book/[id]/index.tsx   Detailseite;  book/[id]/edit.tsx
    add/index.tsx         Suche (Modal); add/editions/[workId].tsx; add/form.tsx
    settings/…            Einstellungen, Datensicherung
  features/<bereich>/     Bildschirm-Bausteine + Hooks je Bereich (dashboard, library, book, add, stats, backup, …)
  ui/                     Wiederverwendbare Komponenten (Text, Button, Card, Cover, Rating, Chip, Sheet, EmptyState, charts/)
  theme/                  Tokens (Farben, Typo, Abstände), ThemeProvider, useTheme
  domain/                 Reine Fachlogik ohne React/Expo: Statusübergänge, Statistik, Duplikate, ISBN, CSV, Genre-Zuordnung
  data/
    db.ts                 Öffnen, PRAGMAs, Adapter-Interface `Db`
    migrations/           001_initial.ts, 002_…  (nur hinzufügen, nie ändern)
    repositories/         books.ts, sessions.ts, notes.ts, tags.ts, shelves.ts, settings.ts, stats.ts
  sources/
    types.ts              Interface `BookSource` + neutrale Typen (SearchHit, EditionDetails)
    openLibrary/          client.ts (Throttle, Timeout, Fehler), mapper.ts, schemas.ts
    registry.ts           aktive Quellen (später: googleBooks/)
  storage/
    covers.ts             Cover speichern/laden/löschen, Pfadauflösung
    backup/               export.ts, import.ts, format.ts (Versionen + Upgrader), csv.ts
  strings/de.ts           Alle UI-Texte zentral (kein i18n-Framework)
  lib/                    Kleinkram: dates.ts, throttle.ts, normalize.ts
assets/fonts, assets/images
plugins/withReleaseSigning.js   lokales Config-Plugin für Release-Signierung
```

Regeln: Code, Bezeichner und Commits auf Englisch; UI-Texte ausschließlich Deutsch in `src/strings/de.ts`. Dateien < ~300 Zeilen. `domain/` importiert nie aus `app/`, `ui/`, `data/` oder Expo.

## 4. Datenfluss und Zustand

- Bildschirm → Hook in `features/` → Repository (`data/`) bzw. Fachlogik (`domain/`).
- Kleines eigenes `useQuery(key, fn)` + `invalidate(keys)` (ca. 40 Zeilen, `src/lib/query.ts`): Schreibende Repository-Funktionen melden geänderte Tabellen, betroffene Bildschirme laden neu. Kein globaler Store.
- Globaler Zustand nur: Theme/Einstellungen (Context) und Datenbankverbindung (`SQLiteProvider`).
- Mehrschrittige Schreibvorgänge (z. B. Status ändern = Buch + Lesevorgang) immer in `db.withTransactionAsync`.

## 5. Datenmodell (SQLite)

Konventionen: IDs `TEXT` (UUID). Zeitstempel `TEXT` ISO-8601 UTC. Daten ohne Uhrzeit `TEXT 'YYYY-MM-DD'` + Genauigkeit. Bool als `INTEGER 0/1`. `PRAGMA foreign_keys = ON`, `journal_mode = WAL`. Jede Tabelle mit Nutzerdaten hat `created_at`, `updated_at`, `is_sample`.

```sql
-- Bibliografische Daten einer Ausgabe (ein Eintrag in der Bibliothek)
CREATE TABLE books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT,
  title_sort TEXT NOT NULL,            -- normalisiert, ohne Artikel ("Der", "The"), für Sortierung/Suche
  isbn10 TEXT, isbn13 TEXT,
  publisher TEXT,
  edition_year INTEGER,                -- Jahr dieser Ausgabe
  first_publish_year INTEGER,          -- Ersterscheinung des Werks
  page_count INTEGER,
  language TEXT,                       -- ISO 639-1 ("de"), aus MARC ("ger") umgerechnet
  description TEXT,
  genre_id TEXT REFERENCES genres(id) ON DELETE SET NULL,
  category TEXT CHECK (category IN ('fiction','nonfiction')),
  series_name TEXT, series_index TEXT,
  cover_file TEXT,                     -- NUR Dateiname relativ zu covers/, nie absoluter Pfad
  cover_source TEXT CHECK (cover_source IN ('openlibrary','user')),
  source TEXT,                         -- 'openlibrary' | 'manual' | später 'googlebooks'
  source_work_id TEXT,                 -- z. B. OL45804W
  source_edition_id TEXT,              -- z. B. OL7353617M
  source_cover_id INTEGER,
  status TEXT NOT NULL DEFAULT 'none'  -- abgeleitet, siehe SPEC 4.2
    CHECK (status IN ('none','want_to_read','reading','paused','finished','abandoned')),
  reading_list_pos REAL,               -- Reihenfolge auf der Leseliste
  is_favorite INTEGER NOT NULL DEFAULT 0,
  rank INTEGER,                        -- persönliches Ranking (Phase 3)
  edited_fields TEXT,                  -- JSON-Liste manuell geänderter Felder (für "Daten neu laden")
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX idx_books_status ON books(status);
CREATE INDEX idx_books_title_sort ON books(title_sort);
CREATE INDEX idx_books_isbn13 ON books(isbn13);
CREATE INDEX idx_books_isbn10 ON books(isbn10);
CREATE INDEX idx_books_work ON books(source_work_id);

CREATE TABLE authors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_sort TEXT NOT NULL,             -- "Mann, Thomas"
  name_norm TEXT NOT NULL,             -- klein, ohne Akzente: Zusammenführen + Suche
  source_author_id TEXT,               -- z. B. OL19981A
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_authors_norm ON authors(name_norm);

CREATE TABLE book_authors (
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (book_id, author_id)
);
CREATE INDEX idx_book_authors_author ON book_authors(author_id);

-- Einzelne Lesevorgänge (Mehrfachlektüre)
CREATE TABLE reading_sessions (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('reading','paused','finished','abandoned')),
  started_on TEXT, started_precision TEXT CHECK (started_precision IN ('day','month','year')),
  finished_on TEXT, finished_precision TEXT CHECK (finished_precision IN ('day','month','year')),
  progress_pages INTEGER, progress_percent REAL,
  rating INTEGER CHECK (rating BETWEEN 0 AND 10),   -- Halbsterne; NULL = unbewertet
  review TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX idx_sessions_book ON reading_sessions(book_id);
CREATE INDEX idx_sessions_finished ON reading_sessions(status, finished_on);

-- Notizen und Zitate
CREATE TABLE notes (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES reading_sessions(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('note','quote')),
  text TEXT NOT NULL,
  page TEXT,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX idx_notes_book ON notes(book_id);

CREATE TABLE genres (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, is_builtin INTEGER NOT NULL, sort INTEGER NOT NULL);

CREATE TABLE subjects (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_norm TEXT NOT NULL UNIQUE);
CREATE TABLE book_subjects (
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, subject_id)
);

CREATE TABLE tags (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_norm TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL);
CREATE TABLE book_tags (
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, tag_id)
);

-- Regale (Tabellen bereits in Migration 001, UI in Phase 3)
CREATE TABLE shelves (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT, sort INTEGER NOT NULL,
  is_sample INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE shelf_books (
  shelf_id TEXT NOT NULL REFERENCES shelves(id) ON DELETE CASCADE,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  position REAL, added_at TEXT NOT NULL,
  PRIMARY KEY (shelf_id, book_id)
);

-- Einstellungen als Schlüssel/Wert (JSON-Werte)
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- Schlüssel: theme ('system'|'light'|'dark'), yearly_goal, library_view ('grid'|'list'),
--            library_sort, last_backup_at, onboarding_done
```

Hinweise:
- **Cover-Pfade relativ speichern.** Der absolute App-Pfad kann sich (v. a. iOS) bei Updates ändern. Auflösung zur Laufzeit in `storage/covers.ts`.
- Sucheingaben werden mit `name_norm`/`title_sort` (klein, ohne Akzente) per `LIKE` durchsucht; reicht für mehrere tausend Bücher. FTS5 erst, wenn messbar nötig.
- Verwaiste Autoren/Tags/Themen werden beim Löschen eines Buchs im selben Vorgang aufgeräumt.

## 6. Migrationen

- Version in `PRAGMA user_version`. Migrationen in `src/data/migrations/NNN_name.ts`, Liste in `index.ts`.
- Beim App-Start: aktuelle Version lesen → wenn kleiner als neueste: **zuerst Kopie der DB-Datei** nach `Paths.document/safety/pre-migration-v{n}.db` (letzte 3 behalten) → jede Migration einzeln in einer Transaktion → `user_version` setzen.
- Schlägt eine Migration fehl: Transaktion zurückrollen, verständliche Fehlerseite mit „Sicherung exportieren“ (der Rohdaten-Kopie) statt Absturz.
- **Eine veröffentlichte Migration wird nie geändert.** Korrekturen = neue Migration.
- Nur additive Änderungen bevorzugen (Spalte/Tabelle hinzufügen). Spalten umbenennen/löschen über „neue Tabelle, kopieren, alte entfernen“.
- Jede Migration bekommt einen Test (better-sqlite3): leere DB → alle Migrationen; DB mit Daten aus Vorversion → Daten danach vollständig vorhanden.
- Das Backup-Format hat eine **eigene** Versionsnummer; `storage/backup/format.ts` enthält Upgrader (v1 → v2 …).

## 7. Speicherorte und Datensicherheit

| Was | Wo | Überlebt Cache leeren / Neustart / Update? |
|---|---|---|
| Datenbank | `files/SQLite/exlibris.db` (expo-sqlite Standard) | Ja |
| Cover | `Paths.document/covers/<bookId>-<kurzhash>.jpg` | Ja |
| Sicherheitskopien (Migration/Restore) | `Paths.document/safety/` | Ja |
| Temporäre Backup-ZIPs, Downloads in Arbeit | `Paths.cache/…` – nach Gebrauch löschen | Nein (gewollt) |

- **Niemals** Nutzerdaten in `Paths.cache`, AsyncStorage oder im Speicher von expo-image ablegen.
- Cover-Download: erst in Cache-Datei, Prüfung (Content-Type image/*, > 1 KB, kein Open-Library-Platzhalter dank `?default=false`), dann atomar in `covers/` verschieben, dann DB-Eintrag.
- `app.json`: `"android": { "allowBackup": false }` → kein automatisches Google-Drive-Backup. Die eigene ZIP-Sicherung ist der einzige Weg aus dem Gerät.
- Keine Berechtigungen außer `INTERNET` (und in Phase 3 `CAMERA` zur Laufzeit). Nicht benötigte Standard-Berechtigungen per `android.blockedPermissions` entfernen.

## 8. Externe Buchquellen

### 8.1 Austauschbare Schnittstelle

```ts
interface BookSource {
  id: 'openlibrary' | 'googlebooks';
  search(query: string, opts: { lang?: string; page?: number; signal?: AbortSignal }): Promise<SearchHit[]>;
  lookupIsbn(isbn: string, signal?: AbortSignal): Promise<EditionDetails | null>;
  listEditions(workId: string, opts: { lang?: string; page?: number }): Promise<EditionSummary[]>;
  getEdition(editionId: string): Promise<EditionDetails>;
  coverUrl(ref: CoverRef, size: 'S' | 'M' | 'L'): string | null;
}
```
UI und Fachlogik kennen nur diese neutralen Typen. Google Books kommt später als zweite Implementierung hinzu (eigene Datei, gleiche Typen).

### 8.2 Open Library – verwendete Endpunkte

| Zweck | Endpunkt |
|---|---|
| Textsuche | `GET https://openlibrary.org/search.json?q=…&lang=de&limit=20&fields=key,title,subtitle,author_name,author_key,first_publish_year,cover_i,edition_count,subject,editions,editions.key,editions.title,editions.language,editions.publisher,editions.publish_date,editions.isbn,editions.number_of_pages,editions.cover_i` |
| ISBN | `GET https://openlibrary.org/isbn/{isbn}.json` (Weiterleitung auf Ausgabe) |
| Ausgabe | `GET https://openlibrary.org/books/{OL…M}.json` |
| Werk (Beschreibung, Themen) | `GET https://openlibrary.org/works/{OL…W}.json` |
| Ausgaben eines Werks | `GET https://openlibrary.org/works/{OL…W}/editions.json?limit=50&offset=…` |
| Autorname (falls Ausgabe nur Keys liefert) | `GET https://openlibrary.org/authors/{OL…A}.json` |
| Cover | `https://covers.openlibrary.org/b/id/{cover_i}-{S|M|L}.jpg?default=false` (bevorzugt über Cover-ID), sonst `/b/isbn/{isbn}-L.jpg?default=false` |

### 8.3 Nutzungsregeln (laut openlibrary.org/developers/api, Stand 12/2026)
- Ohne Kontaktangabe: **1 Anfrage/Sekunde**; mit `User-Agent` inkl. Kontakt-E-Mail: 3/s. Covers-API: **100 Anfragen pro IP je 5 Minuten** (sonst HTTP 403), nicht für Massen-Download gedacht.
- Umsetzung:
  - Ein zentraler Client mit Warteschlange: max. 1 Anfrage/s, Timeout 10 s, ein Wiederholungsversuch bei Netzwerkfehler, kein Wiederholen bei 4xx.
  - `User-Agent: ExLibris/<version> (private non-commercial Android app)` – **ohne** persönliche Daten. Optional kann der Nutzer in den Einstellungen eine Kontakt-E-Mail hinterlegen (siehe offene Entscheidung E4).
  - Suche erst nach 400 ms Tipp-Pause und ab 3 Zeichen; laufende Anfragen werden bei neuer Eingabe abgebrochen (`AbortController`).
  - In-Memory-Cache (LRU, 50 Einträge) für Suchergebnisse und Ausgabedetails während der Sitzung.
  - Cover in Suchergebnissen nur in Größe `S`/`M` über Cover-ID; großes Cover (`L`) nur **einmal** beim Speichern laden.
  - Kein automatisches Nachladen für die ganze Bibliothek; kein Scraping.
  - In „Über die App“: Hinweis und Link „Buchdaten und Cover: Open Library“.
- Mapping-Fallstricke: `description` ist String oder `{type, value}`; Sprachen als `/languages/ger` (MARC → ISO); `publish_date` ist Freitext (Jahr per Regex extrahieren, sonst leer); Autoren an Ausgaben nur als Keys; Themen können sehr viele sein (max. 15 übernehmen, offensichtlichen Lärm wie „Accessible book“, „Protected DAISY“ filtern).
- Alle Antworten mit zod validieren; unbekannte/fehlende Felder führen zu leeren Werten, nie zu Abstürzen.

## 9. Qualität und Tests

- Befehle (nach Setup): `npm run typecheck` (tsc --noEmit), `npm run lint` (ESLint, expo-Konfiguration), `npm test` (Jest), `npm run build:apk`.
- **Unit-Tests (Pflicht):** `domain/` vollständig (Statusübergänge, Statistikregeln inkl. Mehrfachlektüre und fehlender Daten, ISBN-Prüfung, Duplikaterkennung, CSV), Open-Library-Mapper gegen gespeicherte echte Antworten (`__fixtures__/`), Backup-Format (Export → Import ergibt identische Daten; beschädigte/fremde/neuere Dateien werden abgelehnt).
- **Repository-/Migrations-Tests:** gegen better-sqlite3 über das `Db`-Interface (gleiches SQL wie auf dem Gerät).
- **Live-Test (manuell auslösbar, nicht in jedem Lauf):** echte Suche nach Titel und ISBN gegen Open Library.
- **Gerätetests (Checkliste in TODO.md):** Flugmodus, Neustart, Cache leeren, API nicht erreichbar, Backup/Restore inkl. Neuinstallation, Update über ältere Version, APK ohne Dev-Server. Nicht durchgeführte Tests werden ausdrücklich als solche markiert.
- Vor jedem Commit: Typecheck + Tests grün. Nach jedem abgeschlossenen TODO-Schritt ein Commit (Conventional Commits, z. B. `feat(library): grid and list view`).

## 10. Performance

- FlashList für Bibliothek, Leseliste, Lesereise. Cover im Raster in fester Größe (2:3), `expo-image` mit `recyclingKey`.
- Listenabfragen liefern nur benötigte Spalten; Statistiken per SQL-Aggregaten, Feinregeln in `domain/stats` auf vorgefilterten Daten.
- Testdatensatz mit 5.000 Büchern (Generator-Skript) für Performance-Checks: Bibliothek scrollt flüssig, Statistik < 500 ms.

## 11. Barrierefreiheit

- Alle Bedienelemente mit `accessibilityLabel`/`accessibilityRole`; Sterne-Bewertung als einstellbares Element („4,5 von 5 Sternen“).
- Mindest-Touchfläche 48 × 48 dp. Kontraste WCAG AA (siehe DESIGN.md). Schriftgrößen skalieren mit Systemeinstellung (Obergrenze 1,4× für Layout-Stabilität).
- Diagramme haben eine Textalternative (Zusammenfassung oder Tabelle).
- Animationen respektieren „Animationen entfernen“ (`AccessibilityInfo.isReduceMotionEnabled`).

## 12. Build, Signierung, Updates

- **Application-ID (unveränderlich!):** `de.privat.exlibris` (Vorschlag, siehe E1). Wird nach dem ersten installierten Build **nie** mehr geändert, sonst ist kein Update möglich.
- `versionCode` bei jedem Release +1, `version` (z. B. 1.2.0) semantisch.
- Continuous Native Generation: `android/` wird per `npx expo prebuild` erzeugt und ist in `.gitignore`. Native Einstellungen nur über `app.json` / Config-Plugins.
- Lokaler Build unter Windows: `npx expo prebuild -p android` → `android\gradlew.bat assembleRelease`. (EAS „--local“ läuft nicht unter Windows; EAS-Cloud ist nicht nötig.)
- Signierung: Release-Keystore wird **einmalig** erzeugt und **außerhalb** des Repos gespeichert (z. B. `%USERPROFILE%\.exlibris\release.keystore`). Pfad und Passwörter stehen in `%USERPROFILE%\.gradle\gradle.properties` (nicht im Repo). Das lokale Plugin `plugins/withReleaseSigning.js` verdrahtet sie bei jedem Prebuild in `build.gradle`.
- **Keystore + Passwörter zusätzlich sicher sichern** (z. B. Passwortmanager + USB-Stick). Ohne denselben Schlüssel kann die App nie mehr aktualisiert werden, nur neu installiert (Daten dann nur über ZIP-Sicherung rettbar).
- `.gitignore` enthält mindestens: `android/`, `ios/`, `*.keystore`, `*.jks`, `.env*`, `node_modules/`, `dist/`, `*.apk`.

## 13. Arbeitsweise

- Vor neuer Arbeit: `TODO.md` lesen, Schritt auf „in Arbeit“ setzen, danach abhaken.
- Fachliche Unklarheit → `SPEC.md` ergänzen (mit Entscheidung), nicht im Code verstecken.
- Keine kostenpflichtigen Dienste, keine neuen Netzwerkziele außer Open Library ohne Freigabe.
