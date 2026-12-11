/**
 * Prijsdalingen: welke batterijen werden in een periode goedkoper?
 *
 * Bron is data/prijsverloop.json, per winkel. Net als prijsbeweging() in
 * kern/scripts/uitleg.mjs telt een product alleen mee via winkels die aan
 * het begin én aan het eind van de periode een prijs hadden. Een winkel die
 * er net bij kwam, of een correctie in de gegevens (twee modules die één
 * bleken), is dan geen daling. De prijs is die van de goedkoopste van die
 * winkels, aan beide kanten.
 *
 * Een daling van minder dan DREMPEL procent telt niet, dezelfde grens als de
 * dealcheck op de productpagina (kern/assets/prijsgrafiek.js).
 *
 * De pagina gebruikt de afgelopen 7 dagen. De RSS-feed geeft één bericht per
 * afgesloten week (maandag tot en met zondag), zodat een bericht na het
 * verschijnen niet meer verandert.
 */

export const DREMPEL = 2;

const DAG = 86400000;
const dagNr = (d) => Math.floor(Date.parse(`${d}T12:00:00Z`) / DAG);
const datumVan = (n) => new Date(n * DAG).toISOString().slice(0, 10);
export const dagenTerug = (datum, n) => datumVan(dagNr(datum) - n);

/** De prijs die op `datum` gold, of undefined als de reeks later begint. */
function prijsOp(reeks, datum) {
  let p;
  for (const [d, w] of reeks) { if (d > datum) break; p = w; }
  return p;
}

/**
 * Bewegingen tussen `van` en `tot` (beide als JJJJ-MM-DD; de prijs aan het
 * eind van die dag). `ids` beperkt tot de producten die op de site staan.
 * Geeft { gemeten, goedkoper, duurder, dalingen: [{ id, toen, nu, procent, winkel }] },
 * dalingen gesorteerd van groot naar klein.
 */
export function prijsdalingen(verloop, { van, tot, ids, drempel = DREMPEL } = {}) {
  const perWinkel = (verloop && verloop.winkels) || {};
  const toegestaan = ids ? new Set(ids) : null;
  let gemeten = 0, goedkoper = 0, duurder = 0;
  const dalingen = [];
  for (const [id, winkels] of Object.entries(perWinkel)) {
    if (toegestaan && !toegestaan.has(id)) continue;
    const paren = [];
    for (const [winkel, reeks] of Object.entries(winkels)) {
      if (!reeks.length || reeks[0][0] > van) continue;
      const toen = prijsOp(reeks, van);
      const nu = prijsOp(reeks, tot);
      if (typeof toen === "number" && typeof nu === "number") paren.push({ winkel, toen, nu });
    }
    if (!paren.length) continue;
    const toen = Math.min(...paren.map((p) => p.toen));
    const goedkoopste = paren.reduce((a, b) => (b.nu < a.nu ? b : a));
    const nu = goedkoopste.nu;
    gemeten++;
    const procent = Math.round(((toen - nu) / toen) * 1000) / 10;
    if (nu < toen) goedkoper++;
    else if (nu > toen) duurder++;
    if (procent >= drempel) dalingen.push({ id, toen, nu, procent, winkel: goedkoopste.winkel });
  }
  dalingen.sort((a, b) => b.procent - a.procent || a.id.localeCompare(b.id));
  return { van, tot, gemeten, goedkoper, duurder, dalingen };
}

/**
 * De laatste `aantal` afgesloten weken tot en met `tot`, nieuwste eerst.
 * Een week loopt van maandag tot en met zondag; `van` is de zondag ervoor,
 * want de vergelijking start bij de prijs van het eind van die dag.
 */
export function afgeslotenWeken(tot, aantal) {
  const n = dagNr(tot);
  // 1970-01-01 was een donderdag; dag 3 vanaf daar is zondag.
  const zondag = n - ((n - 3) % 7 + 7) % 7;
  const uit = [];
  for (let i = 0; i < aantal; i++) {
    const eind = zondag - 7 * i;
    uit.push({ van: datumVan(eind - 7), maandag: datumVan(eind - 6), tot: datumVan(eind), week: isoWeek(datumVan(eind)) });
  }
  return uit;
}

/** ISO-weeknummer als "2026-W49". */
export function isoWeek(datum) {
  const d = new Date(`${datum}T12:00:00Z`);
  const dag = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dag + 3);
  const jaar = d.getUTCFullYear();
  const eerste = new Date(Date.UTC(jaar, 0, 4, 12));
  const week = 1 + Math.round(((d - eerste) / DAG - 3 + ((eerste.getUTCDay() + 6) % 7)) / 7);
  return `${jaar}-W${String(week).padStart(2, "0")}`;
}

const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * RSS 2.0. `berichten` is een lijst van { guid, titel, link, datum, html }.
 * De datum van een bericht is de maandag na de week, 08:00 Nederlandse tijd
 * (07:00 UTC), het moment waarop het na de dagelijkse update vaststaat.
 */
export function rss({ titel, link, omschrijving, zelf, berichten }) {
  const rfc = (d) => new Date(`${d}T07:00:00Z`).toUTCString();
  const items = berichten.map((b) => `    <item>
      <title>${xml(b.titel)}</title>
      <link>${xml(b.link)}</link>
      <guid isPermaLink="false">${xml(b.guid)}</guid>
      <pubDate>${rfc(b.datum)}</pubDate>
      <description>${xml(b.html)}</description>
    </item>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(titel)}</title>
    <link>${xml(link)}</link>
    <description>${xml(omschrijving)}</description>
    <language>nl-nl</language>
    <atom:link href="${xml(zelf)}" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}
