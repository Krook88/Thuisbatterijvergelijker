/**
 * saldering-stopt.html in de verleden tijd zetten zodra de saldering voorbij is.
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

/** Geeft de pagina terug zoals hij op `vandaag` (ISO-datum) hoort te zijn. */
export function salderingVolgensDatum(html, vandaag, wissels = WISSELS) {
  if (vandaag < OVERGANG) return html;
  let uit = html;
  const zoek = [];
  for (const [oud, nieuw] of wissels) {
    if (uit.includes(oud)) uit = uit.replaceAll(oud, nieuw);
    else if (!uit.includes(nieuw)) zoek.push(oud);
  }
  if (zoek.length) throw new Error(`saldering-stopt.html: deze zinnen staan er in geen van beide vormen meer, pas scripts/saldering-na-2027.mjs aan:\n  ${zoek.join("\n  ")}`);
  return uit;
}
