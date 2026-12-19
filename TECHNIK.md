# NOOR – Technische Recherche, Architektur und Testprotokoll

Stand: 19.12.2026 · Version 1.0.0

## 1. Ergebnis der Recherche

**Gewählter Weg:** Web-App in Amazon Silk (HTTPS, statisch gehostet). Die Wiederherstellung übernimmt eine Alexa-Routine.
**Verworfen als Hauptweg:** eigener Alexa-Skill (APL) und natives Alexa-Widget.

### Bewertung der Möglichkeiten

Legende: **N** = nachgewiesen (offizielle Dokumentation) · **C** = von der Community berichtet (Foren, mehrere unabhängige Berichte) · **T** = theoretisch möglich, **auf dem Echo Show 8 (2. Gen) noch zu testen**

| Thema | Befund | Status |
|---|---|---|
| Silk auf Echo Show | „Alexa, öffne Silk“ startet den Browser (AWS Silk User Guide) | N |
| Engine | Silk basiert auf Chromium (AWS Silk User Guide) | N |
| Hintergrund-Audio | Silk unterstützt kein Hintergrund-Audio; Ton pausiert, wenn der Tab den Fokus verliert (AWS Silk User Guide) | N |
| Browser-Timeout | Echo Show kehrt nach ca. 4–10 Min. ohne Berührung aus Silk zum Startbildschirm zurück (ioBroker-Forum, Home-Assistant-Forum, MyPage-Skillbeschreibung) | C |
| Video-Schleife gegen Timeout | Ein laufendes, stummes Endlosvideo hielt Silk bei mehreren Nutzern offen; bei manchen Firmware-Ständen unzuverlässig | C |
| Einfrieren | Vereinzelt friert Silk nach 24–36 Std. ein (Home-Assistant-Forum) | C |
| Letzte Seite | „Alexa, öffne Silk“ öffnet die zuletzt besuchte Seite (Home-Assistant-Forum) | C |
| Screen Wake Lock API | In Chromium ab Version 84, nur über HTTPS (Chrome-/MDN-Dokumentation). Ob Echo-Show-Silk sie umsetzt und ob sie den Rücksprung verhindert, ist undokumentiert | T |
| Vollbild | Fullscreen API nur nach Berührung; die Adressleiste verschwindet erst nach Interaktion (Home-Assistant-Forum) | C/T |
| Autoplay-Ton | Chromium erlaubt Ton nach einer Nutzerinteraktion auf der Seite (Chromium Autoplay Policy). Nach einem Neuladen ist erneut ein Tippen nötig | N (Chromium) / T (Silk) |
| Alexa-Routinen | Benutzerdefinierte Aktion („öffne Silk“) in Routinen in Deutschland verfügbar | C |
| Alexa-Widgets (APL) | Echo Show 8: nur **Widget-Shortcut als QuickView-Overlay**, kein dauerhaftes Widget-Panel (nur Echo Show 15). Das Widget muss als Skill veröffentlicht und aus der Galerie installiert werden (Amazon Developer Docs) | N → **ungeeignet** als Daueranzeige |
| Eigener APL-Skill | APL-Dokument bleibt nur bis zum Ende der Skill-Sitzung sichtbar (Amazon Developer Docs). Dauerbetrieb nur mit Workarounds (Reprompts, Routinen); außerdem Veröffentlichung oder Beta-Test nötig | N → **ungeeignet** |
| APL OpenURL | Kann aus einem Skill eine Webseite im Browser öffnen, wird nicht von allen Geräten unterstützt (Amazon Developer Docs). Für NOOR genügt die Routine „öffne Silk“ | N |
| Muslim-Companion-Skill | Hat laut Nutzerin auf dem Gerät nicht funktioniert. Skills hängen von Zertifizierung und Region ab | – |

### Warum keine Skill- oder Widget-Lösung?
- **Priorität 1 (dauerhaft sichtbar):** Ein Widget ist auf dem Echo Show 8 nur ein Overlay, das man öffnen und schließen muss. Ein Skill endet nach kurzer Zeit. Silk ist der einzige offizielle Weg zu einer frei gestalteten Vollbild-Anzeige.
- **Priorität 2 (Adhan):** Ein Skill kann ohne Aufruf durch die Nutzerin keinen Ton abspielen. In Silk kann NOOR den Adhan selbst zeitgesteuert abspielen, solange die Seite sichtbar ist.
- **Bereitstellung:** Eine Web-App braucht weder Entwicklerkonto noch Skill-Zertifizierung noch Kontoverknüpfung.

## 2. Maßnahmen für dauerhafte Sichtbarkeit (in NOOR umgesetzt)

| Maßnahme | Standard | Art |
|---|---|---|
| Screen Wake Lock API, erneutes Anfordern bei Sichtbarkeit und alle 30 s | an | offiziell (Web-Standard) |
| Video-Keepalive: Das NOOR-Logo ist ein stummes MP4/WebM-Endlosvideo (54 KB) | an | experimentell |
| Audio-Keepalive: praktisch unhörbarer Dauerton über die Web Audio API | aus | experimentell |
| Vollbild per Tippen (Startbildschirm, Knopf unten rechts) | – | offiziell |
| Automatischer Start ohne Tippen nach 20 s (z. B. nach Neustart) | an | – |
| Wächter: Nach Einfrieren/Pause wird alles neu berechnet | an | – |
| Nächtlicher Neustart 03:30 gegen Silk-Hänger | aus | experimentell |
| Einbrennschutz: Pixel-Verschiebung um ±3 px alle 3 Min. | an | – |
| Service Worker: App startet auch ohne Internet | an | offiziell |
| Alexa-Routine „Alexa, Gebetsuhr“ → „öffne Silk“ | Anleitung | offiziell (Routinen) |

## 3. Gebetszeiten

- **Primärquelle:** AlAdhan API `GET /v1/calendar/{Jahr}/{Monat}` mit `iso8601=true` (Zeitstempel mit UTC-Offset, dadurch sommerzeitsicher). Die Daten werden pro Monat geladen und im Gerät gespeichert. Ab dem 22. eines Monats wird der Folgemonat vorab geladen. Daten älter als 7 Tage werden erneuert. Bei Fehlern folgen Wiederholungen nach 4 bis 60 Minuten.
- **Ersatz/Offline:** `adhan.js` 4.4.6 (MIT) mit identischen Parametern (Methode, Asr-Schule, Regel für hohe Breiten).
- **Plausibilitätsprüfung:** Weichen die AlAdhan-Daten mehr als 15 Min. von der lokalen Berechnung ab, nutzt NOOR die lokale Berechnung. Die Statuszeile zeigt das an.
- **Transparenz:** Die Statuszeile zeigt immer die Quelle: grün = AlAdhan mit Aktualisierungszeit, gelb = „Offline – Ersatzberechnung aktiv“ bzw. „AlAdhan-Daten unplausibel“.
- **Methoden:** MWL, Diyanet, ISNA, Ägypten, Karachi, Umm al-Qura, UOIF Frankreich, Kuwait, Katar · Asr Standard/Hanafi · Regel für hohe Breiten (Winkelbasiert, Nachtmitte, Siebtel)
- **Korrekturen:** ± 60 Min. je Zeit, auf beide Quellen gleich angewendet
- **Tageswechsel:** Prüfung jede Sekunde. Nach Mitternacht wird neu berechnet, nach dem Isha zeigt die Fajr-Kachel die Zeit von morgen.
- **Sommer-/Winterzeit:** Alle Zeiten sind absolute Zeitpunkte. Die Anzeige erfolgt über `Intl` in `Europe/Berlin`, unabhängig von der Zeitzone des Geräts.
- **Hijri-Datum:** AlAdhan (falls geladen), sonst Umm al-Qura über `Intl`, sonst arithmetisch. Korrektur ± 2 Tage.

### Abgleich AlAdhan ↔ adhan.js (Dinslaken 51,5622 N / 6,7432 E, MWL, winkelbasiert)

| Datum | Quelle | Fajr | Sonnenaufg. | Dhuhr | Asr | Maghrib | Isha |
|---|---|---|---|---|---|---|---|
| 19.12.2026 | AlAdhan | 06:31 | 08:35 | 12:30 | 14:09 | 16:25 | 18:23 |
| 19.12.2026 | adhan.js | 06:31 | 08:35 | 12:31 | 14:09 | 16:25 | 18:23 |
| 21.06.2026 | AlAdhan | 03:03 | 05:15 | 13:35 | 17:58 | 21:54 | 23:59 |
| 21.06.2026 | adhan.js | 03:03 | 05:15 | 13:36 | 17:58 | 21:54 | 23:59 |

Diyanet (19.12.): AlAdhan und adhan.js sind identisch (06:31 · 08:28 · 12:35 · 14:13 · 16:32 · 18:23). UOIF 12° (19.12.): ebenfalls identisch (07:12 · … · 17:48).
Die Abweichung von 1 Minute beim Dhuhr entsteht durch Rundung. Die Hochsommernacht (Isha 23:59) wird korrekt behandelt.

## 4. Koranverse
- 35 sorgfältig ausgewählte Stellen (u. a. 2:152, 2:153, 2:186, 13:28, 20:14, 24:35, 39:53, 94:5–6, 112:1–4; freitags 62:9–10; im Ramadan 2:183, 2:185, 97:1–5).
- Arabischer Text (Uthmani) ist eingebettet: *quran-json* 3.1.2, CC BY 4.0, Quelle The Noble Qur’an Encyclopedia.
- Die deutsche Übersetzung (Bubenheim & Elyas) wird zur Laufzeit von `api.alquran.cloud` geladen, Ersatzquelle `quranenc.com`. Sie wird anschließend dauerhaft im Gerät gespeichert und steht dann auch offline zur Verfügung.

## 5. Adhan
- 9 Muezzine und 3 Fajr-Fassungen aus dem GitHub-Archiv *mohsalvi/adhan-audio*, auf einen festen Commit fixiert und über jsDelivr geladen (Ersatz: raw.githubusercontent). Die Rechte an den Aufnahmen liegen bei den Urhebern; es gibt keine eigene Weiterverbreitung.
- Die gewählten Aufnahmen werden in der Cache Storage gespeichert und funktionieren danach auch offline.
- Eigene MP3-URL möglich (getrennt für Fajr).
- Auslösung: im 2-Minuten-Fenster nach der Gebetszeit, genau einmal pro Gebet und Tag. Die Sperre bleibt auch über ein Neuladen erhalten.
- Lautstärke, sanftes Einblenden, Fajr separat abschaltbar, Modus „nur visuell“.
- Ist der Ton gesperrt (kein Tippen seit dem Laden), erscheint die Einblendung trotzdem, zusammen mit dem Knopf „▶ Adhan abspielen“.

## 6. Automatisierte Tests (Headless Chrome 1280 × 800, simulierte Uhr, API-Mocks)

Ergebnis: **32 von 32 bestanden**.

| Test | Ergebnis |
|---|---|
| AlAdhan-Daten genutzt, Status korrekt | ✓ |
| Übersetzung geladen, Hijri-Datum | ✓ |
| Countdown-Wechsel Dhuhr → Asr → Maghrib exakt zur Gebetszeit | ✓ |
| Adhan-Einblendung und Ton zur Asr-Zeit, Beenden-Knopf | ✓ |
| Kein doppelter Adhan nach Neuladen | ✓ |
| Fajr-Adhan aus → nur Einblendung | ✓ |
| Ton gesperrt → Abspielknopf erscheint | ✓ |
| Tageswechsel 23:59:56 → 00:00 (Datum, Hijri, „morgen“-Logik) | ✓ |
| Sommerzeit 28.03.2027 (01:59 → 03:00), Countdown stetig | ✓ |
| Winterzeit 25.10.2026 (02:59 → 02:00), Countdown stetig, Fajr 05:22 | ✓ |
| Ramadan automatisch erkannt (Februar 2027), Suhoor/Iftar-Countdown | ✓ |
| Arabische Oberfläche (RTL), Freitag → Dschumʿa | ✓ |
| Layout bei 1280×800, 1280×720, 1024×600, 960×540 | ✓ |
| Methodenwechsel (Diyanet) wirkt sofort und wird gespeichert | ✓ |
| Offline-Neustart: Service Worker lädt die App, gespeicherte Zeiten werden genutzt | ✓ |
| Internetausfall ohne Cache → lokale Ersatzberechnung mit Warnhinweis | ✓ |

**Nur auf dem physischen Echo Show prüfbar:** Wirkung von Wake Lock und Video-Keepalive auf den Silk-Rücksprung, Autoplay nach dem Wiederöffnen per Routine, Vollbild, tatsächliche Lautstärke und das Verhalten nach mehreren Tagen Dauerbetrieb. Die Testliste dazu steht in `ANLEITUNG.md`.

## 7. Testmodus
`index.html?now=2026-12-19T14:08:50%2B01:00&speed=60` simuliert Uhrzeit und Geschwindigkeit. Das ist nützlich, um Adhan, Tageswechsel und Nachtmodus vorzuführen. Die Statuszeile zeigt dann „TESTMODUS“.

## 8. Dateien
```
index.html            Oberfläche und Design
app.js                Logik (Zeiten, Adhan, Verse, Einstellungen, Wachhalten)
sw.js                 Service Worker (Offline-Start)
manifest.webmanifest  App-Manifest
data/verses.js        Arabischer Korantext der ausgewählten Verse
vendor/adhan.min.js   adhan.js 4.4.6 (MIT)
fonts/                Amiri, Amiri Quran, Cormorant Garamond, Inter (OFL)
media/                Animiertes Logo (Keepalive-Video), Icons
```
