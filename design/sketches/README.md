# Design-Skizzen

Drei grobe Richtungen für ein neues Aussehen der Kantine. Sie sind reine Skizzen (statisches HTML, keine App-Logik) und ändern nichts an der laufenden App in `src/`.

Jede Skizze zeigt oben den **Speiseplan** (Lehrkraft) und unten die **Küchenansicht**. Die Namen in der Küchenliste und die Zahlen sind Beispieldaten. Fotos sind gestreifte Platzhalter.

| Skizze | Richtung | Vorschau |
| --- | --- | --- |
| `1-backstube.html` | Dunkel, riesige Gerichtsnamen in Versalien (Anton), ein Akzent in Krustenorange | `1-backstube.png` |
| `2-laufband.html` | Dunkel, Laufband mit Gerichtsnamen, Tage als Slider-Karten, Wochensumme als Ebene unten (Big Shoulders Display) | `2-laufband.png` |
| `3-mehl.html` | Hell (Mehlweiß), Katalog mit großen Fotoflächen, Küche als gelochte Bons (Young Serif) | `3-mehl.png` |

## Bezug zur Referenz

Orientiert an [Impasto Forno Antico](https://www.awwwards.com/sites/impasto-forno-antico). Übernommen wurde der Charakter, nicht das Design:

- Palette: Pflaumenbraun `#312426` und warmes Anthrazit `#2A2523` (beide stehen auf der Awwwards-Seite)
- sehr große Produktüberschriften, ein Laufband mit Brotnamen, ein Produkt-Slider, ein Footer, der sich als Ebene aufschiebt
- warme, handwerkliche Stimmung

Die genauen Schriften und das Layout der Live-Seite waren beim Erstellen nicht einsehbar. Die Schriftwahl ist deshalb eine eigene Entscheidung. Fotos stammen nicht von der Referenz.

## Ansehen

Die HTML-Dateien direkt im Browser öffnen (Schriften liegen in `fonts/`, es wird kein Internet gebraucht). Das Laufband in Skizze 2 läuft nur im Browser, im PNG ist es eingefroren.

Schriften: Anton, Big Shoulders Display, Young Serif, Instrument Sans (alle SIL Open Font License).

## Offene Entscheidungen

- Welche Richtung (oder welche Teile davon)?
- Echte Fotos der Gerichte oder reine Typografie? Skizze 1 kommt ohne Fotos aus, Skizze 2 und 3 brauchen welche.
- Soll die Küchenansicht dunkel bleiben (gut bei wenig Licht, schlechter zu drucken) oder hell sein?
