# Schlag den Alex

Eine browserbasierte Garten-Game-Show: Alex tritt in digitalen und physischen Minigames gegen die Gäste an. Ein Fernseher zeigt die Show, Handys dienen als Controller und unter `/gamemaster` läuft die Spielleitung.

Das Projekt kennt genau eine globale Show. TV, Gäste und Game Master verbinden sich automatisch; öffentliche Raumcodes oder Raum-Auswahlmasken gibt es nicht. Intern bleibt eine persistente Show-ID für MongoDB und Neustarts erhalten.

## Schnellstart

Voraussetzungen: Node.js 22+ lokal (Heroku verwendet Node 24) und pnpm.

```bash
cp .env.example .env
pnpm install
pnpm dev
```

- TV: `http://localhost:5173/`
- Spieler: `http://localhost:5173/play`
- Game Master: `http://localhost:5173/gamemaster`
- 3D-Intro-Demo: `http://localhost:5173/intro`
- API-Status: `http://localhost:3000/api/health`

Das lokale Game-Master-Passwort lautet gemäß `.env.example` `oxenstop`. Ohne `MONGODB_URI` verwendet der Server einen flüchtigen Speicher. Sobald der Connection String gesetzt ist, werden Spielstände und Inhalte in MongoDB gespeichert.

## Minigames

Jedes Spiel lebt vollständig in `minigames/<id>`. Der Frontend-Build entdeckt die Ordner über Vite, der Server erzeugt seine Registry automatisch vor Build und Test. `status: "planned"` hält Platzhalter aus der spielbaren Auswahl heraus.

Alle neuen TV-Ansichten und Minigames folgen der verbindlichen [visuellen Leitlinie](docs/VISUAL_LANGUAGE.md): eine moderne WebGL-/Echtzeit-Fortsetzung des glänzenden 3D-Looks klassischer Wii-Spielshows.

## Alex-Handy

Das Alex-Handy wird exklusiv über den Game Master verbunden. Unter `/gamemaster` erzeugt die Spielleitung einen einmaligen, zehn Minuten gültigen QR-Code. Normale Spieler-Links können sich nicht selbst als Alex registrieren. Wird ein neues Alex-Handy autorisiert, ersetzt es die bisherige Verbindung; in der Show kann immer nur genau ein Gerät Alex sein.

## Show-Ablauf

Der Game Master verwaltet eine geordnete Vorschau aller kommenden Bausteine. Ein Minispiel erhält entsprechend seiner Reihenfolge unter den wertenden Spielen 1, 2, 3 usw. Punkte. Punktlose Sequenzen wie Intro, Pause oder Bildercollage können dazwischen eingefügt, verschoben und entfernt werden, ohne die Punktefolge zu unterbrechen.

## 3D-Spielintro

Die etwa 6,76 Sekunden lange Three.js-Animation synchronisiert sich mit `assets/Audio/Game Sounds/intro.wav`. Sie läuft auf dem TV automatisch, sobald der Game Master den aktuellen Spiel-Slot wechselt. In der Route `/intro` lässt sie sich unabhängig davon starten, wiederholen und mit einem frei wählbaren Spieltitel testen.

Die vier Beat-Einblendungen verwenden `alex1.png` bis `alex4.png` in `assets/Images/Alex`. Solange ein Bild fehlt, zeigt die Demo an derselben Stelle einen nummerierten Platzhalter.

Foto-Timeline: `alex1` startet bei 0,64 s und bleibt bis 2,98 s, `alex2` läuft bis 3,54 s, `alex3` bis 3,95 s und `alex4` bleibt anschließend bis zum Ende des Intros sichtbar.

## Qualität und Deployment

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm deploy -- "Meine Änderung"
```

Der Deployment-Befehl prüft und baut beide Apps, zeigt die zu commitenden Dateien, erstellt nach Bestätigung einen Commit und pusht denselben Stand zu `origin/main` (Cloudflare Pages) sowie `heroku/main`.
