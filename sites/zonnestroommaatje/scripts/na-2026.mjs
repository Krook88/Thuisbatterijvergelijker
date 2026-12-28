/**
 * De zinnen over saldering die op 1 januari 2027 onwaar worden, met hun nieuwe
 * vorm. De generator past ze toe; zie scripts/datumwissels.mjs. Op 23 december
 * 2026 bleek dat vier pagina's anders waren blijven zeggen dat salderen mag.
 */
import { wisselOpDatum } from "./datumwissels.mjs";

export const OVERGANG = "2027-01-01";

export const WISSELS_PER_PAGINA = {
  "index.html": [
    ["<b>Salderingsregeling stopt per 1 januari 2027.</b> Panelen blijven lonen, maar teruggeleverde stroom brengt minder op.",
      "<b>De salderingsregeling is op 1 januari 2027 gestopt.</b> Panelen blijven lonen, maar teruggeleverde stroom brengt minder op dan voorheen."],
    ["Wat er precies verandert <svg", "Wat er precies veranderde <svg"],
    [`En nu de <a href="regelgeving.html">salderingsregeling definitief stopt per 1 januari 2027</a>, verandert ook de vraag`,
      `En nu de <a href="regelgeving.html">salderingsregeling op 1 januari 2027 is gestopt</a>, verandert ook de vraag`],
    ["Na 1 januari 2027 krijg je voor teruggeleverde stroom alleen nog", "Sinds 1 januari 2027 krijg je voor teruggeleverde stroom alleen nog"],
    ["Sinds het einde van de saldering in zicht is, is dit", "Sinds het einde van de saldering is dit"],
  ],
  "hebben-zonnepanelen-nog-zin.html": [
    ["Ja, maar de rekensom verandert. Wat het einde van de salderingsregeling betekent, wat je panelen straks opleveren",
      "Ja, maar de rekensom is veranderd. Wat het einde van de salderingsregeling betekent, wat je panelen nu opleveren"],
    ["<b>Ja, maar de som verandert wel.</b> Op 1 januari 2027 stopt de salderingsregeling, en daarmee verdwijnt het wegstrepen",
      "<b>Ja, maar de som is wel veranderd.</b> Op 1 januari 2027 is de salderingsregeling gestopt, en daarmee verdween het wegstrepen"],
    ["Tot en met 31 december 2026 mag je nog volledig salderen. Vanaf 1 januari 2027 krijg je",
      "Tot en met 31 december 2026 mocht je volledig salderen. Sinds 1 januari 2027 krijg je"],
    ["<td>Nu, met saldering</td>", "<td>Tot en met 2026, met saldering</td>"],
  ],
  "regelgeving.html": [
    ["Wanneer stopt de salderingsregeling?", "Wanneer is de salderingsregeling gestopt?"],
    ["De salderingsregeling stopt op 1 januari 2027. Tot en met 31 december 2026 mag je nog volledig salderen.",
      "De salderingsregeling is op 1 januari 2027 gestopt. Tot en met 31 december 2026 mocht je nog volledig salderen."],
    ["De salderingsregeling stopt per 1 januari 2027</h2>", "De salderingsregeling is op 1 januari 2027 gestopt</h2>"],
    ["Stroom die je teruglevert aan het net mag je op je jaarafrekening wegstrepen tegen stroom die je afneemt. Elke teruggeleverde kWh is daardoor evenveel waard als een afgenomen kWh, inclusief energiebelasting, dus ongeveer 30 cent in plaats van de 0 tot 6 cent die je er vanaf 2027 voor krijgt",
      "Stroom die je terugleverde aan het net mocht je op je jaarafrekening wegstrepen tegen stroom die je afnam. Elke teruggeleverde kWh was daardoor evenveel waard als een afgenomen kWh, inclusief energiebelasting, dus ongeveer 30 cent in plaats van de 0 tot 6 cent die je er sinds 2027 voor krijgt"],
    ["extra rendabel en loopt af op 1 januari 2027.", "extra rendabel en liep af op 1 januari 2027."],
    ["<b>Wat verandert er?</b> De Eerste Kamer", "<b>Wat is er veranderd?</b> De Eerste Kamer"],
    ["Die wet <b>beëindigt de salderingsregeling per 1 januari 2027 in één keer</b>. Tot en met 31 december 2026 mag je dus nog volledig salderen; daarna niet meer.",
      "Die wet <b>beëindigde de salderingsregeling per 1 januari 2027 in één keer</b>. Tot en met 31 december 2026 mocht je dus nog volledig salderen; sindsdien niet meer."],
    ["<b>Wat krijg je daarna?</b> Voor teruggeleverde stroom ontvang je vanaf 2027 een", "<b>Wat krijg je nu?</b> Voor teruggeleverde stroom ontvang je sinds 2027 een"],
    ["Het voordeel zit in het btw-tarief van 0 procent en in de salderingsregeling, die op 1 januari 2027 afloopt.", "Het voordeel zit in het btw-tarief van 0 procent. De salderingsregeling is op 1 januari 2027 afgelopen."],
    ["Wat krijg ik na 2027 voor teruggeleverde stroom?", "Wat krijg ik sinds 2027 voor teruggeleverde stroom?"],
    ["Zijn zonnepanelen na 2027 nog rendabel?", "Zijn zonnepanelen sinds 2027 nog rendabel?"],
    ["Kan ik beter nog voor 2027 zonnepanelen kopen?", "Ben ik te laat als ik in 2027 zonnepanelen koop?"],
    ["In 2026 profiteer je nog van volledige saldering, maar dat is geen reden tot haast, want ook daarna blijven panelen rendabel via eigen verbruik. Belangrijker dan de datum is dat je niet fors overdimensioneert, want veel meer opwekken dan je verbruikt loont na 2026 niet meer.",
      "Nee. Het voordeel van saldering is weg, maar panelen blijven rendabel via eigen verbruik. Belangrijk is dat je niet fors overdimensioneert, want veel meer opwekken dan je verbruikt loont sinds 2027 niet meer."],
    ["Rijksoverheid: salderingsregeling stopt in 2027", "Rijksoverheid: salderingsregeling"],
  ],
  "rekenmodule.html": [
    ["Met de échte regels: saldering tot 2027, daarna eigen verbruik plus terugleververgoeding.", "Met de échte regels van nu: eigen verbruik plus terugleververgoeding, zonder saldering."],
    ["terugleverkosten (wat leveranciers aankondigen), in 2026 nog € 0,13 terugleverkosten bij een vast of variabel contract, 35%", "terugleverkosten (wat leveranciers voor 2027 aankondigden), 35%"],
    ["Teruggeleverde stroom mag je wegstrepen tegen afgenomen stroom. Elke opgewekte kWh tot je jaarverbruik is dan de volledige stroomprijs waard; alles daarboven levert de terugleververgoeding op. Over teruggeleverde stroom rekenen leveranciers met een vast of variabel contract nu terugleverkosten, doorgaans € 0,11 tot € 0,15 per kWh (ik reken met € 0,13); die trek ik af.",
      "Teruggeleverde stroom mocht je wegstrepen tegen afgenomen stroom. Elke opgewekte kWh tot je jaarverbruik was toen de volledige stroomprijs waard. Voor wie nu koopt telt dat niet meer mee."],
    ["Ik tel de besparing per jaar op (rest van 2026 nog met saldering, daarna zonder) tot de investering is terugverdiend.", "Ik tel de besparing per jaar op, zonder saldering, tot de investering is terugverdiend."],
  ],
  "uitleg.html": [
    ["Wat verandert er als salderen stopt?", "Wat is er veranderd nu salderen gestopt is?"],
    ["Wat verandert er als de salderingsregeling stopt?", "Wat is er veranderd nu de salderingsregeling gestopt is?"],
    ["Tot en met 2026 streep je teruggeleverde stroom weg tegen stroom die je koopt. Vanaf 1 januari 2027 krijg je", "Tot en met 2026 streepte je teruggeleverde stroom weg tegen stroom die je kocht. Sinds 1 januari 2027 krijg je"],
    ["Zelf gebruiken wat je opwekt wordt dus belangrijker dan zoveel mogelijk opwekken.", "Zelf gebruiken wat je opwekt is dus belangrijker dan zoveel mogelijk opwekken."],
    ["Tot en met 2026 is alles via saldering circa € 0,30 per kWh waard", "Tot en met 2026 was alles via saldering circa € 0,30 per kWh waard"],
    ["De salderingsregeling stopt per 1 januari 2027; lees", "De salderingsregeling is op 1 januari 2027 gestopt; lees"],
    ["Juist nu de salderingsregeling per 2027 stopt, wordt dit belangrijk, want elke kWh die je zelf gebruikt is dan circa", "Nu de salderingsregeling is gestopt, is dit belangrijk, want elke kWh die je zelf gebruikt is circa"],
    ["Moet je zonnepanelen kopen voordat salderen stopt?", "Moet je nu snel zonnepanelen kopen?"],
    ["Moet je snel kopen voordat salderen stopt?", "Moet je nu snel kopen?"],
    ["Een systeem dat vóór 1 januari 2027 wordt geplaatst, profiteert tot die datum van saldering, en daarna gelden voor iedereen dezelfde regels. Belangrijker dan de datum is dat je",
      "Sinds 1 januari 2027 gelden voor iedereen dezelfde regels, zonder saldering. Belangrijk is dat je"],
    ["Teruggeleverde stroom wegstrepen tegen afgenomen stroom op je jaarafrekening. Salderen mag tot en met 31 december 2026; per 1 januari 2027 stopt de regeling.",
      "Teruggeleverde stroom wegstrepen tegen afgenomen stroom op je jaarafrekening. Salderen mocht tot en met 31 december 2026; op 1 januari 2027 is de regeling gestopt."],
    ["Zijn zonnepanelen na 2027 nog rendabel?", "Zijn zonnepanelen sinds 2027 nog rendabel?"],
  ],
};

export const opDatum = (html, vandaag, bestand) =>
  wisselOpDatum(html, vandaag, OVERGANG, WISSELS_PER_PAGINA[bestand], bestand, "scripts/na-2026.mjs");
