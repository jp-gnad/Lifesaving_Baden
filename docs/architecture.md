# Architekturuebersicht

Diese Datei beschreibt den aktuellen Ist-Zustand der Anwendung. Sie soll schnellen Einstieg ermoeglichen und ist bewusst nah an der vorhandenen Struktur gehalten.

## Architektur in einem Satz

Die Anwendung ist eine statische Mehrseiten-Webseite ohne Build-Schritt, bei der jede HTML-Seite ihre Abhaengigkeiten manuell laedt und ihre UI ueber Vanilla-JavaScript in den DOM rendert.

## Technischer Stack

- HTML fuer Seitenshells
- CSS pro Seite bzw. Feature
- Vanilla-JavaScript ohne Bundler
- Clientseitiges Laden von Excel-Dateien via `xlsx.full.min.js`
- Teilweise externe Datenquellen ueber `fetch()`
- Eigenstaendiger Cloudflare Worker fuer live geladene ILS-Weltrekorde
- PWA-Metadaten ueber `web/site.webmanifest`

## Hauptschichten

### 1. HTML-Seitenshells

Die HTML-Dateien unter `web/*.html` definieren:

- Metadaten
- Stylesheet-Reihenfolge
- Script-Reihenfolge
- Platzhalter wie `#site-header`, `#content`, `#site-footer`

Die eigentliche Fach-UI wird erst durch JavaScript erzeugt.

### 2. Globale Basismodule

Fast alle Seiten nutzen dieselben Grundbausteine:

- `web/js/header.js`
  - Rendert die Hauptnavigation und spiegelt die reale Seitenhierarchie.
- `web/js/note.js`
  - Gemeinsame Footer-/Hinweislogik.
- `web/js/particles_snow.js`
  - Globaler optischer Effekt.

### 3. Shared-Infrastruktur

`web/js/shared/` ist aktuell der wichtigste Wiederverwendungsbereich:

- `excel_loader.js`
  - Laedt `xlsx.full.min.js` bei Bedarf.
  - Kapselt Excel-URLs.
  - Bietet Workbook-Cache pro Seitenaufruf und validiert Datenabrufe standardmaessig per HTTP.
  - Mit dem Script-Attribut data-refresh-on-return prueft der Loader beim erneuten Anzeigen der Seite die geladenen Dateien per HEAD und laedt die Seite bei einer neuen Version neu.
- `club_names.js`
  - Gemeinsame Club-Zuordnungen fuer Clubs, Athleten und Tabellen: Bodman-Ludwigshafen, Muellheim-Neuenburg, Teningen, Waldshut-Tiengen und Villingen-Schwenningen mit ihren jeweiligen Vorgaengern.
  - `normalize` liefert den gemeinsamen Clubnamen; `affiliation` bewahrt bei entsprechend konfigurierten Zusammenschluessen die historische Ortsgruppe fuer einzelne Leistungen und Athleten-Wettkaempfe.
  - Wird vor den jeweiligen Datenlesern geladen; die Stuetzpunkt-Zuordnung bleibt in `ClubsData`.
- `document_library.js`
  - Gemeinsames Geruest fuer die PDF-Bibliothek der Kaderrichtlinien.
  - Nutzt GitHub API und `localStorage`-Cache.
- `competition_page.js`
  - Gemeinsames Geruest fuer Wettbewerbsseiten mit Bildkarussell, optionalem Passwort-Gate und geschuetztem Inhaltsbereich.

### 4. Feature-Bereiche

- `web/js/uebersicht/`
  - Aggregiert den gesamten Datenbestand fuer die Uebersicht: Personen, Ortsgruppen, Wettkaempfe, Starts sowie Geschlechter- und Altersverteilung. Pro Person zaehlt das Alter beim letzten erfassten Wettkampf. Die Altersverteilung zeigt jedes Jahr einzeln bis 29 und fasst hoehere Alter als `30+` zusammen. Die Ortsgruppen-Normalisierung stammt aus `ClubsData`.
- `web/js/startseite/`
  - Startseiteninhalt und Hero-/Carousel-Logik
- `web/js/athleten/`
  - Athleten-Suche, Top-10, Datenaufbereitung
- `web/js/profil/`
  - Profilkopf, Tabs, Charts, LSC-Berechnung
  - `profil_lv.js` ordnet LV-Kürzel und ausgeschriebene Namen den Anzeigenamen und Cap-Dateien für Profilkopf und Tabs zu.
  - `profil.js` laedt `records.json` parallel zur Arbeitsmappe und ergaenzt Erfolge und Rekord-SVGs. Die Zuordnung zur Wettkampfzeit prueft Athlet, Wettkampf, Datum, Lauf und Disziplinzeit.
  - Beim direkten Aufruf ueber `file://` bezieht das Profil die Rekorddaten von GitHub Pages oder aus dem GitHub-Repository. Lokal bearbeitete Daten lassen sich ueber den lokalen HTTP-Server pruefen.
- `web/js/clubs/`
  - Club-Daten, Suche, Profilansicht, Top-10
  - `clubs_profile_achievements.js` rendert im Clubprofil die Wettkampfbeteiligungen und Gold-/Silber-/Bronzebilanz. Das Modul wird vor `clubs_profil.js` geladen und erhaelt dessen Datenloader und Gliederungs-/Athletennormalisierung als Hilfsfunktionen. Die Berechnung arbeitet unabhaengig von der Anzeige auf `Tabelle2`; Tests: `node --test scripts/test_club_achievements.cjs`.
  - Alle neun Club-Top-10 nutzen eine gemeinsame Regionsauswahl: Gesamt, Laender (BV, Spalte 27) oder Bundeslaender/Landesverbaende (LV, Spalte 13). Optionen stammen aus `Tabelle2` und verwenden die Normalisierung von `ClubsData`. Das Dropdown zeigt die Cap-SVGs ueber `ClubsSearch.renderAvatar` und unterstuetzt Tastaturbedienung. Die Auswahl filtert die Daten vor der Berechnung; auch DQ-Mindeststarts und Club-Score gelten innerhalb dieser Auswahl.
- `web/js/punkterechner/`
  - Rechnerlogik, Controls, Athletenuebernahme und Client fuer ILS-Weltrekorde
- `cloudflare/ils-records-worker/`
  - Liest die offizielle ILS-Rekordseite bei jedem Aufruf serverseitig und liefert normalisierte JSON-Daten
- `web/js/0_gadges/`
  - Aeltere, aber zentrale generische Engines fuer Tabellen, Passwort-Gate und Karussells

### 5. Inhalte und Assets

- `web/assets/png/`, `web/assets/svg/`, `web/assets/fonts/`, `web/assets/MP4/`
  - Visuelle Assets
- `content/kaderkriterien/`
  - PDF-Dokumente ausserhalb des Web-Roots
- `web/data/`
  - Excel-Dateien und JSON-Daten

## Laufzeitmodell

Typischer Ablauf einer Seite:

1. HTML-Seite bindet Basisskripte und Feature-Skripte in fester Reihenfolge ein.
2. Shared- oder Feature-Module registrieren ihre API auf `window`.
3. Die Seiten-Bootstrap-Datei reagiert auf `DOMContentLoaded`.
4. Sie rendert UI in `#content`.
5. Danach werden Daten geladen und Unterkomponenten gemountet.

## Wichtige Architekturmerkmale

### Script-Reihenfolge ist semantisch wichtig

Da viele Module ueber `window.*` gekoppelt sind, ist die Reihenfolge der `<script>`-Tags Teil der Architektur. Ein Modul kann fehlschlagen, obwohl sein Code korrekt ist, wenn die HTML-Reihenfolge nicht mehr stimmt.

### Seiten sind Konfiguration plus Bootstrap

Einige neuere Bereiche sind bereits besser strukturiert:

- `kriterien.js` konfiguriert `DocumentLibraryPage`.
- `deutschlandpokal.js`, `bodenseepokal.js` und `juniorenrettungspokal.js` konfigurieren `CompetitionPage`.
- `startseite.js` ist auf einen kleinen Bootstrap reduziert.

### Excel ist zentrale Laufzeitabhaengigkeit

Ein grosser Teil der Fachlogik arbeitet direkt auf Excel-Daten:

- Athleten
- Profil
- Clubs
- Punkterechner
- Kaderstatus
- Wettbewerbs- und Pflichtzeiten-Tabellen

Damit ist das Datenschema in `Tabelle2` faktisch ein Kernbestandteil der Anwendungsarchitektur.

Die Weltrekordberechnung des Punkterechners ist davon getrennt: Sie nutzt bei jedem Seitenaufruf den Cloudflare Worker `ils-records.jp-gnad.workers.dev`, der die aktuelle ILS-Weltrekorduebersicht ohne dauerhaften Cache ausliest.

## Architektur-Hotspots

Diese Dateien sind aktuell besonders relevant und risikobehaftet:

- `web/js/profil/profil_tabs.js`
  - Sehr grosse Datei mit viel UI-, Daten- und Eventlogik in einem Modul.
- `web/js/profil/profil_lsc.js`
  - Fachlich komplexe LSC-Berechnung mit hoher Kopplung an Datenschema und Rekordwerte.
- `web/js/0_gadges/PZ_tabellen.js`
  - Generische Pflichtzeiten-Engine mit Excel-Parsing und Renderlogik.
- `web/js/0_gadges/Qualli_tabellen.js`
  - Aehnlich zentral fuer den Kaderstatus.
- `web/js/0_gadges/Punkte_tabellen.js`
  - Kern fuer Nominierungslisten auf Wettbewerbsseiten.

## Wiederkehrende Muster

### Positiv

- Kleine HTML-Shells
- Erste Shared-Abstraktionen in `web/js/shared/`
- Feature-Ordner fuer mehrere Kernbereiche

### Aktuell noch aufwendig fuer KI und Wartung

- Viele globale `window`-Abhaengigkeiten
- Doppelte Helper wie `h(...)` in mehreren Dateien
- Mehrfach definierte Spalten-Mappings fuer `Tabelle2`
- Gemischte Verantwortung innerhalb einzelner Grossdateien
- Uneinheitliche Benennung aelterer Dateien und Ordner

## Wo man fuer Aenderungen typischerweise startet

- Navigation oder globale Seitelemente: `web/js/header.js`, `web/js/note.js`
- Datenfluss ueber Excel: `web/js/shared/excel_loader.js`
- Athleten und Profil: `web/js/athleten/`, `web/js/profil/`
- Clubs: `web/js/clubs/`
- Punkterechner: `web/js/punkterechner/`
- Wettbewerbsseiten: `web/js/shared/competition_page.js` plus `web/js/0_gadges/`
- Dokumentbibliotheken: `web/js/shared/document_library.js`
