# DESIGN.md – Designsystem und UI/UX-Vorgaben

> Stand: Phase 1 (Konzeption), 18.12.2026.

## 1. Gestaltungsidee: „Die stille Bibliothek“

Orientierung: die Fallstudie **Margin** von Mariangelis Pagan ([Referenz](https://mariangelis.com/book-tracker-app-margin)). Die öffentlich zugängliche Seite zeigt nur einen Überblick. Übernommen werden ihre Leitideen, nicht ihre konkreten Screens:

- **Architektur und Eleganz einer alten Bibliothek:** Papier statt Bildschirmgrau, ruhige Ordnung, Buchrücken- und Regalanmutung.
- **„Markieren wie im echten Buch“:** Zitate, Hervorhebungen und wichtige Zahlen bekommen einen dezenten Textmarker-Strich (warmes Gelb unter dem Text), wie mit Bleistift/Marker im Buch angestrichen.
- **Lesegedächtnis statt Verwaltung:** Cover und Erinnerungen stehen vorne, Formulare und Zahlenkolonnen treten zurück.

Unsere Übersetzung: modernes, minimalistisches Editorial Design. Viel Weißraum, eine Serifenschrift mit Charakter für Überschriften, eine nüchterne Sans für Bedienung, Dunkelgrün als einzige kräftige Farbe.

## 2. Farben

Alle Farben als Tokens in `src/theme/colors.ts`. Komponenten verwenden nie Hex-Werte direkt.

| Token | Hell | Dunkel | Verwendung |
|---|---|---|---|
| `bg` | `#F7F3EC` (Papier) | `#161512` (warmes Schwarz) | Seitenhintergrund |
| `surface` | `#FFFDF8` | `#1E1C18` | Karten, Sheets |
| `surfaceAlt` | `#EFE8DC` (Beige) | `#26231E` | Abgesetzte Bereiche, Chips, Platzhalter |
| `border` | `#E2D9C9` | `#36322B` | Linien, Rahmen (im Dunkelmodus statt Schatten) |
| `text` | `#1F1D1A` | `#EDE6D8` | Fließtext, Titel |
| `textMuted` | `#6B645A` | `#A39B8C` | Metadaten, Beschriftungen |
| `primary` | `#1F4D3A` (Dunkelgrün) | `#86B89C` | Aktive Tabs, Hauptbuttons, Fortschritt, Diagramme |
| `onPrimary` | `#FFFDF8` | `#10231A` | Text auf Primärfläche |
| `primarySoft` | `#DCE7DF` | `#1F3329` | Ausgewählte Chips, Hintergründe von Kennzahlen |
| `highlight` | `#F1E2A6` | `#5A4D22` | Textmarker-Effekt (Zitate, Hervorhebung) |
| `star` | `#B8862B` (Altgold) | `#D9A94A` | Bewertungssterne |
| `danger` | `#A63D32` | `#E08A7E` | Löschen, Fehler |
| `success` | `#3F7A4F` | `#8CC79B` | Bestätigungen |

Diagrammpalette (Kategorien, z. B. Genres), in dieser Reihenfolge, gedämpft und in beiden Modi unterscheidbar:
Hell: `#1F4D3A` `#B8862B` `#7A5C8E` `#3F6E8C` `#A65A3A` `#6F7D4F` `#9A8F7E` (Sonstige).
Dunkel: `#86B89C` `#D9A94A` `#B49AC7` `#83AFCB` `#D99678` `#A9B884` `#7D7568` (Sonstige).

Kontrast: `text`/`bg` ≈ 15:1, `textMuted`/`bg` ≥ 5:1, `primary`/`bg` ≥ 8:1 (beide Modi) – WCAG AA erfüllt. In der Umsetzung mit einem Kontrastprüfer verifizieren.

**Dark Mode** ist kein invertierter Hellmodus: warme Schwarztöne statt Blauschwarz, keine reinen Weißflächen, Schatten durch feine Rahmen ersetzt, Cover unverändert (nicht abdunkeln), Primärgrün aufgehellt für Kontrast.

## 3. Typografie

Beide Schriften stehen unter SIL Open Font License und werden in die App eingebettet (`assets/fonts`, expo-font Config-Plugin).

- **Überschriften:** *Newsreader* (Serif mit Editorial-Charakter; Gewichte 500, 600, Kursiv 400 für Akzente wie Zitate).
- **Bedienung und Fließtext:** *Inter* (400, 500, 600). Ziffern tabellarisch (`fontVariant: ['tabular-nums']`) in Statistiken.

| Stil | Schrift | Größe/Zeilenhöhe | Verwendung |
|---|---|---|---|
| `display` | Newsreader 600 | 34/40 | Große Kennzahlen, Wrapped |
| `title1` | Newsreader 600 | 28/34 | Bildschirmtitel („Bibliothek“) |
| `title2` | Newsreader 500 | 22/28 | Abschnittstitel, Buchtitel auf Detailseite |
| `title3` | Newsreader 500 | 18/24 | Buchtitel in Listen |
| `quote` | Newsreader Kursiv 400 | 18/28 | Zitate |
| `body` | Inter 400 | 16/24 | Fließtext, Rezensionen |
| `label` | Inter 500 | 15/20 | Buttons, Eingabefelder |
| `meta` | Inter 400 | 14/20 | Autor, Jahr, Seiten |
| `caption` | Inter 500 | 12/16, Versalien +0,6 Laufweite | Kleine Abschnittsmarken („AKTUELL“, „2026“) |

Regeln: max. drei Stile pro Bildschirmbereich, Fließtext max. ~65 Zeichen breit, keine reine Großschreibung außer `caption`.

## 4. Abstände, Raster, Formen

- Basiseinheit 4 dp. Skala: `xs 4`, `sm 8`, `md 12`, `lg 16`, `xl 24`, `2xl 32`, `3xl 48`.
- Seitenrand 20 dp; Abstand zwischen Abschnitten 32 dp.
- Radien: Cover `3` (Bücher sind kantig), Eingaben/Chips `10`, Karten/Sheets `16`, Hauptbutton und FAB vollrund.
- Schatten (nur hell): Cover `0 2 6 rgba(31,29,26,0.18)` – das Buch „liegt auf dem Papier“. Karten ohne Schatten, nur `surface` auf `bg`.
- Cover-Seitenverhältnis immer 2:3. Rastergrößen: Bibliothek 3 Spalten (≥ 600 dp Breite: 5), Übersicht-Karussell 120 dp breit, Detailseite 180 dp breit.

## 5. Komponenten (`src/ui/`)

| Komponente | Beschreibung |
|---|---|
| `Text` | Kennt nur die Typostile oben. |
| `Button` | Varianten: `primary` (grün, vollrund), `secondary` (Rahmen), `ghost` (nur Text), `danger`. Höhe 48. |
| `IconButton` | 48 × 48 Touchfläche, Lucide-Icon 22 dp, Strichstärke 1,75. |
| `Cover` | Zeigt lokales Cover oder **typografischen Platzhalter**: Fläche in einer von 8 gedämpften Farben (aus Titel-Hash), feiner Innenrahmen, Titel in Newsreader, Autor in Inter. Sieht aus wie ein schlichter Leineneinband. |
| `BookRow` | Listenzeile: Cover 48 × 72, Titel, Autor, Meta (Status/Bewertung/Jahr). |
| `BookTile` | Rasterzelle: Cover, darunter optional Titel (2 Zeilen) und Sterne. |
| `Rating` | 5 Sterne, Halbsterne per Tippen links/rechts, Wischen zum Einstellen; Anzeige-Variante klein. |
| `StatusPill` / `StatusPicker` | Status als Pille; Auswahl als Bottom Sheet mit 5 Optionen + Icons. |
| `ProgressBar` / `ProgressRing` | Fortschritt Buch / Jahresziel. |
| `Chip` | Filter, Tags, Genres. |
| `StatCard` | Kennzahl (display) + Beschriftung (caption) + optional Vergleich. |
| `Highlight` | Textmarker-Effekt: farbige Fläche hinter der unteren Hälfte der Textzeile. |
| `Sheet` | Bottom Sheet für Aktionen und Auswahl (einhändig erreichbar). |
| `EmptyState` | Kleine Linienillustration (lokal, SVG), ein Satz, eine Aktion. |
| `SectionHeader` | `caption` links, optional „Alle“ rechts. |
| `charts/*` | `BarChart`, `StackedBarChart`, `DonutChart`, `RankList` – kapseln die Diagrammbibliothek, nutzen Theme-Farben. |

## 6. Navigation und Bildschirmaufbau

- **Untere Navigation** (5 Tabs, Icon + kurzes Label): Übersicht (`house`), Bibliothek (`library`), Leseliste (`bookmark`), Lesereise (`route` oder `milestone`), Statistiken (`chart-column`). Aktiver Tab in `primary`, inaktiv `textMuted`. Höhe 64 + System-Gestenbereich.
- **„Buch hinzufügen“**: runder Button (56 dp, `primary`, Icon `plus`) **rechts unten über der Tab-Leiste** auf allen Haupt-Tabs – liegt im Daumenbereich für Rechtshänder. Öffnet ein Modal, das Suchfeld ist sofort fokussiert.
- **Einstellungen**: Zahnrad oben rechts auf der Übersicht.
- **Regale**: Segment „Alle Bücher | Regale“ oben in der Bibliothek.
- Große Titel oben links (title1), die beim Scrollen in eine kompakte Kopfzeile übergehen.
- **Einhändig:** Primäre Aktionen unten (Sheets, FAB, Speichern-Button am unteren Rand des Formulars), Filter als Bottom Sheet statt Dropdown oben. Destruktive Aktionen nie in der Daumenzone direkt neben häufigen Aktionen.
- **Android:** Edge-to-Edge mit Safe-Area-Abständen, Zurück-Geste schließt Sheets/Modals, Statusleisten-Icons passen sich dem Modus an. Layout bis 360 dp Breite getestet; ab 600 dp mehr Spalten.

## 7. Wichtige Bildschirme (Skizze)

**Übersicht**
```
Guten Abend                          ⚙
2026 ─ 18 von 30 Büchern  ◔ (Ring)
[ Aktuell ]  Cover Cover Cover  →   (Karussell, Fortschritt unter Cover, Tippen = Fortschritt ändern)
[ Kennzahlen ]  18 Bücher | 5.420 Seiten | Ø 3,9 ★
[ Leseaktivität ]  ▁▃▅▂▆▄▇▃▂▅▁▁  (Balken J–D, aktueller Monat grün)
[ Zuletzt beendet ]  Cover Cover Cover
[ Als Nächstes ]  3 Bücher der Leseliste · Alle
```

**Bibliothek**: Titel + Anzahl, Suchfeld, Zeile mit Filter-Chips (Status, Genre, Bewertung, Jahr, Favoriten) und Sortier-/Ansichtsschalter, darunter Raster.

**Buchdetail**: oben großes Cover auf `surfaceAlt`-Fläche (leichte Farbfläche aus dem Cover gemittelt, optional), Titel (title2), Autor, Status-Pille + Sterne direkt antippbar; darunter Abschnitte „Fortschritt“, „Meine Gedanken“ (Rezension), „Notizen & Zitate“ (Zitate mit Highlight), „Lektüren“ (Liste früherer Vorgänge), „Über das Buch“ (einklappbar).

**Buch hinzufügen**: Suchfeld oben mit Scan-Symbol (Phase 3), Ergebnisliste als `BookRow` mit Ausgabe-Info („Deutsch · Fischer · 2012 · 1008 S.“), unten fixiert „Manuell anlegen“.

**Statistiken**: Zeitraum-Segment oben (Dieses Jahr / 12 Monate / Jahr ▾ / Gesamt), dann Kennzahlenreihe, Diagramme jeweils als Karte mit Titel und einer Satz-Erkenntnis („Dein stärkster Monat war März mit 5 Büchern.“).

## 8. Bewegung

- Dauer 150–250 ms, Kurve „ease-out“; nichts federt übertrieben.
- Übergänge: Cover → Detailseite gleitet (Stack-Animation), Sheets schieben von unten, Statuswechsel mit sanfter Farbüberblendung, Zahlen in Kennzahlen zählen beim ersten Erscheinen kurz hoch (max. 600 ms).
- Haptisches Feedback (leicht) bei Statuswechsel, Bewertung und Abschluss eines Buchs.
- Bei „Animationen reduzieren“: nur Überblendungen.

## 9. Texte und Ton

- Duzen, kurz, warm, nie technisch. Beispiele: „Noch keine Bücher. Füge dein erstes hinzu.“, „Gespeichert.“, „Dieses Buch hast du bereits (andere Ausgabe).“
- Keine erklärenden Absätze auf Bildschirmen; Hilfe nur dort, wo eine Entscheidung Folgen hat (Wiederherstellen, Löschen).
- Zahlen und Datum deutsch formatiert: „5.420 Seiten“, „3,9“, „12. März 2026“, ungenaue Daten „März 2019“ bzw. „2019“.

## 10. Ressourcen

Alles lokal in der App: Schriften (`assets/fonts`), Icons (Lucide als Komponenten), Illustrationen der leeren Zustände (eigene schlichte SVG-Linien), App-Icon und Splash (Monogramm „EL“ bzw. stilisiertes aufgeschlagenes Buch in Dunkelgrün auf Papierton). Keine Web-Fonts, keine Remote-Bilder außer Buchcovern beim Hinzufügen.
