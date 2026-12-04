# Animaties voor batterijmaatje.nl: storyboards

Opgesteld op 3 december 2026, op basis van de pagina's zoals ze nu in de repo
staan. Voor de developer: elke animatie hieronder is direct te bouwen. De
getallen die kunnen veranderen staan onderaan als lijst met een sleutelnaam,
zodat ze centraal in te stellen zijn.

**Over de bronnen.** De officiële pagina's (rijksoverheid.nl, milieucentraal.nl,
cbs.nl, netbeheernederland.nl) waren vanuit de werkomgeving niet direct te
openen. De wettelijke feiten en de stroomprijs zijn nagekeken via zoekresultaten
die de tekst van die pagina's tonen; de overige getallen komen uit de site zelf,
die ze met bron vermeldt. Waar een getal nog een keer met eigen ogen nagelopen
moet worden, staat **nalopen** erbij.

---

## 0. Wat er al staat (niet dubbel bouwen)

`assets/batterijclip.js` staat al op `uitleg.html`: een clip van 67 seconden in
zeven scènes. Die behandelt al:

- zon overdag, verbruik 's avonds (scène 1);
- einde salderen in één scène van 9 seconden (scène 2);
- de batterij schuift zonnestroom naar de avond (scène 3);
- zomer tegenover winter (scène 4).

Kandidaat 2 (zonnige dag) en kandidaat 6 (zomer/winter) zijn daarmee al gedekt.
Ik bouw ze niet opnieuw; het winterpunt komt terug als eerlijk nadeel in de
animaties over grootte en salderen. De nieuwe animaties gebruiken hetzelfde
patroon als de batterijclip (scènes, hoofdstukknoppen, stilstaand eindbeeld bij
"minder beweging"), zodat ze er als familie uitzien.

---

## 1. Waar lezers afhaken, per pagina

| Pagina | Waar het waarschijnlijk misgaat |
|---|---|
| Homepage (`index.html`) | Filter "Hoe hij aansluit" noemt stekker, AC-gekoppeld en hybride zonder beeld. Banner "salderen stopt" zegt niet wát er verandert. FAQ "hoe groot" gebruikt "het kleinste van (a) en (b)": abstract. FAQ noodstroom: "plug-in valt juist uit" is tegen-intuïtief. |
| Keuzehulp (`advies.html`) | Het advies over de maat ("niet groter dan het kleinste van zomeroverschot en avondverbruik") is een rekenregel met twee onzichtbare hoeveelheden. Vermogen (kW) en opslag (kWh) lopen door elkaar. |
| Terugverdientijd (`rekenmodule.html`) | Bereik "4 tot 16 jaar" met middenscenario 6,3 voelt als slordigheid. Verband tussen salderen, terugleververgoeding en de besparing is een tabel. De uitkomst naast de levensduur leggen gebeurt alleen in tekst. |
| Uitleg (`uitleg.html`) | Goed gevuld, met clip en prijsgrafiek. De prijsgrafiek is statisch: je ziet de prijzen, niet wat de batterij op elk uur dóét. Day-ahead tegenover onbalans is lastig maar niche. |
| Regels & subsidies (`regelgeving.html`) | Punt 1 (salderen) is de belangrijkste en de meest abstracte: "wegstrepen", "kale leveringstarief", "minimaal 50%" en "netto een cent" in één alinea. Nettarieven 2029 zijn een ontwerp; nog geen animatie waard. |
| Batterij met stekker | "800 W op een gewone groep", P1-meter en "noodstroom is iets anders dan je denkt" zijn drie begrippen achter elkaar. |
| Batterij met installateur | Hybride tegenover AC-gekoppeld: waar zit de batterij in het systeem? Alleen in tekst. |
| Wat kost er een? | "Prijs per kWh volgt de soort, niet de maat": goed punt, maar het wordt pas duidelijk als je de soorten kent. |
| Nu kopen of wachten? | "Na 2027 nuttiger, niet goedkoper" draait het verkoopverhaal om; dat vraagt het beeld van vóór/na 2027. |
| Zonder zonnepanelen | Waarom vast contract = verlies (−€ 26) en dynamisch = winst: zonder prijscurve niet te zien. |
| Met dynamisch contract | Uurprijzen en "goedkoop laden, duur ontladen" zijn beweging in de tijd. Nu een tabel met modellen. |
| Veelgestelde vragen (`/#veelgestelde-vragen`) | Zelfde knelpunten als homepage: grootte, noodstroom, rendabel vóór/na 2027. |

## 2. Gekozen animaties

Rangschikking op waarde voor de lezer × geschat bezoek. Er zijn geen gemeten
bezoekcijfers in de repo (`docs/zoekwoorden.md` zegt dat ook); de schatting volgt
het aantal interne links (keuzehulp 6×, regelgeving 5×, rekenmodule 4× vanaf
de homepage) en de kopgroep-zoektermen.

| # | Animatie | Pagina | Waarom tekst alleen niet genoeg is |
|---|---|---|---|
| 1 | Salderen nu en vanaf 2027 | `regelgeving.html` (ook `nu-kopen-of-wachten.html`) | "Wegstrepen" is een boekhoudbegrip; pas als je blokjes ziet verdwijnen en daarna een prijskaartje krijgen, snap je waarom eigen gebruik meer waard wordt. |
| 2 | Welke grootte past | `advies.html` (ook homepage-FAQ) | De regel "het kleinste van twee" gaat over twee hoeveelheden die je niet ziet; twee bakjes naast een batterij maken dat in één blik duidelijk. |
| 3 | Terugverdientijd in balkjes | `rekenmodule.html` | Drie jaarrekeningen en een bereik van 4 tot 16 jaar zijn een vergelijking die je moet zien, met de levensduur ernaast. |
| 4 | Drie manieren van aansluiten | `thuisbatterij-met-installateur.html` (ook stekkerpagina, homepagefilter) | Waar de batterij in het systeem zit, is een kwestie van stromen en plaatsen; dat lees je niet uit "AC-gekoppeld". |
| 5 | Dynamisch contract: goedkoop laden, duur gebruiken | `thuisbatterij-dynamisch-contract.html` (ook `uitleg.html`, zonder-panelenpagina) | De prijs verandert over de dag; je moet de batterij zien laden en ontladen op de juiste uren om het verdienmodel te snappen. |
| 6 | Noodstroom bij een storing | `uitleg.html` (ook stekkerpagina) | Dat een volle batterij bij een storing uitvalt, gelooft niemand zonder het te zien gebeuren. |

Geschrapt of samengevoegd:

- **Zonnige dag** en **zomer/winter**: al in de bestaande batterijclip.
- **Zonder zonnepanelen**: zit als slotscène in animatie 5 en wordt ook op die pagina geplaatst.

---

## Vaste afspraken voor alle animaties

- **Kleuren**: geel = zon/opwek, groen = teruglevering/eigen stroom/besparing, rood = stroom van het net/kosten, blauw = vast contract, paars = dynamisch contract.
- **Batterij** is een neutraal grijs omlijnd vat. De inhoud krijgt de kleur van waar de stroom vandaan komt: geel uit de zon, rood uit het net. Als hij ontlaadt naar het huis, worden de blokjes groen (eigen stroom).
- **Blokje** = 1 kWh, tenzij anders vermeld.
- **Tekst in beeld**: max 2 korte zinnen, je-vorm, B1. Geen lang streepje, geen "wij" (zie `SCHRIJFWIJZE.md`).
- **Minder beweging** (`prefers-reduced-motion`): niet automatisch afspelen, elke stap toont zijn eindbeeld, bladeren met knoppen. Net als de batterijclip.
- **Getallen** komen uit de centrale lijst onderaan (sleutelnamen tussen backticks), zodat ze met de rekenmodule meelopen.
- Geen merken, winkels of links naar winkels in beeld. Een knop naar de eigen rekenmodule of keuzehulp mag.

---

## Animatie: Salderen nu en vanaf 2027
- id: salderen-2027
- pagina: `regelgeving.html` — plek: onder "1. Salderingsregeling stopt definitief per 1 januari 2027", direct na het blok "Wat verandert er concreet?". Tweede plek: `nu-kopen-of-wachten.html` onder "Wat er echt verandert op 1 januari 2027".
- leervraag: Je snapt dat je vanaf 2027 je zonnestroom voor een paar cent verkoopt en voor zo'n 30 cent terugkoopt, en dat zelf gebruiken daarom meer waard wordt.
- duur: 54 seconden
- sites: ook zonnestroommaatje

### Stappen
| # | duur (s) | beeld (wat beweegt) | tekst in beeld (max 2 korte zinnen) |
|---|---|---|---|
| 1 | 6 | Huis met panelen, zon boven. Gele blokjes vallen uit de panelen. Een paar gaan het huis in (worden groen), de rest schuift via de meter naar een mast (het net). | Overdag maken je panelen vaak meer stroom dan je gebruikt. Wat over is, gaat het net op. |
| 2 | 6 | Zon zakt, lucht donker. Rode blokjes komen van de mast het huis in. | 's Avonds is de zon weg. Dan haal je stroom van het net. |
| 3 | 7 | Label "Tot en met 2026". Bij de meter staan twee stapels: groen (teruggeleverd) en rood (gehaald). Per paar trekt een streep ze weg. Teller "te betalen" blijft op 0 kWh. | Tot en met 2026 streep je die twee tegen elkaar weg. Dat heet salderen. |
| 4 | 6 | Eén blokje gaat overdag naar de mast en komt 's avonds hetzelfde terug, met een handdruk-icoon. Geen prijskaartje. | Het is alsof je stroom uitleent aan het net. 's Avonds haal je diezelfde hoeveelheid weer terug. |
| 5 | 8 | Kalenderblad slaat om naar "1 januari 2027". De wegstreeplijnen vallen weg. Elk groen blokje dat vertrekt krijgt een muntje "€ 0,01", elk rood blokje dat binnenkomt een kaartje "€ 0,30". | Vanaf 1 januari 2027 stopt het salderen. Je verkoopt je stroom voor een paar cent en koopt hem terug voor zo'n 30 cent. |
| 6 | 7 | Prijsbalk "stroomprijs" splitst in "kale prijs" en "belasting". De helft van de kale prijs licht groen op, daarna gaat er een stuk "terugleverkosten" af tot er een smal reepje over is. | Tot 2030 krijg je minstens de helft van de kale prijs, de prijs zonder belasting. Na terugleverkosten blijft er vaak een cent over. |
| 7 | 7 | Batterij verschijnt tussen huis en meter. Overdag vult hij met gele blokjes; 's avonds lopen die groen het huis in. Er komen minder rode blokjes van de mast. | Een thuisbatterij bewaart je stroom van overdag voor de avond. Zo hoef je minder terug te kopen. |
| 8 | 7 | Seizoen wisselt naar winter: weinig gele blokjes, batterij half vol. Prijskaartje aan de batterij. Knop "Reken het uit" naar de rekenmodule. | Een batterij kost wel geld en raakt in de winter vaak niet vol. Reken eerst uit of hij voor jou loont. |

### Cijfers en bronnen
- Einde salderen per 1 januari 2027, in één keer — bron: Rijksoverheid, salderingsregeling, https://www.rijksoverheid.nl/onderwerpen/energie-thuis/salderingsregeling (nagekeken via zoekresultaat, 3 dec 2026); Eerste Kamer, wet 36.611, https://www.eerstekamer.nl/wetsvoorstel/36611
- Terugleververgoeding tot 2030 minimaal 50% van het kale leveringstarief — bron: Rijksoverheid, zelfde pagina (nagekeken via zoekresultaat). Let op: ANBO-PCOB schrijft dat de precieze hoogte nog niet wettelijk is vastgelegd; **nalopen** op de Rijksoverheidspagina vóór publicatie.
- € 0,30 per kWh (`stroomprijs`) — rekenvoorbeeld, aanname: standaardwaarde van de rekenmodule. **Variabel.** Recente gemiddelden liggen lager: € 0,25 (CBS via ANWB, juni 2026, https://www.anwb.nl/energie/wat-kost-1-kwh) en € 0,27 voor een nieuw variabel contract (Consumentenbond, juli 2026, https://www.consumentenbond.nl/energie-vergelijken/kwh-prijs). Zie de opmerking onderaan.
- € 0,01 per kWh netto terug bij vast/variabel (`teruglever_netto_vast`) — rekenvoorbeeld, aanname: mediaan van wat leveranciers voor 2027 aankondigen, vergoeding min terugleverkosten (rekenmodule, `regelgeving.html`). **Variabel.**
- In december maken panelen ongeveer 2% van hun jaaropbrengst, in juni rond 13% — bron: ANWB, https://www.anwb.nl/energie/zonnepanelen/wat-is-de-opbrengst-van-zonnepanelen; Weeronline. Niet als getal in beeld, alleen als beeld (weinig blokjes).

### Tekstversie (voor wie niet kijkt / schermlezer)
Overdag maken je zonnepanelen vaak meer stroom dan je gebruikt, en dat deel gaat het net op. 's Avonds haal je stroom van het net. Tot en met 2026 mag je die twee tegen elkaar wegstrepen; dat heet salderen, en het werkt alsof je stroom uitleent en later weer terughaalt. Vanaf 1 januari 2027 stopt dat. Je krijgt dan een terugleververgoeding van minstens de helft van de kale stroomprijs (tot 2030), en na terugleverkosten blijft daar vaak een cent per kWh van over, terwijl je voor stroom van het net zo'n 30 cent betaalt. Een thuisbatterij bewaart je stroom voor de avond, maar kost geld en raakt in de winter vaak niet vol, dus reken eerst uit of hij voor jou loont.

---

## Animatie: Welke grootte past bij jou
- id: batterij-grootte
- pagina: `advies.html` — plek: onder "Hoe komt dit advies tot stand?", vóór de uitleg "Met zonnepanelen kijk ik naar...". Tweede plek: homepage, in de FAQ "Hoe groot moet een thuisbatterij zijn?" (alleen als knop "Bekijk de uitleg" die de animatie opent, zodat de homepage licht blijft).
- leervraag: Je snapt dat een batterij niet groter hoeft dan het kleinste van twee dingen: je zonne-overschot en je verbruik in de avond en nacht.
- duur: 52 seconden
- sites: alleen batterijmaatje

### Stappen
| # | duur (s) | beeld (wat beweegt) | tekst in beeld (max 2 korte zinnen) |
|---|---|---|---|
| 1 | 6 | Twee lege bakjes verschijnen. Links een geel bakje "zon over", rechts een rood bakje "avond en nacht". Ertussen een lege batterij. | Twee dingen bepalen de maat. Hoeveel zon je overhoudt, en hoeveel je 's avonds en 's nachts gebruikt. |
| 2 | 6 | Een waterkoker staat een uur aan; een teller loopt op tot 2 kWh. | Stroom meet je in kWh (kilowattuur). Een waterkoker die een uur aanstaat, gebruikt zo'n 2 kWh. |
| 3 | 7 | Het rode bakje vult zich tot een streep "5,6 kWh". Een klein label: "bij 2.900 kWh per jaar". | Een gemiddeld huishouden gebruikt buiten de zonuren zo'n 5,6 kWh per dag. Meer haalt een batterij er op een gewone dag niet uit. |
| 4 | 7 | Zomerzon. Het gele bakje stroomt over. De batterij (6 kWh) vult geel tot de rand; de rest loopt groen naar het net. | In de zomer hou je vaak veel meer zon over. De batterij is dan vol en de rest gaat het net op. |
| 5 | 6 | Wintersfeer. Het gele bakje vult maar een klein stukje; de batterij blijft grotendeels leeg. | In de winter is er veel minder over. Dan raakt ook een kleine batterij vaak niet vol. |
| 6 | 8 | Naast de batterij van 6 kWh schuift een batterij van 10 kWh. Bij beide vult het rode avondbakje tot 5,6. In de grote batterij blijft een gearceerd deel van ongeveer 4 kWh over, met een prijskaartje erop. | Een batterij van 10 kWh houdt dan elke dag zo'n 4 kWh over. Die opslag betaal je wel, maar hij levert niets op. |
| 7 | 6 | Pijl wijst naar het laagste van de twee bakjes. Daaronder verschijnt "vaak 5 tot 8 kWh". | Kies dus niet groter dan het kleinste bakje. Voor veel huizen met 10 panelen is dat 5 tot 8 kWh. |
| 8 | 6 | Warmtepomp en laadpaal schuiven het huis in; het rode bakje groeit. Knop "Naar de keuzehulp". | Met een warmtepomp gebruik je meer, en past een grotere batterij. Vul je eigen verbruik in de keuzehulp in. |

### Cijfers en bronnen
- 2 kWh voor een waterkoker die een uur aanstaat — rekenvoorbeeld, aanname: waterkoker van ongeveer 2.000 watt (2 kW × 1 uur).
- 2.900 kWh per jaar (`jaarverbruik`) — rekenvoorbeeld, aanname: standaard van de site. **Variabel.** Milieu Centraal noemt per huishoudgrootte 1.640 (1 persoon) tot 3.600 kWh (4 personen), via https://www.keuze.nl/energie/gemiddeld-stroomverbruik; **nalopen** op milieucentraal.nl.
- 5,6 kWh per dag buiten de zonuren — rekenvoorbeeld, aanname: 70% van het jaarverbruik valt in avond, nacht en vroege ochtend (`aandeel_buiten_zon`, rekenmodule): 2.900 × 0,7 / 365 = 5,6.
- Batterij van 6 kWh — rekenvoorbeeld, aanname: ongeveer 90% van de opgegeven capaciteit is bruikbaar (`bruikbaar_deel`), dus 5,6 / 0,9 = 6,2 kWh (uitleg.html). Milieu Centraal gaat ook uit van een gemiddelde batterij van ongeveer 6 kWh (via zoekresultaat; **nalopen**).
- "Zo'n 4 kWh over" bij 10 kWh — rekenvoorbeeld, aanname: 10 − 5,6 = 4,4 kWh, ofwel 44%, zoals op `thuisbatterij-zonder-zonnepanelen.html`.
- 5 tot 8 kWh bij 10 panelen — rekenvoorbeeld uit de homepage-FAQ, aanname: 350 kWh per paneel per jaar (`opwek_per_paneel`), 30% direct eigen verbruik. Vereniging Eigen Huis noemt 5 tot 10 kWh voor de meeste huishoudens (via zoekresultaat; **nalopen** op eigenhuis.nl).
- Winter: december ongeveer 2% van de jaaropbrengst — bron: ANWB, https://www.anwb.nl/energie/zonnepanelen/wat-is-de-opbrengst-van-zonnepanelen. Alleen als beeld.
- Warmtepomp: 6.000 tot 9.000 kWh per jaar in totaal — rekenvoorbeeld uit de rekenmodule; extra 1.400 (hybride) tot 3.000 kWh (all-electric) volgens de keuzehulp. Niet als getal in beeld.

### Tekstversie (voor wie niet kijkt / schermlezer)
De maat van een thuisbatterij hangt af van twee dingen, namelijk hoeveel zonnestroom je overhoudt en hoeveel stroom je 's avonds en 's nachts gebruikt. Stroom meet je in kWh; een waterkoker die een uur aanstaat gebruikt er ongeveer 2. Een huishouden dat 2.900 kWh per jaar gebruikt, verbruikt buiten de zonuren zo'n 5,6 kWh per dag, en meer haalt een batterij er op een gewone dag niet uit. In de zomer hou je vaak veel meer zon over, in de winter veel minder. Een batterij van 10 kWh houdt bij dit verbruik elke dag zo'n 4 kWh over die je wel betaalt; kies daarom niet groter dan het kleinste van de twee, voor veel huizen 5 tot 8 kWh. Met een warmtepomp of elektrische auto gebruik je meer, en dan past een grotere batterij.

---

## Animatie: Terugverdientijd in balkjes
- id: terugverdientijd-balkjes
- pagina: `rekenmodule.html` — plek: onder "Rekenvoorbeeld: gezin met zonnepanelen en een plug-in batterij", boven de tabel met de rekensom.
- leervraag: Je snapt wat een batterij per jaar bespaart vanaf 2027, waarom de terugverdientijd een bereik is, en dat je die naast de verwachte levensduur legt, niet naast de garantie.
- duur: 50 seconden
- sites: alleen batterijmaatje

### Stappen
| # | duur (s) | beeld (wat beweegt) | tekst in beeld (max 2 korte zinnen) |
|---|---|---|---|
| 1 | 6 | Huis met 10 panelen. Twee kaartjes schuiven in: "verbruik 2.900 kWh per jaar" en "panelen 3.500 kWh per jaar". Paars label "dynamisch contract". | Neem als rekenvoorbeeld een gezin met 10 zonnepanelen. Het gebruikt 2.900 kWh stroom per jaar. |
| 2 | 7 | Eerste balk "Nu, met salderen" blijft vrijwel plat, label "≈ € 0". Kleine noot: "zonder vaste kosten". | Nu streept het gezin teruglevering weg tegen verbruik. Voor de stroom zelf betaalt het bijna niets. |
| 3 | 7 | Tweede balk "2027 zonder batterij" groeit rood tot € 433. | Vanaf 2027 kost dezelfde stroom zo'n € 433 per jaar. Teruggeleverde stroom brengt nog maar 5 cent per kWh op. |
| 4 | 7 | Derde balk "2027 met batterij" groeit rood tot € 237. Het verschil met balk 2 licht groen op: "€ 196 per jaar". | Met een batterij van 4,6 kWh daalt dat naar zo'n € 237. Dat scheelt € 196 per jaar. |
| 5 | 8 | Balken schuiven weg. Een lijn start rood op − € 1.299 en klimt per jaar met groene stapjes. Bij ruim 7 jaar gaat hij door de nul. | De batterij kost € 1.299. In het middenscenario heb je dat na ruim 7 jaar terug. |
| 6 | 8 | Rond de lijn waaiert een lichte band open: vroegste kruising bij 4 jaar, laatste bij 19. Een strook "levensduur 10 tot 15 jaar" verschijnt. | Met andere aannames is het 4 tot 19 jaar. Een thuisbatterij gaat naar verwachting 10 tot 15 jaar mee. |
| 7 | 7 | De band rechts van de 15 jaar kleurt rood. Knop "Vul je eigen getallen in". | Ligt jouw uitkomst na die 15 jaar, dan verdien je hem waarschijnlijk niet terug. Reken je eigen situatie hieronder uit. |

### Cijfers en bronnen
- 2.900 kWh verbruik, 10 panelen, 3.500 kWh opwek, 30% direct eigen verbruik — rekenvoorbeeld, aanname: standaardwaarden rekenmodule (`jaarverbruik`, `opwek_per_paneel` 350, `direct_eigen_verbruik` 30%). Milieu Centraal noemt rond 30% direct eigen verbruik (zoals de rekenmodule vermeldt).
- "≈ € 0" nu — rekenvoorbeeld, aanname: opwek (3.500) groter dan verbruik (2.900), dus met salderen valt de stroom zelf tegen nul weg; vaste leveringskosten, netbeheerkosten, heffingskorting en terugleverkosten tellen niet mee.
- € 433 in 2027 zonder batterij — rekenvoorbeeld: afname 2.900 − 1.050 = 1.850 kWh × € 0,30 = € 555, min teruglevering 2.450 kWh × € 0,05 = € 122. Aannames: `stroomprijs` € 0,30, `teruglever_dynamisch` € 0,05.
- € 196 besparing per jaar en € 237 met batterij — rekenvoorbeeld uit `rekenmodule.html` (bijgewerkt 3 december 2026 naar de rekenkern): € 151 zonnestroom opslaan (685 kWh), € 72 slim laden op uurprijzen, − € 26 standby. € 433 − € 196 = € 237.
- € 1.299 voor 4,6 kWh (`voorbeeld_batterijprijs`, `voorbeeld_capaciteit`) — rekenvoorbeeld uit de rekenmodule. **Variabel.** Let op: dezelfde maat staat elders op de site al voor € 999. Laat de animatie dit getal uit hetzelfde bestand lezen als het rekenvoorbeeld, anders lopen ze uiteen.
- 4 tot 19 jaar, middenscenario 7,0 jaar — rekenvoorbeeld uit de rekenmodule (ongunstige, midden- en gunstige set aannames, 2% capaciteitsverlies per jaar).
- Verwachte levensduur 10 tot 15 jaar — bron: veldmetingen RWTH Aachen (Nature Energy 2024, 2 à 3 procentpunt capaciteitsverlies per jaar) en Consumentenbond (gemiddeld 15 jaar); sluit aan op `uitleg.html#waarom-toch`. Garantie (meestal 10 jaar, 43 van 46 modellen) is een ondergrens, geen levensduur. **Vast** (herzien als nieuwe metingen verschijnen).
- Ter controle naast het voorbeeld: CE Delft / Vereniging Eigen Huis 6,5 tot 22 jaar (februari 2026, https://ce.nl), Berenschot 4 tot 12 jaar (2025). Niet in beeld; staat in de tekst eronder.

### Tekstversie (voor wie niet kijkt / schermlezer)
In dit rekenvoorbeeld gebruikt een gezin met 10 zonnepanelen 2.900 kWh stroom per jaar en heeft het een dynamisch contract. Nu, met salderen, betaalt het voor de stroom zelf bijna niets. Vanaf 2027 kost dezelfde stroom zo'n € 433 per jaar, omdat teruggeleverde stroom nog maar 5 cent per kWh oplevert. Met een batterij van 4,6 kWh daalt dat naar zo'n € 237, een besparing van € 196 per jaar. De batterij kost € 1.299; in het middenscenario is dat na ruim 7 jaar terugverdiend, maar met andere aannames is het 4 tot 19 jaar. Een thuisbatterij gaat naar verwachting 10 tot 15 jaar mee; de garantie van meestal 10 jaar is een ondergrens. Ligt jouw uitkomst na die 15 jaar, dan verdien je hem waarschijnlijk niet terug.

---

## Animatie: Drie manieren van aansluiten
- id: aansluiting-drie-soorten
- pagina: `thuisbatterij-met-installateur.html` — plek: onder "Hybride of AC-gekoppeld?". Tweede plek: `thuisbatterij-met-stekker.html` onder "Stekker of installateur?". Op de homepage een link "Wat betekent dit?" naast het filter "Hoe hij aansluit".
- leervraag: Je weet waar een stekkerbatterij, een AC-gekoppelde en een hybride batterij in je huis zitten, en wanneer je welke kiest.
- duur: 47 seconden
- sites: alleen batterijmaatje

### Stappen
| # | duur (s) | beeld (wat beweegt) | tekst in beeld (max 2 korte zinnen) |
|---|---|---|---|
| 1 | 6 | Schema: panelen → kastje "omvormer" → meterkast → huis en net. Gele blokjes lopen door de omvormer en komen er als gewone stroom uit. | Je zonnepanelen hangen aan een omvormer. Die maakt van zonnestroom gewone stroom voor je huis. |
| 2 | 7 | Een stekkerbatterij komt bij een stopcontact in huis. Op de slimme meter licht een klein kastje op (P1-meter), met golfjes naar de batterij. | Een stekkerbatterij steek je zelf in het stopcontact. Een kastje op je slimme meter vertelt hem wanneer hij moet laden. |
| 3 | 6 | Een meter bij de stekker loopt tot "800 W" en stopt daar. Inductiekookplaat ernaast vraagt meer; het verschil komt rood van het net. | Op een gewone groep levert hij tot 800 watt. Voor koken en wassen tegelijk komt de rest van het net. |
| 4 | 7 | Stekkerbatterij verdwijnt. In de meterkast komt een batterij met een eigen kastje "omvormer", naast de bestaande omvormer. Installateur-icoon. | Een AC-gekoppelde batterij krijgt een eigen omvormer, naast die van je panelen. Een installateur sluit hem aan in de meterkast. |
| 5 | 7 | De oude omvormer schuift weg. Eén nieuw kastje "hybride omvormer" neemt de panelen én de batterij over. | Een hybride batterij werkt met één nieuwe omvormer voor panelen en batterij. Handig als je omvormer toch vervangen moet. |
| 6 | 8 | Drie kolommen met icoon verschijnen. Onder stekker: "€ 445 tot € 3.650, tot 8 kWh". Onder de twee vaste soorten samen: "€ 5.000 tot € 13.000, tot ruim 15 kWh". | Een stekkerbatterij kost compleet € 445 tot € 3.650. Met installateur betaal je € 5.000 tot € 13.000, voor meer opslag en vermogen. |
| 7 | 6 | Pijl van "Hoe sluit hij aan?" naar "Hoe groot?". Knop "Naar de vergelijker". | Kies eerst hoe hij aansluit, dan pas hoe groot. Per kWh is een stekkerbatterij meestal goedkoper. |

### Cijfers en bronnen
- 800 W op een gewone groep — bron: eigen site (`thuisbatterij-met-stekker.html`), grens voor aansluiten zonder eigen groep. **nalopen** bij Netbeheer Nederland of Rijksoverheid vóór publicatie, want dit is een regel en geen eigen meting.
- € 445 tot € 3.650 compleet met stekker; € 5.000 tot € 13.000 met installateur (`prijs_stekker_compleet`, `prijs_installateur_compleet`) — bron: eigen prijsdata, `wat-kost-een-thuisbatterij.html`, 3 december 2026. **Variabel.**
- Tot 8 kWh (stekker) en tot 15,27 kWh (vast) (`max_kwh_stekker`, `max_kwh_vast`) — bron: eigen data, 3 december 2026. **Variabel.**
- Per kWh goedkoper: mediaan € 320 per kWh (stekker) tegenover € 548 (installateur, apparaatprijs) — bron: `wat-kost-een-thuisbatterij.html`. **Variabel.** Niet als getal in beeld.
- Inductiekoken circa 2,5 kW — bron: `uitleg.html` ("Klopt het dat…?"). Alleen als beeld.

### Tekstversie (voor wie niet kijkt / schermlezer)
Je zonnepanelen hangen aan een omvormer, die zonnestroom omzet in gewone stroom voor je huis. Een stekkerbatterij steek je zelf in het stopcontact; een kastje op je slimme meter (de P1-meter) vertelt hem wanneer hij moet laden, en op een gewone groep levert hij tot 800 watt. Een AC-gekoppelde batterij krijgt een eigen omvormer naast die van je panelen en wordt door een installateur in de meterkast aangesloten. Een hybride batterij werkt met één nieuwe omvormer voor panelen en batterij, handig als je omvormer toch vervangen moet. Een stekkerbatterij kost compleet € 445 tot € 3.650, een batterij met installateur € 5.000 tot € 13.000. Kies eerst hoe hij aansluit en dan pas hoe groot.

---

## Animatie: Dynamisch contract: goedkoop laden, duur gebruiken
- id: dynamisch-laden-ontladen
- pagina: `thuisbatterij-dynamisch-contract.html` — plek: onder de inleiding, boven "Heb je een dynamisch contract nodig voor een thuisbatterij?". Tweede plek: `uitleg.html` onder "Vast of dynamisch contract: wat is het verschil?", direct boven de bestaande prijsgrafiek (zelfde voorbeelddag, dus de grafiek en de animatie vertellen hetzelfde). Derde plek: `thuisbatterij-zonder-zonnepanelen.html` onder "Heeft een thuisbatterij zin zonder zonnepanelen?", beginnend bij stap 1 en eindigend met stap 8.
- leervraag: Je snapt dat een batterij met een dynamisch contract verdient aan het verschil tussen goedkope en dure uren, en dat dat zonder zonnepanelen de enige manier is.
- duur: 54 seconden
- sites: alleen batterijmaatje

### Stappen
| # | duur (s) | beeld (wat beweegt) | tekst in beeld (max 2 korte zinnen) |
|---|---|---|---|
| 1 | 6 | Klok van 0 tot 24 uur als liggende as. Een vlakke blauwe lijn op € 0,30. | Bij een vast contract kost stroom elk uur hetzelfde. In dit voorbeeld 30 cent per kWh. |
| 2 | 7 | Een paarse lijn tekent zich over de dag: dal 's nachts, dal rond het middaguur tot € 0,14, piek tussen 17 en 21 uur tot € 0,41. | Bij een dynamisch contract verandert de prijs elk kwartier. Midden op de dag en 's nachts is stroom goedkoop, rond etenstijd duur. |
| 3 | 6 | Een kalenderblaadje "morgen" schuift in; de paarse lijn voor morgen staat er al. | De prijzen voor morgen staan elke middag vast. Een slimme batterij plant daarop vooruit. |
| 4 | 7 | Een cursor loopt door de goedkope uren. De batterij vult: 's nachts met rode blokjes van het net, 's middags met gele van de panelen. | In de goedkope uren laadt de batterij. Met zonnepanelen is dat vaak je eigen zonnestroom. |
| 5 | 7 | Cursor in de piek van 17 tot 21 uur. Blokjes lopen groen van de batterij het huis in; de rode stroom van het net stopt. | In de dure uren gebruik je de batterij. Dan hoef je geen dure stroom van het net te halen. |
| 6 | 7 | Rekensommetje schuift in: 41 − 14 = 27 cent. Daarna × 5 kWh, min een tiende verlies, en een groene teller naar "≈ € 1 per dag". | Het verschil is hier 27 cent per kWh. Een batterij van 5 kWh haalt zo grofweg een euro per dag. |
| 7 | 7 | De paarse lijn wordt vlakker (een grijze winterdag zonder wind); het groene bedrag krimpt. Bij de batterij verdwijnt een blokje als "verlies". | Op veel dagen is het verschil kleiner. En bij laden en ontladen gaat zo'n 10 procent van de stroom verloren. |
| 8 | 7 | Panelen verdwijnen van het dak. Links blauwe lijn met rode teller "− € 26 per jaar", rechts paarse lijn met groene teller "€ 148 per jaar". | Zonder zonnepanelen verdient een batterij alleen iets met een dynamisch contract. Met een vast contract kost hij je alleen stroom. |

### Cijfers en bronnen
- Voorbeelddag: vast € 0,30, dal € 0,14, piek € 0,41, verschil € 0,27 (`dyn_voorbeeld_laag`, `dyn_voorbeeld_hoog`, `stroomprijs`) — rekenvoorbeeld, aanname: illustratieve dag uit `uitleg.html`, prijzen inclusief belastingen. Echte uurprijzen verschillen per dag. **Variabel.**
- Prijs per kwartier op de day-aheadmarkt sinds 1 oktober 2025 — bron: `uitleg.html` (Day-ahead en onbalansmarkt). **nalopen** bij ACM of EPEX vóór publicatie.
- "Grofweg een euro per dag" — rekenvoorbeeld: 5 kWh × € 0,27 × 0,9 rendement = € 1,22, min laadkosten van het verlies; afgerond "grofweg een euro" zoals op `uitleg.html`.
- 10% verlies bij laden en ontladen (`rendement` 90%) — rekenvoorbeeld, aanname: standaard van de rekenmodule.
- − € 26 per jaar met vast contract zonder panelen — rekenvoorbeeld, aanname: 10 W standby (`standby_watt`) × 8.760 uur = 88 kWh × € 0,30.
- € 148 per jaar met dynamisch contract zonder panelen — rekenvoorbeeld uit `thuisbatterij-zonder-zonnepanelen.html` voor een batterij van 4,6 kWh: laden € 0,15, ontladen € 0,30 (`dyn_laadprijs`, `dyn_ontlaadwaarde`), 90% rendement, 10 W standby, 2.900 kWh verbruik. **Variabel.** Geen merknaam in beeld.

### Tekstversie (voor wie niet kijkt / schermlezer)
Bij een vast contract kost stroom elk uur hetzelfde, in dit voorbeeld 30 cent per kWh. Bij een dynamisch contract verandert de prijs elk kwartier. Midden op de dag en 's nachts is stroom goedkoop, rond etenstijd duur, en de prijzen voor morgen staan elke middag vast. Een slimme batterij laadt in de goedkope uren, met je eigen zonnestroom of goedkoop van het net, en levert in de dure uren aan je huis. In deze voorbeelddag is het verschil 27 cent per kWh, en een batterij van 5 kWh haalt daarmee grofweg een euro per dag; op veel dagen is het verschil kleiner en gaat zo'n 10 procent verloren bij laden en ontladen. Zonder zonnepanelen verdient een batterij alleen iets met een dynamisch contract; met een vast contract kost hij je alleen stroom, zo'n € 26 per jaar.

---

## Animatie: Noodstroom bij een storing
- id: noodstroom-storing
- pagina: `uitleg.html` — plek: onder "Klopt het dat…?", bij de vraag "Valt een thuisbatterij uit bij een stroomstoring?". Tweede plek: `thuisbatterij-met-stekker.html` bij de alinea "Noodstroom is iets anders dan je denkt".
- leervraag: Je snapt dat de meeste batterijen bij een storing uitvallen, ook als ze vol zijn, en wat je nodig hebt als je wél noodstroom wilt.
- duur: 46 seconden
- sites: alleen batterijmaatje

### Stappen
| # | duur (s) | beeld (wat beweegt) | tekst in beeld (max 2 korte zinnen) |
|---|---|---|---|
| 1 | 6 | Huis met lampen aan, kabel naar een transformatorhuisje. Batterij (vol) levert groene blokjes, het net rode. | Normaal werkt je batterij samen met het stroomnet. Hij vult aan wat je huis vraagt. |
| 2 | 6 | De kabel naar het huisje knippert en wordt grijs gestreept. Lampen uit. Ook de volle batterij springt op grijs, met een uit-icoon. | Valt het net uit, dan schakelt een gewone batterij zichzelf meteen uit. Ook als hij vol is. |
| 3 | 7 | Een monteur werkt aan de kabel in de straat. Een schildje verschijnt tussen huis en kabel. | Dat is een veiligheidsregel. Een monteur die het net repareert, mag geen stroom uit jouw huis krijgen. |
| 4 | 7 | Stekkerbatterij met één eigen stopcontact op het apparaat. Daar hangt een koelkast aan, die blijft aan. De rest van het huis blijft donker. | Bij de meeste stekkerbatterijen zit de noodstroom in een stopcontact op het apparaat. Alleen wat je daarin steekt, blijft werken. |
| 5 | 8 | Vaste batterij in de meterkast, met een apart kastje "back-up". Een schakelaar klapt om; een deel van het huis licht op. | Een vaste batterij kan met een aparte back-upkast een deel van je huis voeden. Die kast plaatst de installateur, vaak tegen meerprijs. |
| 6 | 7 | Een jaarkalender; één klein klokje "± 24 minuten" licht op. | In Nederland zit je gemiddeld zo'n 24 minuten per jaar zonder stroom. Noodstroom is fijn, maar zelden een reden om te kopen. |
| 7 | 5 | Filterknop "Noodstroom bij stroomuitval" licht op. | Wil je het toch? Zet in de vergelijker het filter noodstroom aan. |

### Cijfers en bronnen
- Uitschakelen bij uitval van het net — bron: regel voor installaties die aan het net teruggeleveren (netcode, NEN-EN 50549-1, bescherming bij netuitval). **nalopen**: de exacte verwijzing laten bevestigen door Netbeheer Nederland of de netcode bij ACM vóór publicatie; in beeld alleen "veiligheidsregel".
- Noodstroom bij stekkerbatterijen meestal een stopcontact op het apparaat: 25 van 37 hebben een noodstroomfunctie — bron: eigen data, `thuisbatterij-met-stekker.html`, 3 december 2026. **Variabel.** Niet als getal in beeld.
- Back-upkast bij vaste batterijen: bij 14 van 18 kan noodstroom, meestal met aparte kast — bron: eigen data, `thuisbatterij-met-installateur.html`. **Variabel.** Niet als getal in beeld.
- Gemiddeld ongeveer 24 minuten zonder stroom per aansluiting in 2024 (`storingsminuten`) — bron: Netbeheer Nederland, Betrouwbaarheid van elektriciteitsnetten, resultaten 2024, https://www.netbeheernederland.nl/sites/default/files/2025-04/03.02._betrouwbaarheid_van_elektriciteitsnetten_in_nederland_-_resultaten_2024.pdf (zoals vermeld op `uitleg.html`). **Variabel** (elk jaar nieuw rapport; de cijfers over 2025 zijn in april 2026 verschenen). **nalopen** en zo nodig bijwerken naar 2025.

### Tekstversie (voor wie niet kijkt / schermlezer)
Normaal werkt een thuisbatterij samen met het stroomnet en vult hij aan wat je huis vraagt. Valt het net uit, dan schakelt een gewone batterij zichzelf meteen uit, ook als hij vol is. Dat is een veiligheidsregel, want een monteur die het net repareert, mag geen stroom uit jouw huis krijgen. Bij de meeste stekkerbatterijen zit noodstroom in een stopcontact op het apparaat zelf, en alleen wat je daarin steekt blijft werken. Een vaste batterij kan met een aparte back-upkast een deel van je huis voeden; die kast plaatst de installateur, vaak tegen meerprijs. In Nederland zit je gemiddeld zo'n 24 minuten per jaar zonder stroom, dus noodstroom is fijn maar zelden een reden om een batterij te kopen.

---

## 3. Variabele getallen

Zet deze op één plek (bijvoorbeeld `data/animatie-getallen.json`) en laat de
animaties én de rekenmodule eruit lezen. Waar de rekenmodule al een standaard
heeft, hoort de animatie díe te gebruiken.

| Sleutel | Huidige waarde | Gebruikt in | Bron |
|---|---|---|---|
| `stroomprijs` | € 0,30 per kWh | salderen, terugverdientijd, dynamisch | Standaard rekenmodule. Recente gemiddelden: € 0,25 (CBS via ANWB, juni 2026), € 0,27 nieuw variabel contract (Consumentenbond, juli 2026). |
| `teruglever_netto_vast` | € 0,01 per kWh | salderen | Mediaan van aangekondigde vergoeding min terugleverkosten 2027 (rekenmodule, `regelgeving.html`). |
| `teruglever_dynamisch` | € 0,05 per kWh (bereik 0,04 tot 0,06) | terugverdientijd | Rekenmodule, indicatieve uurprijs. |
| `terugleververgoeding_minimum` | 50% van de kale prijs, tot 2030 | salderen | Rijksoverheid, salderingsregeling (wettelijk; verandert per 2030). |
| `dyn_voorbeeld_laag` / `dyn_voorbeeld_hoog` | € 0,14 / € 0,41 | dynamisch | Illustratieve voorbeelddag `uitleg.html`. |
| `dyn_laadprijs` / `dyn_ontlaadwaarde` | € 0,15 / € 0,30 | dynamisch | Standaard rekenmodule. |
| `rendement` | 90% | dynamisch, grootte | Standaard rekenmodule. |
| `standby_watt` | 10 W (≈ € 26 per jaar) | dynamisch, terugverdientijd | Standaard rekenmodule. |
| `jaarverbruik` | 2.900 kWh | grootte, terugverdientijd | Standaard site; Milieu Centraal geeft 1.640 tot 3.600 kWh per huishoudgrootte. |
| `aandeel_buiten_zon` | 70% (→ 5,6 kWh per dag) | grootte | Aanname rekenmodule. |
| `bruikbaar_deel` | 90% (→ 6,2 kWh batterij) | grootte | `uitleg.html`. |
| `opwek_per_paneel` | 350 kWh per jaar | grootte, terugverdientijd | Standaard rekenmodule. |
| `direct_eigen_verbruik` | 30% | terugverdientijd | Rekenmodule, verwijst naar Milieu Centraal. |
| `voorbeeld_batterijprijs` / `voorbeeld_capaciteit` | € 1.299 / 4,6 kWh | terugverdientijd | Rekenvoorbeeld rekenmodule (dagprijs van hetzelfde model is nu lager). |
| `voorbeeld_besparing` | € 196 per jaar (151 + 72 − 26) | terugverdientijd | Rekenvoorbeeld rekenmodule. |
| `terugverdientijd_bereik` | 4 tot 19 jaar, midden 7,0 | terugverdientijd | Rekenvoorbeeld rekenmodule. |
| `zonder_panelen_vast` / `zonder_panelen_dynamisch` | − € 26 / € 148 per jaar | dynamisch | `thuisbatterij-zonder-zonnepanelen.html`. |
| `prijs_stekker_compleet` | € 445 tot € 3.650 | aansluiten | Eigen prijsdata, 3 dec 2026. |
| `prijs_installateur_compleet` | € 5.000 tot € 13.000 | aansluiten | Eigen prijsdata, 3 dec 2026. |
| `max_kwh_stekker` / `max_kwh_vast` | 8 / 15,27 kWh | aansluiten | Eigen data, 3 dec 2026. |
| `levensduur_jaren` | 10 tot 15 jaar | terugverdientijd | RWTH Aachen (Nature Energy 2024), Consumentenbond. Garantie (meestal 10 jaar) is een ondergrens. |
| `storingsminuten` | ± 24 minuten per jaar (2024) | noodstroom | Netbeheer Nederland, resultaten 2024. |

**Eén punt om te beslissen vóór de bouw.** De site rekent overal met € 0,30 per
kWh, terwijl recente gemiddelden op € 0,25 tot € 0,27 liggen. Een animatie met
€ 0,30 naast een rekenmodule met € 0,30 is consistent, maar een lezer die de
krant leest ziet een ander getal. Pas je `stroomprijs` aan, dan verschuiven de
€ 433, € 196, € 26 en de terugverdientijd mee; daarom staan ze hierboven als
afgeleide en niet als losse getallen.
