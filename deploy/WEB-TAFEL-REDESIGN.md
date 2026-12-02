# BATUSMTG · Die Browseroberfläche

BATUSMTG soll sich wie ein gut gepflegter Commander-Tisch anfühlen, nicht wie
sechs konkurrierende Menüs. Die Spielkarten bringen die Farbe und die Bilder.
Das Interface hält sich mit Filz, warmem Holzton, Papier und sparsamem Messing
zurück. Die Textur ist ein kleines SVG; das Bühnenbild mit Portal, Partikeln
und mehreren Lichteffekten wird in der Oberfläche nicht mehr geladen.

- **Startseite:** Ein primärer Einstieg. Der Testtisch bleibt als zweite,
  klar getrennte Aktion erreichbar. Die Motive und ihre Einstellungen bleiben.
- **Lobby, Konto und Einstellungen:** Dieselben Flächen, Randfarben und
  Fokusmarkierungen; keine leere Discord-Kachel auf reinen Gastservern.
- **Deckersteller:** Weniger Dekoration vor der eigentlichen Arbeit; Suche,
  Sammlung, Import und Kartenvorschau behalten ihre Funktionen.
- **Tische:** Farben und Textur geändert, keine Spielregeln, Netzprotokolle,
  Kartenpositionen oder Kamera-Grenzen verändert.
- **Laden:** Der schwere Kartenkatalog und die Spielansichten sind nicht mehr
  Voraussetzung, damit eine frische Startseite sichtbar und bedienbar wird.

## Prüfen

`pnpm test` und `pnpm build` ausführen. Für den Browsertest nach dem Build
`node scripts/test-web-home.mjs` mit installiertem Playwright ausführen;
`PLAYWRIGHT_MODULE` und `CHROME_PATH` können eine vorhandene Installation
und Chromium auswählen. Der Test verwendet nur eine lokale In-Memory-Lobby
und schreibt Bildschirmfotos in `.local/browser`.

Dieser Browser-PR baut weder den Windows-Client noch die Forge-Regeln aus.
