/**
 * Het ISDE-bedrag van een lucht-waterpomp met het tarief van 2027.
 *
 * De meldcodelijst die hier staat noemt nog de bedragen van 2026. Die volgen
 * voor alle regels dezelfde opbouw: € 1.025 + € 225 per kW, plus € 200 bij
 * label A+++. Sinds 1 januari 2027 is dat € 1.025 + € 120 per kW, plus € 250
 * bij A+++ (Staatscourant 27 november 2026). Het label volgt dus uit het
 * bedrag van 2026 en het nieuwe bedrag is uit te rekenen.
 *
 * De bonus van € 200 voor slimme pompen telt niet mee: RVO heeft nog niet
 * gezegd welke pompen die krijgen. Staat er een lijst van 2027, dan herkent
 * deze functie die bedragen en laat ze staan, met of zonder bonus.
 *
 * Een bedrag dat in geen van beide opbouwen past geeft een fout, want dan
 * klopt de aanname niet meer.
 */
const BASIS = 1025;
const PER_KW = { 2026: 225, 2027: 120 };
const LABEL = { 2026: 200, 2027: 250 };
const SLIM = 200;

export function isde2027(bedrag, kw) {
  if (!bedrag || !kw) return bedrag ?? null;
  const rest2026 = Math.round(bedrag - BASIS - PER_KW[2026] * kw);
  if (rest2026 === 0 || rest2026 === LABEL[2026]) {
    return Math.round(BASIS + PER_KW[2027] * kw) + (rest2026 ? LABEL[2027] : 0);
  }
  const rest2027 = Math.round(bedrag - BASIS - PER_KW[2027] * kw);
  if ([0, LABEL[2027], SLIM, LABEL[2027] + SLIM].includes(rest2027)) return bedrag;
  throw new Error(`ISDE-bedrag ${bedrag} bij ${kw} kW past niet in de opbouw van 2026 of 2027`);
}
