/**
 * Welke twee batterijen een eigen vergelijkingspagina krijgen.
 *
 * De eerste negen paren zijn met de hand gekozen. Dat schaalt niet, en de
 * zoekvraag "A of B" bestaat voor veel meer paren. Maar een pagina per
 * willekeurig paar is ruis: een stekkerbatterij van 2 kWh naast een vaste
 * van 13 kWh vergelijkt niemand. Daarom alleen paren die iemand echt
 * naast elkaar legt, en alleen als er iets te zeggen valt:
 *
 *   - hetzelfde type (stekker, hybride, AC-gekoppeld) en een fase die op
 *     dezelfde aansluiting past;
 *   - capaciteit binnen 25 procent van elkaar, en gemeten op dezelfde manier
 *     (bruikbaar naast bruikbaar, bruto naast bruto; zie capaciteit_soort in
 *     assets/prijs.js), want anders is de prijs per kWh geen eerlijke maat;
 *   - beide met een actuele prijs, een bekende noodstroom en een volledig
 *     ingevulde Koppel-score;
 *   - en minstens één echt verschil in prijs per kWh (10 procent of meer),
 *     Koppel-score, noodstroom of fase.
 *
 * Per batterij hooguit drie paren, de dichtstbijzijnde in capaciteit eerst.
 *
 * Een paar dat eenmaal een pagina heeft, blijft in data/vergelijk-paren.json
 * staan. Zo verdwijnt een adres niet stil als een prijs morgen verschuift; valt
 * een van de twee batterijen van de site, dan wordt het een korte pagina met
 * noindex, net als bij de paren die met de hand gekozen zijn.
 */

export const MAX_PER_BATTERIJ = 3;
export const CAPACITEIT_MARGE = 1.25;
export const PRIJS_VERSCHIL = 0.10;

const fasePast = (x, y) => x.fase === y.fase || x.fase === "beide" || y.fase === "beide";
const soortBekend = (b) => b.capaciteit_soort === "bruikbaar" || b.capaciteit_soort === "nominaal";

/**
 * De verschillen die een pagina waard zijn. `h` levert de rekenhulpen van de
 * generator: perKwh(b), koppelScore(b), koppelBekend(b) en nood(b) ("ja",
 * "deels", "nee" of "onbekend").
 */
export function verschillen(x, y, h) {
  const uit = [];
  const px = h.perKwh(x), py = h.perKwh(y);
  if (px && py && Math.abs(px - py) / Math.min(px, py) >= PRIJS_VERSCHIL) uit.push("prijs per kWh");
  if (h.koppelScore(x) !== h.koppelScore(y)) uit.push("Koppel-score");
  if (h.nood(x) !== h.nood(y)) uit.push("noodstroom");
  if (x.fase !== y.fase) uit.push("fase");
  return uit;
}

/** Mag dit paar een pagina krijgen? Geeft de reden als dat niet zo is. */
export function paarBezwaar(x, y, h) {
  if (x.id === y.id) return "zelfde batterij";
  if (x.type !== y.type) return "ander type";
  if (!fasePast(x, y)) return "andere aansluiting";
  if (!x.capaciteit_kwh || !y.capaciteit_kwh) return "capaciteit onbekend";
  if (Math.max(x.capaciteit_kwh, y.capaciteit_kwh) > CAPACITEIT_MARGE * Math.min(x.capaciteit_kwh, y.capaciteit_kwh)) return "capaciteit te verschillend";
  if (!soortBekend(x) || x.capaciteit_soort !== y.capaciteit_soort) return "capaciteit anders gemeten";
  if (!h.perKwh(x) || !h.perKwh(y)) return "geen actuele prijs";
  if (h.nood(x) === "onbekend" || h.nood(y) === "onbekend") return "noodstroom onbekend";
  if (!h.koppelBekend(x) || !h.koppelBekend(y)) return "Koppel-score onvolledig";
  if (!verschillen(x, y, h).length) return "geen verschil dat het vermelden waard is";
  return null;
}

const sleutel = (a, b) => [a, b].sort().join("|");

/**
 * Nieuwe paren bij de bestaande. `bestaand` zijn de paren die al een pagina
 * hebben ({a, b}), in welke volgorde ook; die tellen mee voor het maximum per
 * batterij en komen nooit dubbel terug.
 */
export function kiesParen(batterijen, bestaand, h) {
  const gezien = new Set(bestaand.map((p) => sleutel(p.a, p.b)));
  const telling = new Map();
  const tel = (id) => telling.get(id) || 0;
  for (const p of bestaand) { telling.set(p.a, tel(p.a) + 1); telling.set(p.b, tel(p.b) + 1); }

  const kandidaten = [];
  for (let i = 0; i < batterijen.length; i++) {
    for (let j = i + 1; j < batterijen.length; j++) {
      const x = batterijen[i], y = batterijen[j];
      if (gezien.has(sleutel(x.id, y.id)) || paarBezwaar(x, y, h)) continue;
      const afstand = Math.abs(Math.log(x.capaciteit_kwh / y.capaciteit_kwh));
      kandidaten.push({ x, y, afstand });
    }
  }
  // Dichtstbij eerst; bij gelijke afstand op id, zodat elke run hetzelfde kiest.
  kandidaten.sort((p, q) => p.afstand - q.afstand || sleutel(p.x.id, p.y.id).localeCompare(sleutel(q.x.id, q.y.id)));

  const nieuw = [];
  for (const { x, y } of kandidaten) {
    if (tel(x.id) >= MAX_PER_BATTERIJ || tel(y.id) >= MAX_PER_BATTERIJ) continue;
    // De goedkoopste per kWh eerst in de naam: dat is de volgorde waarin
    // het verschil zich het makkelijkst laat lezen.
    const [a, b] = h.perKwh(x) <= h.perKwh(y) ? [x, y] : [y, x];
    nieuw.push({ a: a.id, b: b.id });
    telling.set(x.id, tel(x.id) + 1);
    telling.set(y.id, tel(y.id) + 1);
  }
  return nieuw;
}
