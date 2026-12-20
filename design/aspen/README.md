# Aspen-Skizzen: Bestell- und Küchenansicht

Interaktive Skizzen (reines HTML, CSS, JavaScript) nach `design.json` "Aspen Search Design System".
Alles läuft im Browser. Es gibt keinen Server, die Daten liegen in `localStorage`.

## Öffnen
```
cd design/aspen
python3 -m http.server 8099
```
Dann http://127.0.0.1:8099/index.html öffnen. Ohne Server geht es auch (Datei direkt öffnen), dann ggf. mit Speicher nur im Tab.

## Demo-Konten (nur Demo, Klartext im Browser)
- Lehrkraft: `lehrer@schule.de` / `passwort123`
- Küche: `kueche@schule.de` / `kueche123`

Auf der Anmeldeseite gibt es Schnellzugriff-Buttons. "Demo zurücksetzen" steht im Seitenfuß.

## Seiten
- `index.html`: Start
- `login.html`: Anmelden / Konto erstellen
- `menu.html`: Speiseplan, Bestellen/Stornieren (Lehrkraft)
- `my-orders.html`: Meine Bestellungen
- `dashboard.html`: Küche mit Tag, Woche, Speiseplan pflegen

## Hilfen
- `?today=2026-12-22` setzt "heute" (bleibt gespeichert), `?today=reset` löscht es. Bestellfrist: bis zum Vortag.
- Bestellungen anderer Lehrkräfte werden simuliert. Küche aktualisiert live (storage-Event, 60 s).

## Abweichungen von design.json
- design.json kennt nur Desktop ab 1280px. Ich habe Tablet/Handy-Breakpoints ergänzt.
- Zusätzliche kleinere Wortmarken-Größen für Unterseiten.
- Ersatzschrift Inter Tight (lokal) statt der Original-Grotesk. Geist Mono nur für CTA-Labels.
- Dunkel-Umschalter ist nur dargestellt, ohne Funktion (Dark Theme ist in design.json nicht erfasst).
- Uhr im AM/PM-Format mit "BER". Laufband zeigt Gerichte statt Logos.
- Halftone-Bilder sind generierte Platzhalter (1-Bit-Bayer), keine echten Fotos.

`previews/` enthält Screenshots.
