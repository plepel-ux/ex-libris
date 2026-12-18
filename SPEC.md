# SPEC – Fachliche Anforderungen und Geschäftsregeln

> Stand: Phase 1 (Konzeption), 18.12.2026. Dieses Dokument beschreibt **was** die App tut und nach welchen Regeln.
> Das **wie** steht in `CLAUDE.md` (Technik) und `DESIGN.md` (Gestaltung).

Arbeitstitel der App: **Ex Libris** (siehe offene Entscheidung E1 in `TODO.md`).

---

## 1. Produktvision in einem Satz

Eine private, vollständig lokale Android-App, die als persönliche Bibliothek und Lesegedächtnis dient: Bücher mühelos erfassen, Lesevorgänge festhalten, Gedanken bewahren und das eigene Leseverhalten verstehen.

## 2. Grundprinzipien (nicht verhandelbar)

1. **Daten gehören dem Nutzer und bleiben auf dem Gerät.** Kein Konto, kein Backend, keine Cloud-Datenbank, keine Telemetrie, keine Werbung.
2. **Offline zuerst.** Alles außer der Online-Buchsuche funktioniert ohne Internet.
3. **Nichts erfinden.** Fehlende Buchdaten bleiben leer. Statistiken zeigen offen, wie viele Bücher mangels Angaben nicht berücksichtigt wurden.
4. **Kein Datenverlust.** Destruktive Aktionen brauchen eine Bestätigung; Wiederherstellung und Migrationen legen vorher automatisch eine Sicherheitskopie an.
5. **An externe Dienste geht nur der Suchbegriff** (Titel, Autor oder ISBN). Niemals Bewertungen, Notizen, Rezensionen, Lesehistorie oder Gerätekennungen.

## 3. Begriffe

| Begriff | Bedeutung |
|---|---|
| **Werk** | Das literarische Werk unabhängig von der Ausgabe („Der Zauberberg“). In Open Library: `/works/OL…W`. |
| **Ausgabe** | Eine konkrete Veröffentlichung eines Werks (Verlag, Sprache, ISBN, Seitenzahl). In Open Library: `/books/OL…M`. |
| **Buch** | Ein Eintrag in der Bibliothek des Nutzers. Ein Buch entspricht genau **einer Ausgabe** (oder einem manuell angelegten Eintrag) und verweist optional auf ein Werk. |
| **Lesevorgang** | Ein einzelnes Lesen eines Buchs mit Beginn, Ende, Status, Fortschritt, Bewertung und Rezension. Ein Buch kann beliebig viele Lesevorgänge haben. |
| **Regal (Sammlung)** | Vom Nutzer angelegte Gruppe von Büchern. Ein Buch kann in mehreren Regalen stehen. |
| **Tag** | Freies persönliches Schlagwort. |
| **Thema** | Schlagwort aus Open Library (z. B. „Japan“, „Philosophy“). Wird übernommen, ist bearbeitbar. |
| **Genre** | Ein Hauptgenre pro Buch aus einer festen, erweiterbaren Liste (siehe 6.4). |

## 4. Lesestatus und Lesevorgänge

### 4.1 Status

| Status (UI) | Interner Wert | Bedeutung |
|---|---|---|
| Möchte ich lesen | `want_to_read` | Auf der Leseliste, kein laufender Lesevorgang. |
| Lese ich gerade | `reading` | Es gibt genau einen offenen Lesevorgang. |
| Gelesen | `finished` | Letzter Lesevorgang abgeschlossen. |
| Pausiert | `paused` | Offener Lesevorgang, aktuell ruhend. |
| Abgebrochen | `abandoned` | Letzter Lesevorgang wurde abgebrochen. |

Zusätzlich gibt es Bücher **ohne Status** (`none`), z. B. „besitze ich, aber kein Leseplan“. Diese erscheinen in der Bibliothek, aber nicht auf der Leseliste.

### 4.2 Regeln

- R-4.1 Der **aktuelle Status eines Buchs** ergibt sich aus seinem jüngsten Lesevorgang. Gibt es keinen, ist er `want_to_read` oder `none`. Er wird zur schnellen Filterung zusätzlich am Buch gespeichert und von der Fachlogik in derselben Transaktion gepflegt.
- R-4.2 Ein Buch hat **höchstens einen offenen** Lesevorgang (Status `reading` oder `paused`).
- R-4.3 Statuswechsel und ihre Wirkung:
  - → *Lese ich gerade*: Gibt es einen offenen Vorgang, wird er fortgesetzt. Sonst wird ein neuer Vorgang mit Beginn = heute angelegt.
  - → *Pausiert*: Der offene Vorgang wird pausiert. Ohne offenen Vorgang wird einer angelegt.
  - → *Gelesen*: Der offene Vorgang wird mit Ende = heute abgeschlossen. Ohne offenen Vorgang wird ein abgeschlossener Vorgang angelegt (Beginn leer, Ende = heute, beides editierbar). Danach fragt die App optional nach Bewertung.
  - → *Abgebrochen*: Der offene Vorgang endet mit Status abgebrochen und Ende = heute.
  - → *Möchte ich lesen*: Ein offener Vorgang wird **nicht gelöscht**, sondern als abgebrochen markiert, wenn er Fortschritt hat; ist er leer (kein Fortschritt, keine Bewertung, kein Text), wird er entfernt.
  - **„Erneut lesen“** (Aktion auf der Detailseite bei Status *Gelesen*/*Abgebrochen*): legt einen neuen Vorgang an. Frühere Vorgänge mit Bewertung und Rezension bleiben unverändert erhalten.
- R-4.4 Datumsangaben: Beginn ≤ Ende. Ende darf nicht in der Zukunft liegen. Für nachgetragene, alte Lektüren darf das Datum **ungenau** sein (nur Jahr oder Jahr + Monat), siehe 4.3.
- R-4.5 Fortschritt wird in Seiten gespeichert (0 … Seitenzahl). Ist keine Seitenzahl bekannt, wird Prozent erfasst. Beim Abschluss wird der Fortschritt auf 100 % gesetzt.
- R-4.6 Lesevorgänge sind auf der Detailseite einzeln bearbeitbar und löschbar (mit Bestätigung).

### 4.3 Datumsgenauigkeit

Jedes Lese-Datum hat eine Genauigkeit: `day`, `month` oder `year`. Gespeichert wird immer ein vollständiges Datum (Monatserster bzw. 1. Januar) plus Genauigkeit. Statistiken verwenden ein Datum nur in der Auflösung, die es tatsächlich hat (siehe 8.2).

## 5. Bewertung, Rezension, Notizen, Zitate

- R-5.1 Bewertung: 0 bis 5 Sterne in halben Schritten. Gespeichert als ganze Zahl 0–10 (Halbsterne). `leer` = nicht bewertet; **0 Sterne ist eine echte Bewertung** und wird in Durchschnitten mitgezählt, „nicht bewertet“ nicht.
- R-5.2 Bewertung und Rezension gehören zu einem **Lesevorgang**. Die angezeigte „aktuelle Bewertung“ eines Buchs ist die des jüngsten bewerteten abgeschlossenen Vorgangs.
- R-5.3 Notizen und Zitate gehören zum **Buch** und können optional einem Lesevorgang und einer Seitenzahl zugeordnet werden. Zitate können als „Lieblingszitat“ markiert werden.
- R-5.4 Favorit ist eine Eigenschaft des **Buchs** (nicht des Lesevorgangs).

## 6. Buchdaten

### 6.1 Felder (alle außer Titel optional)

Titel*, Untertitel, Autor(en) in Reihenfolge, Cover, ISBN-10, ISBN-13, Genre, Belletristik/Sachbuch, Themen, Seitenanzahl, Erscheinungsjahr des Werks, Erscheinungsjahr der Ausgabe, Verlag, Kurzbeschreibung, Sprache, Reihe + Band-Nr., Quelle + externe IDs (Werk, Ausgabe, Cover-ID), Favorit, persönliche Tags.

### 6.2 Übernahme aus Open Library

- R-6.1 Übernommen wird nur, was die Schnittstelle liefert. Nichts wird geraten oder ergänzt.
- R-6.2 Ausgabe-Angaben (ISBN, Verlag, Seitenzahl, Sprache, Ausgabejahr) haben Vorrang vor Werk-Angaben. Werk-Angaben (Beschreibung, Themen, Ersterscheinung) ergänzen, wo die Ausgabe nichts liefert.
- R-6.3 Alle übernommenen Felder sind danach frei bearbeitbar. Eine spätere Aktualisierung aus dem Internet („Daten neu laden“) ist eine bewusste Nutzeraktion und zeigt vorher, welche Felder sich ändern würden; manuell bearbeitete Felder werden nicht stillschweigend überschrieben.
- R-6.4 Reihenzugehörigkeit liefert Open Library nur unzuverlässig (freier Text an der Ausgabe). Sie wird übernommen, wenn vorhanden, sonst bleibt sie leer.

### 6.3 Duplikate

- R-6.5 **Starke Warnung**, wenn eine ISBN (10 oder 13, normalisiert) bereits vorhanden ist.
- R-6.6 **Hinweis**, wenn dasselbe Werk (gleiche Werk-ID) oder derselbe normalisierte Titel + Hauptautor bereits vorhanden ist: „Du hast bereits eine Ausgabe dieses Buchs. Trotzdem hinzufügen?“
- R-6.7 Eine Warnung verhindert das Speichern nie. Verschiedene Ausgaben desselben Werks sind ausdrücklich erlaubt.

### 6.4 Genre und Belletristik/Sachbuch

Open Library kennt keine Genres, nur Themen (Subjects). Darum:

- R-6.8 Es gibt eine feste Startliste deutscher Genres (z. B. Roman, Krimi & Thriller, Fantasy, Science-Fiction, Historischer Roman, Klassiker, Lyrik, Biografie, Geschichte, Philosophie, Psychologie, Wissenschaft, Wirtschaft, Politik & Gesellschaft, Reise, Ratgeber, Kunst & Kultur, Kinder- & Jugendbuch, Comic & Graphic Novel). Eigene Genres können ergänzt werden.
- R-6.9 Beim Übernehmen schlägt die App anhand einer festen Zuordnungstabelle (Thema → Genre) ein Genre und Belletristik/Sachbuch vor. Gibt es keinen eindeutigen Treffer, bleibt das Feld leer. Der Vorschlag ist im Formular sichtbar und änderbar.

## 7. Buchsuche (Online)

1. „Buch hinzufügen“ ist von jedem Hauptbildschirm erreichbar.
2. Eingabe von Titel, Autor oder ISBN in **ein** Suchfeld. Eine gültige ISBN-10/13 (mit oder ohne Bindestriche, Prüfziffer validiert) wird automatisch erkannt.
3. **ISBN-Suche** → direkt die konkrete Ausgabe. **Textsuche** → Liste von Werken mit Cover, Titel, Autor, Ersterscheinung, Anzahl Ausgaben; bevorzugt mit deutscher Ausgabe.
4. Bei einem Werk kann „Andere Ausgabe wählen“ geöffnet werden: Liste der Ausgaben mit Sprache, Verlag, Jahr, Seiten, ISBN, Cover; Filter „Deutsch / Alle Sprachen“.
5. Auswahl → vorausgefülltes Formular (Status wählen, persönliche Angaben optional) → Speichern. Erst jetzt wird das Cover heruntergeladen.
6. „Manuell anlegen“ ist auf dem Suchbildschirm immer sichtbar und funktioniert offline.

Fehlerfälle (verständliche Meldungen, nie technische Codes):

| Situation | Verhalten |
|---|---|
| Kein Internet | „Keine Internetverbindung. Du kannst das Buch manuell anlegen.“ + Button |
| Dienst nicht erreichbar / Zeitüberschreitung (10 s) | „Open Library antwortet gerade nicht. Versuch es später erneut oder lege das Buch manuell an.“ |
| Anfragelimit erreicht (HTTP 429/403) | „Zu viele Anfragen in kurzer Zeit. Bitte warte einen Moment.“ |
| Keine Treffer | Vorschläge: Schreibweise prüfen, nur Nachnamen des Autors, ISBN verwenden; „Manuell anlegen“ |
| Cover-Download scheitert | Buch wird trotzdem gespeichert, mit Platzhalter; Cover kann später erneut geladen werden |

## 8. Statistiken – Berechnungsregeln

Alle Werte werden ausschließlich aus lokalen Daten berechnet. Unter jeder Kennzahl, die wegen fehlender Angaben unvollständig ist, steht dezent: „ohne 4 Bücher ohne Seitenangabe“.

### 8.1 Was zählt als „gelesen“?

- R-8.1 Gezählt werden **abgeschlossene Lesevorgänge** (Status `finished`) mit Enddatum. Abgebrochene, pausierte und laufende Vorgänge zählen nicht als gelesen.
- R-8.2 Ein abgeschlossener Vorgang ohne jedes Enddatum zählt in der Gesamtzahl („insgesamt gelesen“), aber in keiner zeitbezogenen Statistik.

### 8.2 Zeitbezug

- R-8.3 Zuordnung zu einem Zeitraum über das **Enddatum** des Vorgangs.
- R-8.4 Datum mit Genauigkeit `year` zählt in Jahreswerten, aber nicht in Monatswerten (Hinweis „x ohne Monatsangabe“). Bei Filter auf einen Zeitraum, der kein ganzes Jahr ist, werden sie nicht berücksichtigt.
- R-8.5 Zeitraumfilter: Dieses Jahr (Standard), Letzte 12 Monate, ein bestimmtes Jahr, Gesamt.

### 8.3 Mehrfachlektüren

- R-8.6 **Mengenwerte** zählen jeden Lesevorgang: gelesene Bücher pro Monat/Jahr, gelesene Seiten, Lesejahresziel. Wer ein Buch zweimal liest, hat zweimal gelesen.
- R-8.7 **Verteilungs- und Vorliebenwerte** zählen jedes Buch im Zeitraum **einmal**: Genreverteilung, Belletristik/Sachbuch, Erscheinungsjahrzehnte, meistgelesene Autoren (Anzahl verschiedener Bücher), längstes/kürzestes Buch, durchschnittliche Seitenzahl.
- R-8.8 **Bewertungen**: Durchschnitt über die Bewertungen der abgeschlossenen Vorgänge im Zeitraum, je Buch nur die jüngste Bewertung im Zeitraum. Unbewertete Vorgänge werden ausgelassen.
- R-8.9 **Bestbewertete Bücher**: sortiert nach jüngster Bewertung, bei Gleichstand nach Enddatum (neueste zuerst).

### 8.4 Einzelne Kennzahlen

| Kennzahl | Regel |
|---|---|
| Gelesene Seiten | Summe der Seitenzahl je abgeschlossenem Vorgang. Bücher ohne Seitenzahl werden ausgelassen und ausgewiesen. |
| Ø Seiten pro Buch | Mittel über verschiedene Bücher mit Seitenzahl. |
| Neu entdeckte Autoren | Autoren, deren **erstes jemals** abgeschlossenes Buch im Zeitraum liegt. Autoren werden über ihre ID zusammengeführt (normalisierter Name, Open-Library-Autor-ID falls vorhanden). |
| Erscheinungsjahrzehnte | Ersterscheinungsjahr des Werks, ersatzweise Jahr der Ausgabe. |
| Genrewandel über die Jahre | Je Jahr Anteil der Genres an verschiedenen gelesenen Büchern (gestapelte 100-%-Balken), max. 6 Genres + „Sonstige“. |
| Jahresziel | Anzahl abgeschlossener Vorgänge im laufenden Kalenderjahr / Ziel. Fortschritt „im Plan“, wenn ≥ Ziel × verstrichener Jahresanteil. |
| Leseaktivität pro Monat (Dashboard) | Abgeschlossene Vorgänge je Monat des laufenden Jahres. |

## 9. Bereiche der App

### 9.1 Übersicht (Startseite)
Aktuell gelesene Bücher (mit Fortschritt, direkt aktualisierbar), Jahresziel-Fortschritt, Kennzahlen des Jahres (Bücher, Seiten, Ø Bewertung), Leseaktivität pro Monat, zuletzt abgeschlossene Bücher, Vorschau Leseliste. Später: „Erinnerung“-Karte (Phase 3). Leerer Zustand mit Einladung, das erste Buch hinzuzufügen und optional Beispieldaten zu laden.

### 9.2 Bibliothek
Raster (Cover) oder Liste, umschaltbar, Auswahl wird gespeichert. Suche über Titel, Untertitel, Autor, Tags. Filter: Genre, Status, Bewertung (ab x Sternen / unbewertet), Lesejahr, Favoriten, Regal. Sortierung: Titel, Autor (Nachname), zuletzt gelesen, Bewertung, zuletzt hinzugefügt. Anzeige der Anzahl („312 Bücher“ bzw. „24 von 312“). Zugang zu den Regalen (Phase 3).

### 9.3 Leseliste
Alle Bücher mit Status *Möchte ich lesen*, manuell sortierbar per „nach oben“ oder Ziehen (Ziehen in Phase 3). Später: Leseroulette.

### 9.4 Lesereise (Phase 3)
Chronologische Zeitleiste aller abgeschlossenen Vorgänge, gegliedert nach Jahr und Monat, mit Cover, Titel, Datum, Bewertung. Schnellsprung zu Jahren. Mehrfachlektüren erscheinen mehrfach (mit Kennzeichnung „2. Lektüre“).

### 9.5 Statistiken
MVP: Bücher pro Monat/Jahr, Seiten, Ø Seiten, Ø Bewertung, Genreverteilung, meistgelesene Autoren, Bestbewertete. Phase 3: übrige Kennzahlen aus Abschnitt 8.

### 9.6 Buchdetailseite
Großes Cover, Titel, Autor(en), bibliografische Angaben (einklappbar), Status-Umschalter, Fortschritt, Bewertung, Rezension des aktuellen Vorgangs, Liste früherer Lesevorgänge, Notizen & Zitate, Tags, Regale, Favorit. Aktionen: Bearbeiten, Erneut lesen, Cover ändern (Galerie / neu laden / entfernen), Löschen.

- R-9.1 **Löschen eines Buchs** entfernt alle zugehörigen Lesevorgänge, Notizen, Zitate, Tag- und Regalzuordnungen und das lokale Cover – nach Bestätigung mit Nennung dessen, was verloren geht.

### 9.7 Regale (Phase 3)
Erstellen, umbenennen, löschen, Bücher zuordnen (aus Detailseite und Mehrfachauswahl in der Bibliothek). R-9.2 Löschen eines Regals entfernt nur die Zuordnungen, nie die Bücher.

### 9.8 Einstellungen
Jahresziel, Design (Hell / Dunkel / System), Datensicherung (Export, Wiederherstellung, CSV), Zeitpunkt der letzten Sicherung, Beispieldaten laden/entfernen, alle Daten löschen, Über die App (Version, Datenquelle Open Library mit Hinweis/Link).

## 10. Datensicherung

### 10.1 Format
ZIP-Datei `exlibris-backup-JJJJ-MM-TT-HHMM.zip`:

```
manifest.json    Formatversion, App-Version, Schema-Version, Erstellungszeit, Anzahl je Tabelle, Prüfsummen
data.json        alle Tabellen als Arrays (inkl. Einstellungen)
covers/<datei>   alle lokal gespeicherten Cover
```

- R-10.1 Die **Formatversion** wird bei jeder inkompatiblen Änderung erhöht. Ältere Formate werden beim Import in das aktuelle Format überführt; neuere als die App kennt, werden abgelehnt („Diese Sicherung stammt aus einer neueren App-Version. Bitte aktualisiere zuerst die App.“).
- R-10.2 Export speichert über die Android-Dateiauswahl (Ordner wählen, z. B. „Downloads“) oder über „Teilen“ (Drive, Mail, …). Danach wird „Letzte Sicherung“ aktualisiert.
- R-10.3 Erinnerung: Liegt die letzte Sicherung > 30 Tage zurück und gibt es Änderungen seitdem, zeigt die Übersicht einen dezenten Hinweis.

### 10.2 Wiederherstellung
1. Datei wählen. 2. Prüfung: ZIP lesbar, Manifest vorhanden, Formatversion unterstützt, Daten entsprechen dem Schema, Verweise stimmig (z. B. Lesevorgang → existierendes Buch), Anzahl und Prüfsummen passen, referenzierte Cover vorhanden. 3. Zusammenfassung anzeigen („312 Bücher, 410 Lesevorgänge, 290 Cover, erstellt am …“). 4. Sicherheitsabfrage: „Deine aktuelle Bibliothek wird vollständig ersetzt.“ 5. Automatische interne Sicherheitskopie des aktuellen Stands. 6. Ersetzen in einer Transaktion; schlägt etwas fehl, bleibt der alte Stand unverändert.

- R-10.4 MVP unterstützt nur **vollständiges Ersetzen**. Zusammenführen ist eine spätere Erweiterung.
- R-10.5 Eine Sicherung ist unabhängig von der Installation: Nach Deinstallation und Neuinstallation lässt sie sich vollständig wiederherstellen.

### 10.3 CSV-Export
Eine Zeile pro Buch, UTF-8 mit BOM, Semikolon als Trennzeichen (öffnet korrekt in deutschem Excel). Spalten: Titel, Untertitel, Autoren (durch „; “ getrennt), ISBN-13, ISBN-10, Verlag, Ausgabejahr, Ersterscheinung, Seiten, Sprache, Genre, Belletristik/Sachbuch, Status, Anzahl Lektüren, letzter Beginn, letztes Ende, aktuelle Bewertung (z. B. 4,5), Favorit, Tags, Regale, hinzugefügt am. CSV ist ein Export, kein Sicherungsformat.

### 10.4 Alle Daten löschen
Zweistufige Bestätigung (Eingabe von „LÖSCHEN“). Entfernt Datenbankinhalte, Cover und Einstellungen; die App startet danach wie neu installiert.

## 11. Beispieldaten

Optional ladbar (Übersicht im leeren Zustand und in den Einstellungen): ca. 25 gemeinfreie Klassiker mit erfundener Lesehistorie über drei Jahre, Bewertungen, einigen Notizen und Zitaten, ohne Cover (Platzhalter). Alle Beispieldatensätze sind markiert und mit „Beispieldaten entfernen“ restlos entfernbar, ohne echte Daten zu berühren.

## 12. Kreative Erweiterungen (Phase 3, in der Architektur vorgesehen)

| Funktion | Kurzbeschreibung | Datenbedarf |
|---|---|---|
| Leseroulette | Zufälliges Buch aus der Leseliste, optional gefiltert (Genre, max. Seiten). Animation „Buch wird gezogen“. | vorhanden |
| Reading Wrapped | Jahresrückblick als Folge von Seiten im Story-Format: Anzahl, Seiten, Lieblingsbuch, längstes Buch, Lieblingsgenre, neue Autoren, schnellstes Buch, Monat mit den meisten Büchern. Als Bilder teilbar. | vorhanden |
| Bücher-Mosaik | Collage der Cover eines Zeitraums, als PNG speicher- und teilbar. | lokale Cover |
| Bücher-Konstellation | Netz aus Büchern, verbunden über gemeinsame Autoren, Genres, Themen. Zoom und Antippen öffnet Buch. | Themen, Autoren |
| Erinnerungen | Karte auf der Übersicht: Lieblingszitat, Notiz oder „Vor 3 Jahren hast du … beendet“. Nur in der App, keine Push-Nachrichten. | vorhanden |
| Persönliches Ranking | Lieblingsbücher per Ziehen sortieren. | Spalte `rank` an Büchern |
| ISBN-Scanner | Kamera scannt EAN-13-Barcode → ISBN-Suche. Kameraberechtigung erst beim ersten Scan. | vorhanden |
