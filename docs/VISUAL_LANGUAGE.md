# Visuelle Leitlinie: Wii-Show trifft modernes Web

Diese Leitlinie ist für alle TV-Ansichten und Minigames verbindlich. Die Referenz ist die spielerische 3D-Ästhetik klassischer Wii-Spielshows und insbesondere der alten „Schlag den Raab“-Spiele, technisch neu interpretiert mit WebGL, Echtzeitdaten und modernen Displays. Das bestehende „Schlag den Alex“-Intro ist die interne Qualitätsreferenz.

## Kernprinzipien

1. **Echte räumliche Bühne.** Zentrale Titel, Spielobjekte, Karten, Globen, Timer und Ergebnisanzeigen wirken modelliert statt flach. Wo echtes 3D keinen Mehrwert bringt, wird mit 2.5D, Perspektive und klarer Tiefenstaffelung gearbeitet.
2. **Glänzende Show-Materialien.** Lackiertes Orange und Blau, weißes Metall, starke Kantenlichter, kontrollierte Spiegelungen, Bloom und tiefe Schatten bilden die Materialbasis.
3. **Große, eindeutige Gesten.** Ein Ereignis bekommt eine starke Bewegung: Zoom, Einschlag, Drehung, Lichtimpuls oder Kamerafahrt. Dauerbewegung bleibt im Hintergrund und konkurriert nicht mit dem Spielzustand.
4. **Fernsehlesbarkeit vor Dekoration.** Punkte, Timer, Frage und aktiver Spieler müssen aus mehreren Metern Entfernung sofort erkennbar sein. Dekoration darf nie den Spielzustand verdecken.
5. **Moderne Technik bleibt sichtbar.** Live-Pins, synchronisierte Controller, Verbindungsstatus und Echtzeitreaktionen gehören zur Show, werden aber in dieselbe 3D-Bildsprache integriert.

## Visuelles System

- Bühne: sehr dunkles Blau-Schwarz, große orange und blaue Lichtfelder, Strahlen, Partikel und feine Scanline-/Grain-Textur.
- Teamfarben: Alex ist Orange, die Gegner sind Blau. Gelb dient ausschließlich als kurzer Show-Akzent; Grün und Rot bleiben Statusfarben.
- Materialien: hohe Metall- oder Lackwirkung, helle Fasen, klarer Rim-Light-Kontrast und ein begrenzter Bloom-Radius. Flache Pastellkarten und austauschbare SaaS-Dashboard-Optik sind zu vermeiden.
- Typografie: schwere, schmale Versalien für Showtitel und Zahlen; neutrale Sans-Serif für Regeln und Bedienung. Showtexte erhalten Extrusion, Kontur oder Schatten, wenn sie auf dem TV erscheinen.
- Formen: große geometrische Körper, Ringe, Bahnen, Kugeln, Pins und physikalisch nachvollziehbare Bewegungen. Kleine UI-Flächen dürfen gerundet sein, sollen aber wie eingelassene Bedienfelder wirken.

## Bewegung und Ton

- Jede Minigame-Mappe definiert eine kurze Eröffnung, einen ruhigen Spielzustand, einen Treffer-/Bestätigungsimpuls und eine Ergebnisanimation.
- Übergänge verwenden bevorzugt Kamerafahrten, Objektrotation, Scale-Impacts und Lichtwechsel statt gewöhnlicher Seiten-Fades.
- Animationen werden an vorhandene Sounds gekoppelt. Kritische Zustände bleiben auch ohne Ton eindeutig.
- `prefers-reduced-motion` erhält eine reduzierte, aber visuell vollständige Alternative.

## Rollen

- **TV:** maximal inszeniert, räumlich und fernsehlesbar; 3D/WebGL ist hier ausdrücklich erwünscht.
- **Spielerhandy:** große, robuste Interaktionen mit unmittelbarem Licht-, Vibrations- und Farbfeedback; keine kleine Dashboard-Navigation während eines Spiels.
- **Game Master:** dichter und funktionaler, aber mit denselben Materialien, Teamfarben und Statusimpulsen. Bedienbarkeit hat hier Vorrang vor Showanimation.

## Abnahmecheck für neue Minigames

- Wirkt der TV-Screen wie Teil derselben 3D-Show wie das Intro?
- Sind Alex/Orange und Gegner/Blau in jedem relevanten Zustand eindeutig?
- Sind Frage, Timer, Punkte und aktiver Spieler aus TV-Entfernung lesbar?
- Gibt es definierte Animationen für Start, Aktion, Treffer und Ergebnis?
- Bleiben Controller und TV über Socket-Zustände sichtbar synchron?
- Läuft die Szene flüssig und bleibt eine reduzierte Motion-Variante benutzbar?

Das Ziel ist eine erkennbare Hommage und technische Weiterentwicklung, keine pixelgenaue Kopie fremder Logos oder Assets.
