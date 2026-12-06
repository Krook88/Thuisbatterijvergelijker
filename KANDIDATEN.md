# Kandidaten, uitgezocht

Wat `scripts/nieuwe-modellen.mjs` heeft gemeld, met de specificaties erbij die
ik heb kunnen vinden. Bedoeld als voorwerk voor de wekelijkse ronde: de harde
getallen staan hier, de opnamebeslissing en de tekst doen we samen.

**Hoe betrouwbaar dit is.** Directe productpagina's zijn vanuit deze omgeving
niet bereikbaar (de egress-proxy staat de winkelhosts niet toe), dus dit komt
uit zoekresultaten. Waar een getal maar uit één bron kwam of waar bronnen
elkaar tegenspraken, staat dat erbij. Niets hiervan staat in `data/`, behalve
waar bij een kandidaat staat dat hij is opgenomen - dan is het hier afgesloten
en is de tekst op de site leidend.

Toetsingskader: zie `REDACTIE.md`.

---

## batterijmaatje

### Huawei LUNA2000-S1 — geen variant maar een nieuwe generatie

Dit is het belangrijkste dat het onderzoek opleverde, want het verandert hoe
het beleid hier uitpakt. Wij hebben de **LUNA2000-10-S0**. Wat er nu in de
schappen ligt is de **S1**, en dat is geen andere maat van hetzelfde systeem:

| | onze S0 | de nieuwe S1 |
| --- | --- | --- |
| capaciteit | 10 kWh | 7 / 14 / 21 kWh (modules van 5–7 kWh) |
| vermogen | 5 kW | 3,5 kW per module, 10,5 kW per stack |
| behuizing | — | IP66, binnen én buiten |
| garantie | — | 15 jaar fabrieksgarantie |
| maximaal | — | 12 modules, tot 82,8 kWh |

Prijs in Nederland: €2.700 tot €11.000 excl. installatie, afhankelijk van de
maat.

De keuze "capaciteitsvarianten krijgen samen één regel" gaat hier dus niet op
zoals bedoeld: S0 en S1 zijn twee systemen. Mijn voorstel is één regel voor de
S1 met de maten in de tekst, en de S0 laten staan of vervangen — dat is aan
jou. De losse bol-meldingen (`LUNA2000-7-E1`, `LUNA2000-7-S1`,
`LUNA2000-15-S0`) zijn modules en maten binnen die twee systemen.

### Jackery SolarVault 3 — basisapparaat plus bundels

| | |
| --- | --- |
| BP2500 (uitbreidingsbatterij) | 2,52 kWh |
| Pro Max (basisstation) | 2,5 kW bidirectioneel AC |
| uitbreidbaar | tot 5× BP2500 = 15,12 kWh |
| cycli | 6.000+, LiFePO4 |
| noodstroom | omschakeling < 20 ms |
| bediening | Bluetooth, wifi of ethernet; app met sturing op marktprijzen |
| garantie | **niet gevonden** |

Verkrijgbaar in Nederland bij Solar Power Supply, Off Grid Power Station en
teqclub. Volgens jouw bundelbeleid: het basisapparaat als regel, de sets
ernaast, elk met `omvat` gevuld ("incl. 2× BP2500").

### SolarEdge Energy Bank 9,7 kWh — let op de celchemie

| | |
| --- | --- |
| capaciteit | 9,7 kWh bruikbaar (10,3 kWh nominaal, 100% DoD) |
| vermogen | 5 kW continu, 7,5 kW piek gedurende 10 seconden |
| chemie | **Li-ion NMC**, geen LiFePO4 |
| garantie | 10 jaar tot 70% restcapaciteit, onbeperkt aantal cycli |

Die NMC-chemie is het vermelden waard: alle andere batterijen op de site zijn
LFP. Dat is geen diskwalificatie maar wel een verschil dat een bezoeker hoort
te zien.

Twee dingen om na te gaan: de prijzen die ik vond zijn in dollars en het
datasheet is voor Noord-Amerika, dus de Nederlandse beschikbaarheid moet
bevestigd worden. En wij hebben al de **Home Battery 48V (9,2 kWh)** — dat is
een ander product van dezelfde fabrikant, geen dubbeling.

### Zendure SolarFlow 2400 AC+ — en een vraag over onze eigen cijfers

| | AC+ (nieuw) | 2400 Pro (hebben we) |
| --- | --- | --- |
| capaciteit | 2,4 kWh bruikbaar | 2,88 kWh in onze gegevens |
| vermogen | 2.400 W | 2.400 W |
| zonnepanelen | via bestaande omvormer (AC) | 4 MPPT, tot 3.000 W direct |
| behuizing | IP65 | IP67 |
| cycli / garantie | 6.000 / 10 jaar | idem |
| uitbreidbaar | tot 16,8 kWh met AB3000L | |

Hier komt iets aan het licht dat losstaat van deze kandidaat. De bronnen
noemen voor beide modellen 2,88 kWh nominaal en 2,4 kWh bruikbaar bij 90% DoD.
Bij ons staat de Pro op 2,88. **Vraag: hanteren we overal de nominale of overal
de bruikbare capaciteit?** Als dat door elkaar loopt, vergelijkt de site
appels met peren op het veld dat er het meest toe doet. Dat wil ik nakijken
over de hele lijst, los van deze toevoeging.

**Nagekeken op 16 november 2026.** De norm staat inmiddels vast (bruikbaar,
`REDACTIE.md`) en elk model heeft een `capaciteit_soort`. Bij zes modellen
publiceert de fabrikant de bruikbare maat wel, en die zijn bijgewerkt: Fox ESS
EP11 (9,33 van 10,36), Sigenergy BAT 8.0 (7,8 van 8,06), Growatt APX 10.0P
(9 van 10, 90% DoD), SAJ B2 2× 5.0 (9 van 10), Sungrow SBR096 (9,6 was al
bruikbaar) en BYD HVM 11.0 (11,04 bruikbaar volgens BYD). Daarna ook afgesloten: GoodWe Lynx
Home U (de winkel verkoopt de BAU5400-01-00P: 4,8 van 5,4 bij 90% DoD),
AlphaESS T10 met BAT-8.2P (7,8 van 8,2 bij 95% DoD, uit de AlphaESS-datasheet
van de S8) en de Pylontech US5000 (4,56 van 4,8 per module, 95% DoD; alleen uit
winkel- en distributeursbladen, geen officieel Pylontech-datasheet gevonden).

### Zendure SolarFlow 4000 Mix AC+ — opgenomen, geen kandidaat meer

Aangedragen door een lezer via het contactformulier en op 16 augustus 2026
opgenomen (#53). Prijzen zijn op de winkelpagina's zelf nagekeken: €2.399 bij
Zendure, dat hem nog als pre-order verkoopt, en €2.359 bij TechPunt. Er staat
ook een vergelijkingspagina met de 3000 Mix AC+, want dat is de afweging waar
de melding over ging.

Uit dezelfde ronde kwam een correctie op onze eigen gegevens: bij de 3000 Mix
AC+ stond dat de uitbreiding tot 50+ kWh in Q4 2026 komt, maar die belofte
geldt alleen voor de 4000-serie. De 3000 heeft geen uitbreidingspoort. Dat is
meegegaan in dezelfde wijziging.

### Dyness 16,1 kWh

Waarschijnlijk de **PowerBrick Plus 16,07 kWh** (de 16,1 in de winkeltitel is
afgerond):

| | |
| --- | --- |
| capaciteit | 16,07 kWh nominaal, 15,27 kWh bruikbaar bij 95% DoD |
| vermogen | 10,24 kW continu, 300 A piek gedurende 2 minuten |
| cycli | ≥ 8.000 bij 95% DoD |
| garantie | 10 jaar |
| overig | LiFePO4, 51,2 V, ingebouwde blusvoorziening, zelfverwarming, IP65 |

Wij hebben de **Powerbox G2 (10,24 kWh)** van hetzelfde merk. Andere serie.

### PEGO Smart Energy — mijn eerdere inschatting klopte niet

Ik had dit als "naamloze aanbieder" weggezet. Dat is onjuist: PEGO is een
Belgisch/Nederlands merk met een eigen productlijn en een eigen webshop.

| | |
| --- | --- |
| opbouw | modules van 3 kWh, van 6 tot 15 kWh |
| koppeling | AC, werkt met bestaande zonnepanelen en omvormer |
| aansluiting | stopcontact, P1-dongle, geen installateur nodig |
| functies | off-grid / UPS, sturing op in- en verkoopprijzen |

Het valt dus niet onder "aanbieders zonder eigen merk" in `REDACTIE.md`. Wel
een merk waar minder over te vinden is dan over de gevestigde namen; garantie
en cycli heb ik niet gevonden.

### Marstek Venus A — eerst dit uitzoeken

Specificaties: 2,12 kWh (uitbreidbaar tot 12,72 kWh), 1,2 kW AC uit met 1,44 kW
piek, 2,4 kW PV in over 4 MPPT, 6.000+ cycli, 10 jaar garantie, IP65, EPS.

Maar: **Thuisbatterij.nl is gestopt met dit model** omdat er in Nederland
exemplaren uitvielen — het systeem moet permanent via DC met zonnepanelen
verbonden zijn. Als dat klopt is dat het belangrijkste wat je erover kunt
schrijven, en is de eerste vraag niet hoe we hem beschrijven maar of hij op de
site hoort. Ik heb ook een prijs van €3.499 gezien; die kan niet kloppen voor
2,12 kWh en heb ik daarom niet overgenomen.

### Hoymiles HiBattery 4020 AC — opgenomen 17 oktober 2026

Gemeld door de modellenzoeker op bol.com als "HB-4020-AC" (ook als set met
P1-meter). Opgenomen als `hoymiles-hibattery-4020-ac`.

| | |
| --- | --- |
| capaciteit | 4,02 kWh per module (nominaal; bruikbaar niet opgegeven), tot 4 modules (16,08 kWh) |
| vermogen | 800 W via het stopcontact, 2.500 W op een eigen groep, aparte noodstroomaansluiting |
| cycli | ≥ 8.000 bij 70% restcapaciteit |
| garantie | 10 jaar |
| overig | LiFePO4 (314 Ah), IP66, -20 tot 55 °C met zelfverwarming, 42 kg |
| prijs (17-10) | AboutWatt € 1.145, Elektramat € 1.148, Homees € 1.199; de Hoymiles-shop (DE) "vanaf € 1.390,29" |

Bronnen: hoymiles.com/nl (productpagina), de winkelpagina's hierboven
(werkstroom *Wat staat er op een winkelpagina*, run 105). Tegenstrijdig:
Elektramat zet IP65 in de URL en IP66 in de tekst; AboutWatt schrijft in de
specificatietabel 42 kWh / 168 kWh, elders 4,02 / 16,08. Niet vastgesteld:
bruikbare capaciteit, Home Assistant (een gids noemt open MQTT, niet
bevestigd), Homey. De kleinere HiBattery 1920 AC staat hieronder.

### Hoymiles HiBattery 1920 AC (HB-1920-AC-SV) — opgenomen 1 november 2026 (prijs via StromZone)

Gemeld door de modellenzoeker op bol.com ("Hoymiles plug & play thuisbatterij
1,92kWh >6000 cycli 800VA IP66"). Het kleine broertje van de 4020 AC die we al
hebben, met dezelfde opzet: stekker in het stopcontact, 800 VA.

| | |
| --- | --- |
| capaciteit | 1,92 kWh (nominaal; bruikbaar niet gevonden), uitbreidbaar met de MS-A2 (alleen een Duitse dealsite) |
| vermogen | 800 VA nominaal, 1.200 VA piek gedurende 10 s, 1-fase 230 V, 3,48 A |
| cycli | > 6.000 (bol-titel en één Duitse winkel) |
| garantie | 10 jaar (één winkel) |
| overig | LiFePO4, IP66, ingebouwde blusvoorziening en drukventielen, wifi 2,4 GHz en Bluetooth, 460 × 240 × 203 mm, 24 kg |
| prijs | geen Nederlandse winkel gevonden buiten bol.com. Buitenland: Voelkner (DE) € 591, Tienda-Solar (ES) € 749, Hoymiles-shop € 846 (uitverkocht) |

Bronnen: [hoymiles.com](https://www.hoymiles.com/products/hibattery-1920-ac.html),
datasheet via [solarcamp24.de](https://solarcamp24.de/mediafiles/Sonstiges/Hoymiles_HiBattery_1920_AC_Datenblatt_-_Deutsch.pdf),
winkels [123elec](https://www.123elec.com/hoymiles-hibattery-ac-1-92kwh-plug-and-play-hb-1920-ac-sv.html),
[voelkner](https://www.voelkner.de/products/13625827/Hoymiles-HiBattery-HB-1920-AC-SV-AC-Speicher-1920Wh-LiFePO4.html),
[offgridtec](https://www.offgridtec.com/en/hoymiles-hibattery-hb-1920-ac-sv-ac-storage-1920wh-lifepo4.html).
Allemaal uit zoekresultaten. De pagina's zelf waren vanuit deze omgeving niet
bereikbaar.

Tegenstrijdig: sun.store noemt 0,8 kWh. Dat is waarschijnlijk het vermogen
(800 VA) dat in het verkeerde veld staat.

Niet vastgesteld: bruikbare capaciteit, of hij net als de 4020 AC met een
P1-meter op nul kan regelen, Home Assistant/Homey, en of hij via bol.com echt
door een Nederlandse verkoper wordt geleverd.

Opnemen? Hij past in de lijst stekkerbatterijen en wordt een van de kleinste en
goedkoopste. Bij € 591 kost hij ongeveer € 308 per kWh. De Marstek Venus A kost
bij Stralend Groen € 445, ongeveer € 210 per kWh. Voor opname is minstens één Nederlandse prijsbron nodig: de bol-pagina
of een NL-winkel.

Nagekeken 1 november: de bol-pagina (`/p/-/9300000339497295/`, EAN
6975514333729) geeft sinds 12 oktober geen bedrag via de bol-API, dus bol
verkoopt hem nu waarschijnlijk niet. Er is ook geen Nederlandse winkel
gevonden. Duitse prijzen lopen van € 527 tot € 750 (Geizhals, 18 aanbiedingen;
Reichelt € 549). Vaak is dat met 0% Duitse btw, en dat telt hier niet. StromZone
levert in de EU, ook naar Nederland, voor € 478, maar dat is een buitenlandse
webwinkel. Wacht op een NL-bron; de modellenzoeker meldt hem zolang.

### Jackery SolarVault 3 Pro, Marstek Venus E Max, SigenMate 2700 Ultra — opgenomen 6 december 2026

Aangedragen via Batterij Buddy (de winkel verkoopt ze, wij hadden ze niet).
Specificaties van de fabrikantpagina's, gelezen met de werkstroom *Wat staat
er op een winkelpagina* op 6 december 2026.

- **Jackery SolarVault 3 Pro**: eigen regel, net als Pro Max en Pro Max AC.
  2,52 kWh, uitbreidbaar met BP2500 tot 15,12 kWh, 4 MPPT samen 4.000 W,
  "tot 800 W/1.200 W" naar het net (met voetnoot), 1.200 W noodstroom, IP65,
  10 jaar. Geen aantal cycli gevonden. Prijzen: Batterij Buddy € 799, Jackery NL € 729 (meta-tag; de pagina zelf
  noemt € 1.149 adviesprijs). Op die pagina leest de gewone route € 159 of € 609
  (accessoires en BP2500), dus `prijs_route: "meta-tag"` is nodig.
- **Marstek Venus E Max**: eigen regel, geen maat van de Venus E 3.0 (andere
  kast, 314 Ah-cellen, 3,6 kW). 10,05 kWh bruto bij Batterij Buddy, Marstek
  noemt "10 kWh" en 90% ontladingsdiepte; ik reken 9,04 kWh bruikbaar.
  Tegenstrijdig bij Marstek zelf: de landingspagina zegt 3,6 kW op een aparte
  groep, de winkelpagina "tot 3 kW". Levering begin januari 2027. Marstek.nl: "vanaf € 2.474". Homey en Home
  Assistant: de bestaande koppelingen noemen de Max niet, dus `null`.
- **Sigenergy SigenMate 2700 Ultra**: 2,688 kWh, 800 W nominaal naar het net,
  1.400 W noodstroom (0 ms), 4 MPPT 4.000 W, 6.000 cycli, IP66, 10 jaar.
  Tegenstrijdig: Sigenergy noemt uitbreiden tot 18,8 kWh per unit, Batterij
  Buddy "tot 2 stuks" BAT 2700 (8,04 kWh). Ik volg de fabrikant. Homey: de
  Sigenergy-app noemt de SigenStor, niet de SigenMate; Home Assistant niet
  gevonden. Beide `null`.

Uitbreidingsaccu's (BP2500, AB3000L, BAT 2700, BP5000, BP7000) zijn geen eigen
regel: veld `uitbreidingen` bij de batterij, zie DATASCHEMA.md.

Foto's opgehaald op 6 december 2026 (takken `claude/productfotos-46` en `-47`,
alleen de drie nieuwe bestanden overgenomen). Bij de Venus E Max een
reclamebalkje ("Officieel Geautoriseerde Marstek Distributeur") met de
achtergrondkleur weggewerkt; het sfeerbeeld van marstek.nl staat in
`scripts/afgewezen-fotos.json`.

Nog te doen: andere winkels
voor de SigenMate (Multi Solar, Stralend Groen). De Sigenergy-winkel
toont op de productpagina een set van € 2.447; de fabriekscontrole houdt die
buiten de marge, maar meldt hem elke dag als te controleren.

### Nog niet uitgezocht

`Growatt SPH5000 + 15,3 kWh` — een set van omvormer en batterij. De winkeltitel
schrijft kWh als "Kw", dus ook de capaciteit is onzeker.

---

## zonnestroommaatje

Wij hebben de Jinko Tiger Neo op 440 Wp. De gemelde varianten:

| Wp | type | opmerking |
| --- | --- | --- |
| 435 | JKM435N-54HL4R-B | 21,77% rendement, 1762×1134×30 mm, full black |
| 450 | JKM450N-54HL4R-B | zelfde serie en formaat |
| 455 | JKM455N-48HL4M-DB | glas-glas, ander celformaat |
| 470 | JKM470N-60HL4-V | **1903 mm lang en silver frame** — een groter paneel, geen full black |

Jinko geeft 30 jaar vermogensgarantie op deze serie. De 470 wijkt op twee
punten af van wat de site vergelijkt (formaat en uitvoering); dat is dus geen
vanzelfsprekende opvolger van onze 440.

DMEGC — wij hebben de DM450M10RT (450 Wp):

| Wp | type | uitvoering |
| --- | --- | --- |
| 440 | DM440M10RT-54HBB | mono full black, TOPCon N-type, 220 Wp/m² |
| 460 | DM460G12RT-B48HBT | glas-glas bifaciaal, transparant met zwart frame |
| 470 | DM470G12RT-G48HBB | glas-glas monofaciaal, full black |

DMEGC geeft 12 jaar productgarantie en 25 jaar vermogensgarantie.

Losse panelen:

- **JA Solar JAM54D40-465/LB** — 465 Wp, 23,27% rendement, glas-glas bifaciaal
  TOPCon met zwart frame, 1762×1134×30 mm. Garantie verschilt per uitvoering
  (12 jaar product + 30 jaar vermogen, of 15 jaar vermogen bij 0,4% degradatie
  per jaar) — bij opname moet je weten welke uitvoering de winkel levert.
- **Denim U-N3-490-BBG-120H** — 490 Wp, 22,63% rendement, N-TOPCon glas-glas
  bifaciaal (80% bifacialiteit), 1,6 mm gehard glas aan beide zijden,
  **1909×1134×30 mm** — ook dit is een groter paneel dan de rest van de lijst.
  Garantie niet gevonden.

Dat formaatverschil is bij panelen geen detail: 1909 mm past niet
vanzelfsprekend op een dak dat op 1762 mm is ingedeeld. De vraag is dus niet
alleen "is dit paneel beter" maar "vergelijken we hier nog hetzelfde soort
product".

---

## warmtepompmaatje

### Toshiba — opgelost, geen kandidaat

De melding `TOSHIBA bi-bloc R290` van Intercool is de **Estia Bi-Bloc R290**
die al op de site staat. Intercool laat "Estia" uit de naam weg. Opgelost met
een `zoeknamen`-regel; hij wordt niet meer gemeld.

### Stiebel Eltron WPL-serie

| model | vermogen | rendement | geluid |
| --- | --- | --- | --- |
| WPL-A 05 HK 230 Premium | ca. 5 kW (4,97) | SCOP 4,70 bij 35 °C | niet gevonden |
| WPL-A 07 HK 230 Premium | — | SCOP 4,88 bij 35 °C | niet gevonden |
| WPL 07 ACS classic | 2,08 kW bij A2/W35 · 3,20 kW bij A-7/W35 | energielabel A+ | niet gevonden |
| WPL 13 ACS classic | ca. 8–10 kW bij 7/35 °C | COP ca. 4,5 | ca. 53 dB(A) |

Twee dingen vallen op. De **WPL 07 ACS classic levert 2,08 kW bij A2/W35** —
fors minder dan het typenummer suggereert, en het energielabel is A+ waar de
rest van onze lijst A+++ is. Dat is een model dat je bewust wel of niet opneemt,
niet een die er vanzelf bij hoort.

En: wij hebben al `stiebel-wpl-a07` en `stiebel-wpl-a13`. De gemelde WPL-A 10
en 13 zijn de **400 V-uitvoeringen** (driefase) van dezelfde serie; de onze is
de 230 V. Of dat een eigen regel verdient hangt af van of we driefase-varianten
apart tonen — dezelfde vraag als bij Huawei, maar hier voor de aansluiting in
plaats van de capaciteit.

---

## Wat hier niet in staat en wel nodig is

Voor elk model dat je opneemt ontbreken nog: de actuele Nederlandse prijs bij
een winkel die we kunnen volgen, en de velden die deze site onderscheidend
maken — koppeling met zonnepanelen, Homey, Home Assistant, geschiktheid voor
een dynamisch contract. Die staan zelden in een datasheet en komen uit
productpagina's, en die kan ik van hieruit niet lezen.

---

## Dysun Energy FlexVolt One LV en HV, opgenomen 15 oktober 2026

Aangedragen door Dysun per mail, met datasheets en brochure. Twee regels:
LV (1-fase, 2 modules als richtmaat) en HV (3-fase, 3 modules). Prijzen zijn
de adviesprijs van Dysun excl. btw en installatie; geen andere winkel gevonden.

Dysun heeft op 16 oktober 2026 gecorrigeerde datasheets en brochure gestuurd
(de eerdere vervallen) en de vragen beantwoord:

- De omvormervermogens zijn instellingen van dezelfde FlexAmp One, zelfde prijs
  (LV 3,68/5/6 kW, HV 8/10/12 kW).
- Bruikbaar is 95% van nominaal: LV 4,86 kWh per module (de 4,75 was fout),
  HV 3,6 kWh per module.
- HV: 37 A is 1C (maximaal), 18,5 A is 0,5C (aanbevolen); bij 3 modules
  ongeveer 11,4 en 5,7 kW.
- HV is LFP.

Nog open, klein: HV systeemenergie 22,7 (6 x 3,8 = 22,8) en in de LV-brochure
"uitbreidbaar tot 81,6 kWh". CB-certificaten niet zelf nagekeken.

### Hoymiles HiBattery 4020 X — opgenomen op 16 november 2026

Geen capaciteitsvariant van de 4020 AC maar de versie met eigen
zonnepaneelingangen (4 MPPT, tot 4.000 W), dus een eigen regel, zoals bij de
Jackery SolarVault 3 Pro Max en Pro Max AC. Capaciteit en uitbreiding gelijk
aan de AC (4,02 kWh, tot 16,08 kWh met HB-4020-S). Uit zoekresultaten, de
pagina's zelf niet gelezen: Solarchamp €1.197,90, iotdomotica €1.197, id.nl
"zo'n 1.200 euro", Alma Solar €1.355. IP66 en noodstroom (2.500 W, omschakeling < 20 ms) later
gevonden op het beeldmateriaal van de Hoymiles-productpagina en ingevuld. Cycli: 8.000 (winkel) tegenover 6.000+ (andere
bron). Een droge prijsupdate (16 november) las €1.149 via de bol-API; de Solarchamp-link gaf een 404 en is weggelaten. De bol-aanbieding staat op `datum: null` tot de echte prijsupdate hem bevestigt.
