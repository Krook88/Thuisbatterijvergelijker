# 🔋 Batterijmaatje.nl

Een gebruiksvriendelijke, statische vergelijkingssite voor thuisbatterijen op de Nederlandse markt. Draait op Vercel: geen build-stap, geen server nodig.

## Wat kan de site?

- **Vergelijken** van de populairste thuisbatterijen op capaciteit, vermogen, prijs en prijs per kWh opslag.
- **Filteren** op type (plug-in, AC-gekoppeld, hybride), capaciteit, installatiegemak, merk, Homey, Home Assistant, dynamisch energiecontract en actuele aanbiedingen.
- **Koppelgemak-score** (1 tot 5 sterren) die laat zien hoe makkelijk een batterij aan een bestaand zonnepanelensysteem te koppelen is.
- **Kaart- en tabelweergave**, plus zij-aan-zij vergelijken van maximaal 3 batterijen.
- **Directe links** naar de winkel of aanbieder met de beste prijs ("Bekijk aanbieding").
- **Rekenmodule terugverdientijd** (`rekenmodule.html`): berekent per batterij en per situatie (met of zonder zonnepanelen, vast of dynamisch contract, slim laden en ontladen op uurprijzen) de jaarlijkse opbrengst en terugverdientijd, met instelbare en gedocumenteerde aannames.
- **Keuzehulp** (`advies.html`): adviseert op basis van verbruik, zonnepanelen, contract en wensen de juiste accugrootte (bandbreedte in kWh) en de drie best passende batterijen uit de vergelijker.
- **Uitlegpagina** over de actuele overheidsregels: einde salderingsregeling per 2027, terugleverkosten, btw en subsidies, met bronvermelding.

## Structuur

```
index.html                      De vergelijker
rekenmodule.html                Rekenmodule terugverdientijd
regelgeving.html                Uitleg regels en subsidies
assets/style.css                Vormgeving
assets/app.js                   Filter-, sorteer- en renderlogica
assets/rekenmodule.js           Rekenlogica terugverdientijd
data/batterijen.json            Alle batterijgegevens, prijzen en aanbiedingen
assets/prijs.js                 Prijsvergelijking: één vergelijkprijs incl. btw
assets/kaart.js                 Opmaak van een batterijkaart, gedeeld met de generator
assets/iconen.js                Lijniconen (Lucide), gedeeld met de generator
api/contact.js                  Serverloze functie achter het contactformulier
scripts/update-prices.mjs       Dagelijks prijsupdate-script (Node.js)
scripts/controleer-links.mjs    Controleert interne en externe links
vercel.json                     Cache- en beveiligingsheaders voor Vercel
.github/workflows/
  update-prijzen.yml            Dagelijkse Action: prijzen, pagina's en linkcontrole
```

## De vergelijker staat in de HTML

`index.html` bevat alle kaarten kant-en-klaar tussen de markeringen
`<!-- kaarten:begin -->` en `<!-- kaarten:eind -->`. Die worden geschreven door
`scripts/genereer-batterijpaginas.mjs`, met de opmaak uit `assets/kaart.js` -
dezelfde module die de browser gebruikt, zodat er geen verschil kan ontstaan.
Zodra de bezoeker filtert of sorteert neemt `assets/app.js` het over.

Pas je iets aan de kaart aan, doe dat dan in `assets/kaart.js` en draai daarna
`npm run genereer`. Bewerk de kaarten nooit met de hand in `index.html`: die
worden bij de eerstvolgende generatie overschreven.

## Pagina's die de generator zelf maakt

Naast de productpagina's maakt `npm run genereer` uit dezelfde gegevens:

- `vergelijk/a-vs-b.html` voor de paren die met de hand in `HANDMATIG` staan,
  en voor paren die `scripts/paren.mjs` zelf kiest: zelfde type en passende
  fase, capaciteit binnen 25% en op dezelfde manier gemeten, beide met prijs,
  noodstroom en volledige Koppel-score, en minstens één echt verschil.
  Gekozen paren blijven in `data/vergelijk-paren.json`.
- `merk/<merk>.html` voor een merk met minstens 2 modellen met prijs,
  `capaciteit/<klasse>.html` (de klassen van de kostenpagina) en
  `aansluiting/1-fase.html` en `3-fase.html`, elk vanaf 3 modellen met prijs.

Een pagina die er eenmaal is, verdwijnt niet: zakt hij onder de grens, dan
wordt het een korte pagina met noindex (`data/doorsneden.json`). De tabellen
op deze pagina's staan op prijs per kWh; de volgorde van de vergelijker en de
Koppel-score veranderen er niet door. `VOORBEELDEN` bovenin de generator
beperkt de nieuwe pagina's tot een paar paden, om een nieuwe opzet eerst te
bekijken.

`prijsdalingen.html` toont de batterijen die de afgelopen 7 dagen minstens 2%
goedkoper werden, plus de 8 weken daarvoor. `prijsdalingen.xml` is de
RSS-feed, met één bericht per afgesloten week (maandag tot en met zondag).
De rekensom staat in `scripts/prijsdalingen.mjs`: alleen winkels die aan
beide kanten van de periode een prijs hadden tellen mee.

Elke productpagina heeft onder de specificaties een knop "Meld het". Die opent
`contact.html` met het onderwerp al gekozen en de pagina in een verborgen
veld; `api/contact.js` zet die pagina in de onderwerpregel van de melding.

`saldering-stopt.html` gaat op 1 januari 2027 vanzelf over in de verleden
tijd (`scripts/saldering-na-2027.mjs`). Met `MAATJE_VANDAAG=2027-01-02 npm run
genereer` zie je vooraf hoe dat eruitziet; zet het bestand daarna terug.

## Productfoto's toevoegen

Per batterij kunnen twee velden in `data/batterijen.json`:

```json
"afbeelding": "assets/producten/sessy-5kwh.webp",
"afbeelding_bron": "foto: Sessy"
```

`afbeelding` mag een bestand in de repository zijn of een volledige URL naar een
externe bron. Zonder dit veld verandert er niets: de kaart blijft zoals hij was en de
detailpagina houdt zijn eigen type-illustratie. Er komt dus nooit een leeg vak.

De foto krijgt een vaste verhouding (4:3 op een kaart, 3:2 op een detailpagina) en wordt
ingepast in plaats van bijgesneden, zodat een platte wandbatterij en een hoge staande
kast naast elkaar in de pas lopen. Breedte en hoogte staan in de HTML, zodat de pagina
niet verspringt zodra de afbeelding binnenkomt. Alle foto's laden lui.

Staat er een `afbeelding`, dan komt die ook in de `Product`-markup van de detailpagina;
dat vergroot de kans op een uitgebreid zoekresultaat.

Bewaar bestanden als `.webp` in `assets/producten/`, ongeveer 900 pixels breed. Vul
`afbeelding_bron` als de foto niet van jezelf is: die bronvermelding verschijnt klein in
de hoek van de foto en hoort bij het tonen van andermans beeld.

**Noem de partij bij wie je het beeld hebt gehaald, niet het merk op het apparaat.**
Dat verschil is echt: van de foto's die er stonden kwamen er twaalf van een winkel
terwijl er de merknaam onder stond - de SolaX van Alma Solar, de DMEGC van Stroomwinkel,
de Qcells van Zonnefabriek. Op een site die zijn prijzen bij de winkel natelt is een
bronvermelding die de verkeerde partij noemt precies het soort fout dat het vertrouwen
kost, en het is bovendien de partij die dat beeld gemaakt of gelicentieerd heeft. De
host van het beeld is daarvoor geen maatstaf: fabrikanten zetten hun foto's op
`edge.sitecorecloud.io`, `a.storyblok.com` of een S3-emmer. `afbeelding_via` legt daarom
de pagina vast waar het beeld vandaan komt.

`npm run fotos` doet dit vullen zelf; de hoofd-README beschrijft hoe.

## Meten voor en na een wijziging

Twee hulpmiddelen om een verbetering aantoonbaar te maken in plaats van
aannemelijk. Beide draaien lokaal en starten zelf een server; er hoeft niets
te draaien.

```
npm run meet                 meet de belangrijkste pagina's op 390px breed
npm run meet -- --bewaar     leg de uitkomst vast als ijkpunt
npm run meet:vergelijk       zet de huidige meting naast het ijkpunt
```

Gemeten wordt hoe hoog de navigatie is, waar de eerste knop staat, hoeveel
aanklikbare dingen kleiner zijn dan 44 pixels (de maat waarop een duim
betrouwbaar raakt), en het gewicht van de pagina. Tekstlinks binnen een alinea
tellen niet mee als aanraakvlak: die horen de regelhoogte te volgen. Het
ijkpunt staat in `meting-ijkpunt.json` en hoort mee de repository in, zodat je
altijd kunt terugkijken.

```
npm run beeld:voor           leg de huidige site vast in beeld
npm run beeld:na             leg de nieuwe situatie vast
npm run beeld:verschil       zet ze naast elkaar
```

De afdrukken belanden in `.schermafdrukken/` en blijven buiten de repository.
Het script wacht tot alle afbeeldingen en lettertypen echt binnen zijn, zodat
twee afdrukken van dezelfde onveranderde pagina identiek zijn; zonder die
zekerheid is een vergelijking waardeloos.

## Prijzen vergelijkbaar houden

Winkelprijzen komen zowel incl. als excl. btw binnen en dekken niet altijd hetzelfde.
`assets/prijs.js` rekent alles om naar één vergelijkprijs incl. btw en is de enige plek
waar korting wordt bepaald; de vergelijker, de keuzehulp, de rekenmodule en de generator
van de batterijpagina's gebruiken dezelfde functies. Voeg je een aanbieding toe waarvan
de prijs excl. btw is, zet dan `"btw_inbegrepen": false` bij die aanbieding. Dekt hij
minder dan de richtprijs (bijvoorbeeld zonder P1-meter), zet dan `"omvat": "excl.
P1-meter"`; dan wordt het verschil niet als korting getoond.

## Publiceren

De site staat op Vercel en is gekoppeld aan deze repository: elke push naar de
productiebranch levert automatisch een nieuwe versie op `https://batterijmaatje.nl/`.
Andere branches bouwt Vercel niet; zie `git.deploymentEnabled` in `vercel.json`.

Eén ding gebeurt alleen bij Vercel: `vercel.json` draait als buildCommand
`scripts/css-zonder-commentaar.mjs`, dat het commentaar uit de css van de
deployment haalt. Dat commentaar was zo'n 60 procent van de gecomprimeerde
css, en css houdt de eerste weergave tegen. In git en lokaal blijft alles
zoals het is; een vergelijking van de berekende stijl van elk element op
1280 en 390 pixels gaf geen enkel verschil.

Cache- en beveiligingsheaders staan in `vercel.json`. Het opzetten van een project, het
koppelen van een domein en de bijbehorende DNS-stappen staan in
[VERCEL-DEPLOY.md](../../VERCEL-DEPLOY.md).

## Dagelijkse prijsupdate

De workflow `update-prijzen.yml` draait elke ochtend en:

1. bezoekt de winkel-URL's uit `data/batterijen.json`;
2. leest de actuele prijs uit structured data (schema.org JSON-LD), meta-tags of als laatste redmiddel de paginatekst;
3. accepteert een nieuwe prijs alleen als die dicht genoeg bij de vorige ligt (75% tot 125%); grotere sprongen komen in de samenvatting van de run te staan voor een menselijke controle, want die duiden meestal op een andere variant of een prijs excl. btw;
4. commit de wijzigingen, waarna de site opnieuw wordt gepubliceerd.

Winkels die zich niet automatisch laten uitlezen behouden de laatst bekende prijs. De datum van de laatste succesvolle controle staat per aanbieding in het databestand en per batterij zichtbaar op de site.

Handmatig draaien kan ook: `node scripts/update-prices.mjs` (Node.js 20 of hoger) of via **Actions → Dagelijkse prijsupdate → Run workflow**.

### Bol.com

Bol weert gewone bezoeken van scripts, dus die prijzen lopen via de officiële
partner-API. Zet daarvoor twee repository-secrets klaar onder
**Settings → Secrets and variables → Actions**: `BOL_CLIENT_ID` en
`BOL_CLIENT_SECRET`. Ontbreken ze, dan slaat het script bol over en blijft de
oude prijs staan.

De API werkt op EAN's van dertien cijfers, terwijl een bol-URL het
bol-product-ID van zestien cijfers bevat. Het script zet dat één keer om via
`/products/{bolProductId}/to-ean` en bewaart de gevonden EAN in
`data/batterijen.json`, zodat een volgende run meteen de prijs kan opvragen.
Meldt bol dat het artikel niet in de verkoop is, dan krijgt de aanbieding
`niet_leverbaar` en telt ze niet meer mee voor de kopprijs; heeft bol weer een
prijs, dan gaat de markering er vanzelf af. De client zelf staat in
`kern/scripts/bol.mjs` en is voor de drie sites dezelfde.

## Data bijwerken of batterijen toevoegen

Alle inhoud staat in `data/batterijen.json`. Voeg een object toe aan de `batterijen`-array volgens [DATASCHEMA.md](../../DATASCHEMA.md) en draai daarna `npm run genereer`: de kaarten, productpagina's en sitemap worden vooraf gegenereerd. De volledige stappen staan in [BIJDRAGEN.md](../../BIJDRAGEN.md).

## Contactformulier en linkcontrole

Het contactformulier draait op een serverloze functie (`api/contact.js`) die verstuurt via
de mailserver van TransIP; er is geen externe maildienst en geen DNS-wijziging voor nodig.
Zonder inloggegevens toont het formulier netjes het mailadres in plaats van berichten te
verliezen. De linkcontrole draait mee in de dagelijkse
prijsupdate: het prijsscript meldt zelf welke winkelpagina's verdwenen zijn (het bezoekt
ze toch al), en `controleer-links.mjs` doet de interne links en de overige externe links. Beide staan uitgelegd in
[VERCEL-DEPLOY.md](../../VERCEL-DEPLOY.md).

## Disclaimer

Prijzen, specificaties en regelgeving veranderen regelmatig. De prijs en voorwaarden op de website van de aanbieder zijn altijd leidend.
