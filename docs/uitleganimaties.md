# Uitleganimaties

Korte animaties die één ding uitleggen, gebouwd uit de storyboards in
`docs/animaties-storyboards.md`. Eén speler, per animatie één definitie.

| Bestand | Wat |
| --- | --- |
| `kern/assets/uitleganimatie.js` | klein laadscript: houdt de ruimte vast, laadt speler, definitie en rekenkern pas vlak voor beeld |
| `kern/assets/uitleganimatie-speler.js` | de speler: knoppen, timing, tekenhulpjes, sitecontrole, stijl |
| `kern/assets/animatie-<id>.js` | één animatie: tekst per stap, duur, tekening, getallen, bron, tekstversie |
| `scripts/animatie-html.mjs` | maakt de HTML-snippet voor op de pagina |
| `scripts/uitleganimatie.test.mjs` | proeven, lopen mee in `npm test` |
| `sites/batterijmaatje/data/animatie-getallen.json` | getallen die niet in de rekenkern staan |

Deze uitleg staat in `docs/` en niet bij de speler, omdat alles in `kern/`
naar de drie sites wordt gekopieerd en dus openbaar wordt geserveerd.

## Een animatie toevoegen

1. **Definitie.** Kopieer `kern/assets/animatie-salderen-2027.js` naar
   `kern/assets/animatie-<id>.js`, met de `id` uit het storyboard. Neem tekst,
   duur, volgorde, `sites`, bron en tekstversie letterlijk over uit het storyboard.
   - `stappen[i].toon`: welke delen van de tekening zichtbaar zijn. Elke stap
     noemt ze allemaal, zodat je in elke volgorde kunt bladeren.
   - `stappen[i].beeld(d, h, laag)`: wat er beweegt. Hulpjes van de speler:
     `h.stroom` (blokjes langs een route; 1 blokje = 1 kWh),
     `h.beweeg` (van/naar), `h.verloop` (tussenstappen), `h.zicht` (in- of
     uitfaden), `h.getal(naam, vorm)`. Zonder beweging tonen ze vanzelf het
     eindbeeld.
   - Kleur alleen via `h.kleur(...)`: `zon`, `groen`, `net`, `vast`,
     `dynamisch` (en `zon-rand`, `groen-tekst`, `inkt`, `licht`).
   - Tekst in de tekening: `font-size` 22, uit de maatlat.
2. **Getallen.** Een getal dat kan veranderen staat niet als tekst in de
   definitie maar in `getallen`, met één van vier bronnen:

   | Bron | Voorbeeld | Wanneer |
   | --- | --- | --- |
   | `uit` + `terugval` | `{ uit: "STANDAARD.stroomprijs", terugval: 0.30 }` | staat in de rekenkern |
   | `som` + `terugval` | `{ som: (k) => k.STANDAARD.opwek / 10, terugval: 350 }` | volgt uit de rekenkern |
   | `data` | `{ data: "vergelijker.stekkerCompleetVan" }` | staat in `sites/batterijmaatje/data/animatie-getallen.json` |
   | `van` | `{ van: (g) => g.zonder - g.besparing }` | volgt uit de andere getallen |

   De terugval is wat de rekenkern nu zegt; de proef faalt als dat niet meer
   klopt. `animatie-getallen.json` heeft twee soorten getallen. Het deel
   `vergelijker` (prijzen en capaciteiten) schrijft
   `genereer-batterijpaginas.mjs` elke dag, in dezelfde run als
   `wat-kost-een-thuisbatterij.html`. De rest (rekenvoorbeeld, voorbeelddag,
   storingsminuten) staat met de hand op een pagina; de proef houdt het
   bestand tegen die pagina. De snippet zet `data`-getallen op de figure
   (`data-getallen`), zodat de speler niets hoeft op te halen.

   In tekst schrijf je `{naam:vorm}`. Vormen: `cent` (30), `centwoord` (een),
   `euro` (€ 0,30), `euroheel` (€ 1.299, − € 26), `heel` (2.900), `komma`
   (5,6), `procent` (0,7 wordt 70), `omlaag` (6,3 wordt 6), `kaal` (zoals
   het is). Staat een getal nog nergens, zet het dan eerst in de rekenkern
   of op de pagina waar het hoort, zodat er één bron is.
3. **Verdelen.** `npm run kern:verdeel`, daarna `npm run stempel`.
4. **Op de pagina.** `node scripts/animatie-html.mjs <id>` en plak de uitvoer
   op de plek uit het storyboard. Op een pagina die
   `genereer-batterijpaginas.mjs` maakt, zet je de snippet in de generator
   (`animatieHtml(animatie("<id>"))`), anders is hij de volgende dag weg. Zet in de `<head>`
   `<script src="assets/uitleganimatie.js?v=<stempel>" defer></script>`.
5. **Controleren.** `npm test` houdt de getallen tegen de rekenkern, de
   snippet tegen de definitie en de site tegen `sites`. Daarna `npm run
   keuring` en `npm run slop`.

Verander je later een getal in de rekenkern, dan faalt de test tot je de
`terugval` en de snippets bijwerkt (stap 4 opnieuw). Dat is de bedoeling:
de tekstversie op de pagina is wat een zoekmachine leest.

## Hoe de speler werkt

- Bij het laden van de pagina alleen stijl en een vaste ruimte (geen
  verspringen). De definitie en de rekenkern komen pas binnen 300 pixels van
  beeld. Start pas als de animatie voor de helft in beeld is, één keer, zonder
  geluid. Aan het eind blijft het laatste beeld staan.
- Bediening op één regel, als een mediaspeler: vorige, afspelen/pauze,
  volgende, voortgangsbalk, opnieuw. Iconknoppen van 44 pixels (afspelen 48),
  met een aria-label en een title voor de naam. Pijltjestoetsen werken ook. Pauze bevriest het beeld; wie
  dan zelf bladert, ziet de stap bewegen maar gaat niet vanzelf door.
- `prefers-reduced-motion`: geen beweging, geen Afspelen; elke stap is een
  stilstaand eindbeeld.
- Staand 4:5 op smalle schermen. De tekstkolom krijgt de hoogte van de langste stap, zodat niets springt tijdens het afspelen; is die tekst lang, dan wordt het vak eenmalig iets hoger als de speler binnenkomt (nog buiten beeld), liggend 16:9 vanaf 560 pixels breed (de
  breedte van de animatie zelf, niet van het scherm).
- Site: uit de canonieke link van de pagina. Staat de site niet in `sites`,
  dan blijft de figure verborgen.
