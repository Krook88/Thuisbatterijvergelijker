# Wat komt er op de site, en wat niet

De prijzen werken zichzelf dagelijks bij en `scripts/nieuwe-modellen.mjs`
meldt elke dag welke modellen er in winkels staan die wij niet hebben. Wat er
vervolgens mee gebeurt is mensenwerk, en dat is met opzet zo: een verkeerd
toegevoegd model krijgt een pagina, een prijs en een plek in de vergelijking
zonder dat iemand de specificaties heeft gezien.

Dit bestand legt de keuzes vast die anders elke week opnieuw ter discussie
staan. Wie een kandidaat uit `data/nieuwe-modellen.json` beoordeelt, kijkt
eerst hier.

## Twee getallen die op hetzelfde lijken

Dit is de fout die op deze sites het vaakst is gemaakt - vijf keer inmiddels, elke
keer in een andere gedaante:

| | wat er misging | wat het scheelde |
|---|---|---|
| btw | winkelprijs excl. btw naast incl. btw | 21% |
| capaciteit | bruto pakketmaat naast bruikbare | Zendure 2400: 420 -> 504 euro/kWh |
| prijsomvang | apparaat naast compleet gebruiksklaar | SolaX: 1.625 tegenover 5.700 euro |
| vermogen | milde dag naast ontwerptemperatuur | NIBE S2125-8 levert er 5 |
| stuksprijs | micro-omvormer naast string-omvormer | Enphase: 109 tegenover 1.558 euro |

Telkens hetzelfde patroon: een getal dat vergelijkbaar lijkt maar het niet is,
omdat het onder andere omstandigheden is gemeten of iets anders omvat. En
telkens viel het pas op toen iemand het toevallig opmerkte.

**Regel: een getal waarop de site vergelijkt, heeft een veld dat vastlegt wát
het is.** `capaciteit_soort`, `vermogen_conditie`, `scop_conditie`,
`panelen_per_eenheid`, `btw_inbegrepen`. Staat dat veld leeg, dan betekent dat
"niemand heeft het nagekeken" - en dat is iets anders dan "het klopt".

`node scripts/vergelijkbaar.mjs` bewaakt dat. Hij controleert twee dingen: of
elk geregistreerd vergelijkveld zijn conditie ingevuld heeft, en of er nieuwe
getalsvelden opduiken die nergens geregistreerd staan. Dat tweede is de echte
bewaking - de volgende keer dat iemand een veld toevoegt waarop gesorteerd gaat
worden, staat het in het rapport voordat het stilletjes de vergelijking in
glijdt. Het register staat boven in dat script; aanvullen is mensenwerk.

Hij draait mee in de dagelijkse workflow, maar laat de run niet falen: er staan
er nu nog 46 open en een controle die altijd rood staat leest niemand meer.

## Capaciteit: we vergelijken op wat je er echt uit haalt

Fabrikanten geven twee getallen op. De bruto pakketmaat ("nominaal") en wat je
er werkelijk uit haalt ("bruikbaar"), en dat scheelt tot twintig procent. Zet je
die naast elkaar zonder onderscheid, dan lijkt een batterij goedkoper per kWh
zonder dat er iets goedkoper is - precies dezelfde fout als een prijs excl. btw
naast een prijs incl. btw zetten.

**Norm: `capaciteit_kwh` is de bruikbare capaciteit.** Dat is wat de besparing
bepaalt, en dus wat de bezoeker vergelijkt.

Dat dit ertoe doet bleek bij de Zendure SolarFlow 2400 Pro. Winkels noemden
2,88 kWh, de fabrikant 2,4 kWh, en dat leek op bruto tegenover bruikbaar. Dat
was het niet: 2.400 Wh is de nominale maat van de ingebouwde accu, en 2,88 kWh
hoort bij de AB3000L-uitbreiding die sommige winkels erbij verkopen. Wat er
bruikbaar van overblijft, publiceert Zendure niet. Eerst stond hij hier als
"2,4 bruikbaar van 2,88 bruto"; dat was een aanname die als feit gelezen werd.
De les: een verschil tussen twee getallen is pas bruto tegenover bruikbaar als
de fabrikant dat zelf zegt.

Per model leggen we vast waar het getal vandaan komt:

```json
"capaciteit_kwh": 2.4,
"capaciteit_soort": "nominaal",
"capaciteit_nominaal_kwh": 2.4
```

`capaciteit_soort` is `"bruikbaar"`, `"nominaal"`, of afwezig als het niet is
vastgesteld. Zolang het niet vaststaat hoort de site dat te zeggen in plaats van
te doen alsof; `Prijs.capaciteitToelichting()` levert die tekst.

`npm run capaciteit` laat zien hoe ver we zijn en waar je het eerst moet kijken.

## Warmtepompen: onder welke omstandigheden geldt een getal?

Bij een warmtepomp betekent hetzelfde getal verschillende dingen, afhankelijk
van waar het gemeten is. Dat is dezelfde valkuil als btw bij prijzen en bruto
bij capaciteit, maar hier zit hij op de twee cijfers waar een koper zijn keuze
op baseert.

**Vermogen.** "7 kW" is meestal gemeten bij 7 graden buiten - een milde dag,
precies wanneer je de pomp het minst nodig hebt. De Stiebel WPL 07 ACS heet 7 kW
en levert er 2,08 bij A2/W35. Wie op het typenummer afgaat koopt een pomp die
zijn huis op de koudste dag niet warm krijgt.

**SCOP.** Het seizoensrendement hangt af van de aanvoertemperatuur. Bij 35
graden (vloerverwarming) haalt een pomp ruim een punt meer dan bij 55 graden
(radiatoren in een bestaande woning). De hele lijst ligt tussen 4,5 en 5,0, dus
dat verschil is groter dan de spreiding die de site laat zien.

**Norm:**

```json
"vermogen_kw": 5, "vermogen_conditie": "Prated",
"scop": 4.7,      "scop_conditie": "35"
```

- `vermogen_kw` is Prated volgens EU 811/2013: het vermogen bij de
  ontwerpbuitentemperatuur (-10 graden bij gemiddeld klimaat).
- `scop` is de labelwaarde bij 35 graden aanvoer, gemiddeld klimaat.

Waarom Prated en niet letterlijk A-7/W35, wat inhoudelijk de vraag is: dat
laatste staat in datasheets en lang niet elke fabrikant publiceert het. Prated
staat voor elke pomp in de ISDE-meldcodelijst van RVO, is in Europese
regelgeving gedefinieerd, en is het getal waarop de Nederlandse subsidie is
gebaseerd. Het meet hetzelfde wat we willen weten - haalt deze pomp het op een
koude dag - maar uit een bron die volledig en controleerbaar is.

Dat is ook hoe het is ingevuld. Alle dertig pompen hebben een `isde_meldcode`,
en `data/bronnen/isde-meldcodes.csv` - de meldcodelijst van RVO, met de hand
ververst - koppelt die code aan het thermisch vermogen volgens EU 811/2013.
`node scripts/isde-meldcodes.mjs --schrijf` (in `sites/warmtepompmaatje`)
neemt dat over, net zoals het de subsidiebedragen al deed. Verversen: download
het Excel-bestand bij RVO en zet de kolommen met de hand over in de csv; een
script dat het Excel-bestand omzet bestaat (nog) niet.

Let op bij de uitkomst: het vermogen wijkt vaak af van het typenummer. Een
Ecodan 6 kW staat bij RVO op 5 kW, een Itho Amber 95 op 6 in plaats van 9,5.
Dat is geen fout maar het verschil tussen hoe fabrikanten hun modellen noemen
en wat ze bij de ontwerpbuitentemperatuur leveren. De typeaanduiding houden we
aan zoals hij heet - daarmee bestel je bij een installateur.

Wat daar nog wel uit volgt: bij dertien pompen noemt de prijstoelichting een
andere maat dan de meldcode ("prijs voor: Ecodan 6 kW" naast een meldcode voor
5 kW). Bij een deel daarvan is dat alleen de typeaanduiding, maar bij een deel
beschrijven de prijs en de meldcode mogelijk verschillende varianten. Dat is
nog niet nagelopen.

`npm run condities` laat zien hoever we zijn.

## Rendement van een batterij: alleen met meetpunt

`rendement_pct` is wat er van een geladen kWh weer uitkomt, en `rendement_soort`
zegt waarover het gemeten is. Zonder soort komt het getal er niet in, want het
verschil tussen de meetpunten is groter dan het verschil tussen de merken:

- `"ac"`: stopcontact in, stopcontact uit. Dat is wat de bezoeker terugkrijgt,
  en het enige getal dat de rekenmodule overneemt. Enphase geeft 90%,
  HomeWizard 70 tot 85% (een bereik gaat in `rendement_pct` en
  `rendement_tot_pct`).
- `"zonzijde"`: laden uit de zonnepanelen. Zendure geeft 90%, gemeten als 95%
  laden maal 95% ontladen aan de paneelzijde.
- `"accu"`: alleen het accupakket, zonder omvormer. SolarEdge noemt 95,4% bij
  directe DC-koppeling; Enphase noemt naast zijn 90% ook 96% voor de accu alleen.

`rendement_bron` zegt wie het opgeeft. Een maximale omvormerefficiëntie (AlphaESS
noemt 96 tot 97,5%) is geen rendement van de batterij en hoort hier niet. Staat
er niets, dan zegt de site "geen opgave gevonden" en rekent de rekenmodule met
90%; dat is eerlijker dan een getal van een ander model overnemen.

## Capaciteitsvarianten van hetzelfde systeem: één regel

De Huawei LUNA2000 staat in 7, 10 en 15 kWh in de schappen. Die krijgen samen
één regel in de vergelijking, met in de omschrijving welke maten er zijn.

Waarom: de vergelijker moet een keuze makkelijker maken, niet completer. Drie
kaarten van dezelfde fabrikant naast elkaar duwen de andere merken van het
scherm zonder dat de bezoeker iets leert. Wie een specifieke maat zoekt vindt
die via de omschrijving en de winkellink.

Wat dit kost: iemand die op "LUNA2000 15 kWh" zoekt komt niet op een eigen
pagina uit. Dat is bewust ingeruild tegen een leesbare lijst.

Wel moeten de maten te zien zijn. Daarvoor is er `maten` (DATASCHEMA.md): de
kaart toont "maten: 4,6 · 9,2 · 13,8 kWh", de batterijpagina een tabel met per
maat de opbouw, de prijs als die uit een bron komt, de prijs per kWh en welk
deel van een dag hij dekt. Het capaciteitsfilter rekent met het hele bereik:
een batterij van 4,6 kWh die tot 13,8 kWh uitbreidt staat ook onder "groot",
met erbij in welke maat. Eerst keek het filter alleen naar de basismaat, en
stonden er onder "groot" 4 van de 61 modellen; nu 39.

Per maat zoeken we een prijs in deze volgorde: een winkel die die maat zelf
verkoopt (`maten[].aanbiedingen`, de prijscheck leest die mee), een bedrag uit
een bron (`maten[].prijs_eur`), of de basismaat plus een los verkochte
uitbreidingsaccu. Dat laatste heet op de site "samengesteld": het is een
optelsom van twee winkelprijzen die je echt kunt betalen, geen
vermenigvuldiging. Lukt geen van drieën, dan staat er een streepje. In de
vergelijker kies je de maat per regel; prijs en prijs per kWh volgen die keuze.

Let op de grens van deze regel: een opvolger is geen variant. De LUNA2000-S1
heeft een andere modulemaat, andere behuizing en andere garantie dan de S0 die
wij hebben - dat zijn twee systemen en dus twee regels.

## Bundels en sets: wel opnemen

Een set - de Jackery SolarVault 3 met één, twee of drie uitbreidingsbatterijen,
een warmtepomp met binnenunit erbij - krijgt een eigen regel. Dat is wat mensen
kopen, dus dat hoort vergeleken te worden.

**Voorwaarde, en die is niet vrijblijvend:** bij zo'n aanbieding moet het veld
`omvat` gevuld zijn met wat er precies in zit ("incl. 2x BP2500 uitbreiding").
Zolang dat veld gevuld is, behandelt `prijs.js` de aanbieding niet als hetzelfde
product als de richtprijs, en wordt er dus geen korting berekend die er niet is.
Zonder dat veld vergelijkt de site een set van drie batterijen met een losse en
lijkt de set spectaculair duur.

Een set zonder `omvat` is dus geen slordigheid maar een fout in de vergelijking.

## Paneelvarianten: hogere vermogens erbij

Van een serie die we al volgen nemen we ook de hogere vermogens op. De Jinko
Tiger Neo staat bij ons op 440 Wp terwijl er inmiddels 455, 470 en 490 Wp is;
wie een klein dak heeft wil juist het hoogste vermogen per paneel.

Grens: `scripts/nieuwe-modellen.json` meldt panelen van 400 tot 500 Wp. Daarboven
gaat het om panelen voor bedrijfsdaken, en die horen niet op een site voor
huishoudens. Loopt de markt door, dan gaat die grens mee omhoog - dat is één
regel in de configuratie.

Kijk wel naar het formaat. Onze lijst staat vol panelen van 1762 mm; de Jinko
470 Wp is 1903 mm en de Denim 490 Wp 1909 mm. Dat past niet vanzelf op een dak
dat op die kleinere maat is ingedeeld, dus dat hoort in de tekst te staan.

### Vermogensbehoud na 25 jaar: afleiden mag, raden niet

Winkels en datasheets geven meestal het eindpunt van de garantie ("87,4% na 30
jaar") en niet de tussenstand na 25 jaar. Dat veld, `vermogen_behoud_25j_pct`,
bepaalt wel de Zeker-score — en die rekent met `|| 0`, dus een leeg veld kost een
paneel stil twee punten en zet het onterecht onderaan.

Afleiden is hier toegestaan, want de garantiecurve is lineair na 1% verlies in
het eerste jaar. Met die aanname komt de afleiding uit het eindpunt bij 13 van de
14 panelen die er stonden exact op het opgeslagen cijfer uit; alleen de Maxeon
wijkt af, en die publiceert zijn 25-jaarcijfer zelf. Reken het dus terug:

    per jaar = ((100 − 1) − eindpercentage) ÷ (garantiejaren − 1)
    na 25 jaar = 100 − 1 − 24 × per jaar

Wat niet mag is het getal van een ander model uit dezelfde serie overnemen, of
een rond getal invullen omdat het veld leeg oogt. Klopt de afleiding niet met wat
de fabrikant zelf publiceert, dan geldt de fabrikant.

## Wat we niet opnemen

- Draagbare powerstations, kampeeraccu's en noodstroomkoffers. Die staan vol in
  de zoekresultaten omdat ze dezelfde woorden gebruiken, maar ze doen niet
  waarvoor iemand op deze site komt.
- Losse uitbreidingsmodules en toebehoren (uitbreidingsunit, energiebeheerunit,
  wandbeugel, kabel).
- Installatiediensten ("laten aansluiten door ...").
- Aanbieders zonder eigen merk die andermans cellen doorverkopen onder een
  naamloze titel ("Thuisbatterij 16Kwh LIFePO4"). Er valt niets over te
  schrijven dat de bezoeker verder helpt, en de aanbieder is er volgend jaar
  mogelijk niet meer.

Dat laatste gaat over aanbieders zonder merk, niet over kleine merken. PEGO
heeft een eigen productlijn en een eigen webshop en valt er dus niet onder - die
beoordeel je op zijn eigen merites.

Een kandidaat die hieronder valt hoort in `scripts/nieuwe-modellen.json` onder
`afgewezen`; dan komt hij niet terug.

## Als een winkel ons model anders noemt

Wij noteren "SolarCube AS-BBL09", bol schrijft "Solarcube 4.8 kWh". Het model
wordt dan elke dag als nieuw gemeld terwijl het er allang staat. Zet in dat
geval de winkelnaam in `zoeknamen` bij het model in `data/`:

```json
"zoeknamen": ["SolarCube 4.8 kWh"]
```

Niet het modelveld aanpassen: het artikelnummer daarin is echte informatie voor
wie bij een installateur bestelt.
