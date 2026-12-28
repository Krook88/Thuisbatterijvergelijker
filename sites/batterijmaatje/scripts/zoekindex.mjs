/**
 * De index achter het vergrootglas in de kop (assets/zoek.js), en de knop zelf
 * op elke pagina.
 *
 * Alles komt uit wat er al staat: de batterijen uit de gegevens, de pagina's
 * uit hun eigen h1 en omschrijving, de hoofdstukken uit uitleg.html en
 * thuisbatterij-slim-laden.html, en de begrippen uit woordenlijst.html. Een nieuwe pagina is dus vanzelf te vinden.
 *
 * Eén item: s = soort (b batterij, p pagina, w woord, v vergelijking),
 * t = titel, u = adres, x = de regel eronder, w = extra zoekwoorden die niet
 * getoond worden.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { htmlBestanden } from "./statistiek.mjs";
import { indexeerbarePaginas, kruimelNaam } from "./kruimelpad.mjs";

const ONTSNAP = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
export const kaal = (html) => html.replace(/<[^>]*>/g, "").replace(/&[a-z#0-9]+;/g, (m) => ONTSNAP[m] ?? m).replace(/\s+/g, " ").trim();
const kort = (s, max = 90) => (s.length <= max ? s : `${s.slice(0, s.lastIndexOf(" ", max)).replace(/[,.;:]$/, "")}…`);

/* Woorden waar mensen op zoeken en die zelden in een titel staan. Een pagina
   krijgt er een mee als de tekst het vaker noemt; één losse vermelding is geen
   antwoord op een vraag. */
const TREFWOORDEN = ["garantie", "levensduur", "warmtepomp", "installatie", "elektrische auto", "laadpaal", "geluid", "verzekering", "winter", "buiten", "rendement", "omvormer", "subsidie", "budget"];
export function trefwoorden(html, minstens) {
  const tekst = kaal(html.replace(/<(script|style|header|footer)[\s\S]*?<\/\1>/g, " ")).toLowerCase();
  return TREFWOORDEN.filter((w) => tekst.split(w).length > minstens).join(" ");
}

/** De hoofdstukken en begrippen van een uitlegpagina. */
export function uitlegItems(html, bestand = "uitleg.html") {
  const items = [];
  for (const [, id, kop, na] of html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>([\s\S]*?)(?=<h2|$)/g)) {
    if (id === "markt-kop" || id === "verder") continue;
    const alinea = na.match(/<p(?: [^>]*)?>([\s\S]*?)<\/p>/);
    items.push({ s: "p", t: kaal(kop), u: `${bestand}#${id}`, ...(alinea && kaal(alinea[1]).length > 20 ? { x: kort(kaal(alinea[1])) } : {}), ...(trefwoorden(na, 2) ? { w: trefwoorden(na, 2) } : {}) });
  }
  for (const [, id, dt, dd] of html.matchAll(/<div class="woord" id="([^"]+)"><dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd>/g)) {
    items.push({ s: "w", t: kaal(dt), u: `${bestand}#${id}`, x: kort(kaal(dd)) });
  }
  return items;
}

/** De index voor de hele site. `batterijItems` levert de generator aan. */
export function bouwIndex(root, batterijItems) {
  const paginas = [];
  for (const rel of indexeerbarePaginas(root).sort()) {
    if (rel.startsWith("batterij/")) continue;
    const html = readFileSync(resolve(root, rel), "utf8");
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    if (!h1) continue;
    const omschrijving = html.match(/<meta name="description" content="([^"]*)"/);
    const vs = rel.startsWith("vergelijk/");
    // De naam in het menu en het kruimelpad zegt soms iets wat de h1 niet zegt
    // ("Regels en subsidies"), en daar zoeken mensen op.
    const naam = kruimelNaam(rel, html);
    // De voorpagina en de vergelijkingen noemen alles; daar zegt een trefwoord niets.
    const extra = [naam !== kaal(h1[1]) ? naam : "", vs || rel === "index.html" ? "" : trefwoorden(html, 3)].filter(Boolean).join(" ");
    paginas.push({
      s: vs ? "v" : "p", t: kaal(h1[1]), u: rel === "index.html" ? "" : rel,
      ...(omschrijving && !vs ? { x: kort(kaal(omschrijving[1])) } : {}),
      ...(extra ? { w: extra } : {}),
    });
  }
  return [...batterijItems, ...paginas, ...["uitleg.html", "thuisbatterij-slim-laden.html", "woordenlijst.html"].flatMap((f) => uitlegItems(readFileSync(resolve(root, f), "utf8"), f))];
}

export function schrijfIndex(root, batterijItems) {
  const index = bouwIndex(root, batterijItems);
  writeFileSync(resolve(root, "data/zoekindex.json"), `[\n${index.map((i) => JSON.stringify(i)).join(",\n")}\n]\n`, "utf8");
  return index.length;
}

const LOEP = '<svg class="icoon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>';
const KNOP = `<button class="zoek-knop" type="button" aria-haspopup="dialog" aria-label="Zoeken">${LOEP}</button>`;

/** Zet de knop en het script in één pagina. Verandert niets als ze er al staan. */
export function metZoek(html, versie) {
  let uit = html;
  if (!uit.includes('class="zoek-knop"')) uit = uit.replace('<button class="menu-knop"', () => `${KNOP}\n    <button class="menu-knop"`);
  if (uit.includes('class="zoek-knop"') && !/assets\/zoek\.js\?v=/.test(uit)) {
    uit = uit.replace("</head>", `  <script defer src="/assets/zoek.js?v=${versie}"></script>\n</head>`);
  }
  return uit;
}

export function zetZoekOveral(root, versie) {
  let aangepast = 0;
  for (const pad of htmlBestanden(root)) {
    const oud = readFileSync(pad, "utf8");
    const nieuw = metZoek(oud, versie);
    if (nieuw !== oud) { writeFileSync(pad, nieuw, "utf8"); aangepast++; }
  }
  return aangepast;
}
