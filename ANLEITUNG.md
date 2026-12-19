# NOOR – نور · Einrichtung Schritt für Schritt

Digitale Gebetsuhr für den **Amazon Echo Show 8 (2. Generation)** in Dinslaken.
NOOR ist eine Web-App, die im eingebauten Browser **Silk** läuft. Sie braucht keine Anmeldung, zeigt keine Werbung und speichert Einstellungen nur auf dem Gerät.

Die Einrichtung dauert etwa 20 Minuten. Teil A machst du einmalig am Computer, Teil B direkt am Echo Show.

---

## Teil A – NOOR im Internet bereitstellen (einmalig, am Computer)

Der Echo Show braucht eine öffentliche **HTTPS-Adresse**. Am einfachsten und kostenlos geht das mit **GitHub Pages**.

1. Auf <https://github.com> ein kostenloses Konto anlegen bzw. anmelden.
2. Oben rechts **„+“ → „New repository“**.
   - Repository name: `noor` (kurz halten, die Adresse muss später am Echo getippt werden)
   - **Public** auswählen → **Create repository**.
3. Auf der neuen Seite **„uploading an existing file“** anklicken.
4. Die ZIP-Datei entpacken und **den gesamten Inhalt des Ordners `noor`** (alle Dateien **und** die Unterordner `data`, `fonts`, `media`, `vendor`) in das Browserfenster ziehen. → **Commit changes**.
   - Wichtig: `index.html` muss direkt im Hauptverzeichnis liegen, nicht in einem Unterordner.
5. Im Repository **Settings → Pages**:
   - *Source*: **Deploy from a branch**
   - *Branch*: **main**, Ordner **/ (root)** → **Save**.
6. Nach 1–2 Minuten erscheint oben die Adresse, z. B.
   **`https://DEIN-NAME.github.io/noor/`**
   Einmal am Computer öffnen und prüfen, ob die Uhr erscheint.

*Alternativen:* Netlify oder Cloudflare Pages funktionieren genauso (Ordner hochladen → HTTPS-Adresse). Wichtig ist nur, dass alle Dateien zusammen hochgeladen werden.

**Updates:** Geänderte Dateien einfach erneut hochladen. Der Echo Show übernimmt die neue Version beim nächsten Laden automatisch.

---

## Teil B – Einrichtung auf dem Echo Show 8

### 1. NOOR öffnen und als Lesezeichen speichern
1. Sagen: **„Alexa, öffne Silk.“**
2. Oben in die Adresszeile tippen und die Adresse aus Teil A eingeben, z. B. `dein-name.github.io/noor`.
3. Im Silk-Menü die Seite als **Lesezeichen** speichern.
4. Auf den Startbildschirm von NOOR tippen („Bismillah – zum Starten tippen“).
   **Dieses eine Tippen ist wichtig:** Damit erlaubt Silk den Adhan-Ton, schaltet in den Vollbildmodus und aktiviert das Wachhalten des Bildschirms.

> Silk öffnet beim nächsten „Alexa, öffne Silk“ normalerweise die zuletzt besuchte Seite, also wieder NOOR.

### 2. Persönliche Einstellungen
Auf das **Zahnrad** unten rechts tippen oder **lange auf die Uhr drücken**.

| Bereich | Empfehlung |
|---|---|
| **Allgemein** | Namen eintragen (erscheint im Gruß). Der Wohnort ist auf Dinslaken voreingestellt. |
| **Gebetszeiten** | Berechnungsmethode der eigenen Moschee wählen (z. B. *Diyanet* für DITIB-Moscheen, sonst *Muslim World League*). Anschließend die Zeiten mit dem Gebetskalender der Moschee vergleichen und mit den **Korrekturen (± Minuten)** angleichen. |
| **Adhan** | Muezzin wählen, Lautstärke einstellen, Fajr-Adhan bei Bedarf separat ausschalten, dann **Adhan-Test** drücken. |
| **Anzeige** | Nachtmodus (Standard: ab Isha + 60 Min. gedimmt bis 30 Min. vor Fajr). |
| **Bildschirm wach halten** | Standardmäßig an: Wake Lock + Video-Keepalive. |

Die Lautstärke des Echo Show wirkt **zusätzlich**: z. B. „Alexa, Lautstärke 6“.

### 3. Bildschirm-Einstellungen am Echo Show (falls vorhanden)
Die Menüs unterscheiden sich je nach Software-Version. Unter **Einstellungen → Anzeige** bzw. **Startbildschirm & Uhr**:
- **Automatischer Ruhemodus** / **Nachtmodus** des Echo Show **ausschalten**. NOOR hat einen eigenen Nachtmodus.
- **Adaptive Helligkeit** kann eingeschaltet bleiben.

### 4. Automatische Wiederherstellung mit einer Alexa-Routine (sehr empfehlenswert)
Falls der Echo Show doch zum Startbildschirm zurückspringt, holt eine Routine NOOR mit einem Satz zurück:

1. **Alexa-App** öffnen → **Mehr → Routinen → „+“**.
2. **Wenn Folgendes passiert:** *Sprache* → „**Gebetsuhr**“.
3. **Aktion hinzufügen:** *Benutzerdefiniert* → eingeben: **„öffne Silk“**.
4. **Gerät:** den Echo Show 8 auswählen → **Speichern**.

Danach genügt: **„Alexa, Gebetsuhr.“**

**Optional (auf dem Gerät testen):** Eine zweite Routine mit **Zeitplan** (z. B. täglich 05:00, 12:00, 15:00 und 18:00) und derselben Aktion „öffne Silk“ öffnet NOOR automatisch wieder. Ob Silk dabei die Seite neu lädt, lässt sich nur am Gerät prüfen. Nach einem Neuladen ist der Ton eventuell erst nach einem Tippen wieder freigegeben. NOOR zeigt das unten rechts mit dem Hinweis **„🔈 Tippen, um den Adhan zu aktivieren“** an.

---

## Was NOOR zeigt
- Uhrzeit mit Sekunden, deutsches und islamisches Datum (Hijri, korrigierbar ± 2 Tage)
- Gebetszeiten Fajr · Sonnenaufgang · Dhuhr (freitags *Dschumʿa*) · Asr · Maghrib · Isha
- Hervorhebung des nächsten Gebets und Live-Countdown. Zwischen Fajr und Sonnenaufgang zusätzlich „Fajr-Zeit endet in …“
- Automatischer Adhan zu den fünf Gebeten mit Einblendung. Fajr ist separat abschaltbar.
- Wechselnde Koranverse auf Arabisch mit deutscher Übersetzung (Bubenheim & Elyas) und Surenangabe. Freitags und im Ramadan kommen passende Verse dazu.
- Ramadan-Modus (automatisch im Ramadan) mit Countdown bis zum Ende des Suhoor (Imsak) und bis Iftar
- Automatischer Nachtmodus
- Statuszeile: Datenquelle (AlAdhan oder lokale Ersatzberechnung), Aktualisierungszeit und Wachhalte-Status

## Wichtige Grenzen (ehrlich gesagt)
- **Der Adhan erklingt nur, solange NOOR in Silk sichtbar ist.** Silk spielt laut Amazon keinen Ton im Hintergrund ab. Springt das Gerät zum Startbildschirm, ruft NOOR erst nach dem erneuten Öffnen.
- Ob der Echo Show 8 (2. Gen) Silk dauerhaft offen hält, hängt von der Amazon-Firmware ab. NOOR nutzt dafür alle bekannten Mittel. Die Wirkung lässt sich aber nur auf dem Gerät selbst prüfen (siehe Testliste unten).
- Nach einem Neustart des Geräts muss NOOR einmal mit „Alexa, Gebetsuhr“ bzw. „Alexa, öffne Silk“ geöffnet werden.

---

## Testliste für das Gerät (bitte einmal durchgehen)

| # | Test | So geht's | Erwartet | ✓ |
|---|---|---|---|---|
| 1 | Darstellung | NOOR öffnen, antippen | Alles passt auf den Bildschirm, nichts ist abgeschnitten | ☐ |
| 2 | Adhan-Test | Einstellungen → Adhan → „Dhuhr“ | Einblendung + Adhan in gewählter Lautstärke | ☐ |
| 3 | Wachhalten | Einstellungen → Info: *Wake Lock = aktiv?* Dann 30 Min. nicht berühren | NOOR bleibt sichtbar | ☐ |
| 4 | Dauerbetrieb | Über Nacht stehen lassen | Morgens noch sichtbar, Datum gewechselt | ☐ |
| 5 | Echter Adhan | Vor einer Gebetszeit nichts anfassen | Adhan ertönt pünktlich | ☐ |
| 6 | Routine | „Alexa, Gebetsuhr“ vom Startbildschirm aus | NOOR erscheint wieder | ☐ |
| 7 | Nach Routine | Prüfen, ob unten „🔈 Tippen …“ erscheint | Falls ja: Ton braucht nach dem Wiederöffnen ein Tippen | ☐ |
| 8 | Internetausfall | Router kurz ausschalten | Statuszeile: „Offline – Ersatzberechnung aktiv“, Zeiten bleiben | ☐ |
| 9 | Neustart | Stecker ziehen, wieder einstecken, „Alexa, Gebetsuhr“ | NOOR lädt (auch ohne Internet) | ☐ |
| 10 | Vergleich Moschee | Zeiten mit dem Moscheekalender vergleichen | Abweichung ≤ 1–2 Min., sonst Korrektur setzen | ☐ |

**Falls Test 3 oder 4 scheitert:** Unter *Bildschirm wach halten* zusätzlich **Audio-Keepalive** einschalten und erneut testen. Hilft auch das nicht, bleibt die Routine („Alexa, Gebetsuhr“) als Wiederherstellung.

## Datenschutz
NOOR sendet nur die Koordinaten des Wohnorts an die AlAdhan-API (für die Gebetszeiten) und lädt Koranübersetzungen und Adhan-Audio von öffentlichen Servern. Es gibt keine Konten, kein Tracking und keine Werbung. Name und Einstellungen bleiben im Browser des Echo Show.
