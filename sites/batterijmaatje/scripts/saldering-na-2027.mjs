/**
 * De pagina's over saldering in de verleden tijd zetten zodra die voorbij is.
 *
 * Waarom. De pagina is geschreven in december 2026 en zegt "stopt",
 * "mag je nog wegstrepen" en "vanaf 2027". Op 1 januari 2027 klopt dat niet
 * meer, en zonder dit script zou de pagina dat stil blijven beweren. De
 * generator draait elke ochtend, dus de eerste run op of na de overgangsdatum
 * zet de zinnen hieronder om. Daarna staan ze er in de nieuwe vorm en doet het
 * script niets meer.
 *
 * Een zin die er niet staat in de oude én niet in de nieuwe vorm, is met de
 * hand herschreven. Dan faalt de generator met de zin erbij, want anders blijft
 * er ongemerkt een "stopt" staan. Pas dan de zin hieronder aan.
 */

export const OVERGANG = "2027-01-01";

/* [oude tekst, nieuwe tekst]. Elke plek in het bestand verandert, dus ook de
   title, de meta-description en de FAQ-markup, die dezelfde tekst dragen. */
export const WISSELS = [
  ["Saldering stopt: loont een thuisbatterij voor mij?", "Saldering is gestopt: loont een thuisbatterij voor mij?"],
  ["De salderingsregeling stopt op 1 januari 2027.", "De salderingsregeling is op 1 januari 2027 gestopt."],
  ["Wat er verandert, voor wie een thuisbatterij daarna loont", "Wat er veranderde, voor wie een thuisbatterij nu loont"],
  ["Op 1 januari 2027 stopt de salderingsregeling, in één keer en zonder afbouw. Of een thuisbatterij daarna voor jou loont",
    "Op 1 januari 2027 is de salderingsregeling gestopt, in één keer en zonder afbouw. Of een thuisbatterij nu voor jou loont"],
  ["Hieronder staat wat er verandert, met de bron", "Hieronder staat wat er veranderde, met de bron"],
  ["Wat er op 1 januari 2027 verandert</h2>", "Wat er op 1 januari 2027 veranderde</h2>"],
  ["Tot en met 31 december 2026 mag je de stroom die je teruglevert wegstrepen tegen de stroom die je van het net haalt",
    "Tot en met 31 december 2026 mocht je de stroom die je terugleverde wegstrepen tegen de stroom die je van het net haalde"],
  ["Een teruggeleverde kWh is dan net zoveel waard als een gekochte kWh, met energiebelasting en btw. Vanaf 1 januari 2027 kan dat niet meer.",
    "Een teruggeleverde kWh was toen net zoveel waard als een gekochte kWh, met energiebelasting en btw. Sinds 1 januari 2027 kan dat niet meer."],
  ["Voor stroom die je teruglevert krijg je vanaf dan een terugleververgoeding", "Voor stroom die je teruglevert krijg je nu een terugleververgoeding"],
  ["Vanaf 2027 moeten ze per teruggeleverde kWh op je factuur staan", "Sinds 2027 moeten ze per teruggeleverde kWh op je factuur staan"],
  ["Na 2027 heeft een kWh van je eigen zonnepanelen twee prijzen.", "Sinds 2027 heeft een kWh van je eigen zonnepanelen twee prijzen."],
  ["Op welke datum stopt het salderen?", "Op welke datum is het salderen gestopt?"],
  ["Tot en met 31 december 2026 mag je teruggeleverde stroom nog wegstrepen tegen je verbruik.",
    "Tot en met 31 december 2026 mocht je teruggeleverde stroom wegstrepen tegen je verbruik."],
  ["Wat krijg ik na 2027 voor stroom die ik teruglever?", "Wat krijg ik sinds 2027 voor stroom die ik teruglever?"],
  ["terugleverkosten rekenen, vanaf 2027 per teruggeleverde kWh.", "terugleverkosten rekenen, sinds 2027 per teruggeleverde kWh."],
  ["Wordt een thuisbatterij na 2027 rendabeler?", "Is een thuisbatterij sinds 2027 rendabeler?"],
];

/* De andere met de hand geschreven pagina's die de regeling noemen. Alleen de
   zinnen die op 1 januari 2027 onwaar worden; "vanaf 2027" als grens van een
   wet blijft daarna gewoon kloppen. */
export const WISSELS_PER_PAGINA = {
  "saldering-stopt.html": WISSELS,
  "index.html": [
    ["<b>Salderingsregeling stopt per 1 januari 2027.</b> Wat je teruglevert brengt daarna minder op",
      "<b>De salderingsregeling is op 1 januari 2027 gestopt.</b> Wat je teruglevert brengt nu minder op"],
    [`Nu de <a href="saldering-stopt.html">salderingsregeling definitief stopt per 1 januari 2027</a>, wordt zelf opslaan`,
      `Nu de <a href="saldering-stopt.html">salderingsregeling op 1 januari 2027 is gestopt</a>, is zelf opslaan`],
    ["Zolang de salderingsregeling geldt (tot 1 januari 2027) is het financiële voordeel van opslaan beperkt, want je mag teruggeleverde stroom dan nog wegstrepen. Vanaf 1 januari 2027 verandert dat.",
      "Sinds de salderingsregeling op 1 januari 2027 stopte, mag je teruggeleverde stroom niet meer wegstrepen. Zelf opslaan levert daardoor meer op dan in 2026."],
    ["dan is wachten vaak verstandiger, en vanaf 1 januari 2027 verbetert de businesscase.",
      "dan is wachten vaak verstandiger, ook al is de businesscase sinds 1 januari 2027 beter."],
  ],
  "uitleg.html": [
    ["en tot nu toe kreeg je daar via de zogeheten salderingsregeling een goede vergoeding voor. <b>Die regeling stopt op 1 januari 2027.</b> Daarna is stroom terugleveren",
      "en tot en met 2026 kreeg je daar via de zogeheten salderingsregeling een goede vergoeding voor. <b>Die regeling is op 1 januari 2027 gestopt.</b> Sindsdien is stroom terugleveren"],
    ["Zelf bewaren en later gebruiken wordt dus veel aantrekkelijker.", "Zelf bewaren en later gebruiken is dus veel aantrekkelijker geworden."],
    ["Moet je een thuisbatterij kopen voordat salderen stopt?", "Moet je nu snel een thuisbatterij kopen?"],
    ["Moet je snel kopen voordat salderen stopt?", "Moet je nu snel kopen?"],
    ["Nee. Na 1 januari 2027 bespaart een batterij juist meer, omdat teruggeleverde stroom dan bijna niets meer oplevert.",
      "Nee. Sinds 1 januari 2027 bespaart een batterij wel meer, omdat teruggeleverde stroom bijna niets meer oplevert."],
  ],
  "woordenlijst.html": [
    ["De regeling waarbij stroom die je teruglevert wordt weggestreept tegen stroom die je koopt, alsof de meter terugdraait. <b>Deze regeling stopt op 1 januari 2027.</b> Daarna krijg je",
      "De regeling waarbij stroom die je terugleverde werd weggestreept tegen stroom die je kocht, alsof de meter terugdraaide. <b>Deze regeling is op 1 januari 2027 gestopt.</b> Sindsdien krijg je"],
  ],
  "regelgeving.html": [
    ["De salderingsregeling stopt op 1 januari 2027. Wat dat betekent", "De salderingsregeling is op 1 januari 2027 gestopt. Wat dat betekent"],
    ["1. Salderingsregeling stopt definitief per 1 januari 2027", "1. Salderingsregeling is op 1 januari 2027 gestopt"],
    ["De regeling stopt <b>in één keer</b> per 1 januari 2027, dus zonder geleidelijke afbouw.", "De regeling is <b>in één keer</b> gestopt op 1 januari 2027, dus zonder geleidelijke afbouw."],
    ["Wat verandert er concreet?", "Wat is er concreet veranderd?"],
    ["stroom die je teruglevert mag je volledig wegstrepen tegen je verbruik", "stroom die je terugleverde mocht je volledig wegstrepen tegen je verbruik"],
    ["Ja. Vanaf 1 januari 2027 stopt de salderingsregeling en wordt zelf verbruiken van je zonnestroom veel waardevoller dan terugleveren. De businesscase van een thuisbatterij, die overdag laadt en 's avonds ontlaadt, verbetert daardoor structureel.",
      "Ja. Sinds de salderingsregeling op 1 januari 2027 stopte, is zelf verbruiken van je zonnestroom veel waardevoller dan terugleveren. De businesscase van een thuisbatterij, die overdag laadt en 's avonds ontlaadt, is daardoor structureel beter."],
  ],
  "rekenmodule.html": [
    ["Op 1 januari 2027 stopt de salderingsregeling. Tot die tijd mag je teruggeleverde zonnestroom wegstrepen tegen wat je inkoopt, en dan levert opslaan in een batterij weinig op. Daarna krijg je",
      "Op 1 januari 2027 is de salderingsregeling gestopt. Tot die tijd mocht je teruggeleverde zonnestroom wegstrepen tegen wat je inkocht, en leverde opslaan in een batterij weinig op. Nu krijg je"],
    ["Deze module rekent al met die situatie vanaf 2027.", "Deze module rekent met die situatie vanaf 2027."],
  ],
};

/** Geeft de pagina terug zoals hij op `vandaag` (ISO-datum) hoort te zijn. */
export function salderingVolgensDatum(html, vandaag, wissels = WISSELS, bestand = "saldering-stopt.html") {
  if (vandaag < OVERGANG) return html;
  let uit = html;
  const zoek = [];
  for (const [oud, nieuw] of wissels) {
    if (uit.includes(oud)) uit = uit.replaceAll(oud, nieuw);
    else if (!uit.includes(nieuw)) zoek.push(oud);
  }
  if (zoek.length) throw new Error(`${bestand}: deze zinnen staan er in geen van beide vormen meer, pas scripts/saldering-na-2027.mjs aan:\n  ${zoek.join("\n  ")}`);
  return uit;
}
