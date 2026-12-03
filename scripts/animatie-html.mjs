#!/usr/bin/env node
/**
 * Maakt de HTML die een uitleganimatie op een pagina zet.
 *
 *   node scripts/animatie-html.mjs salderen-2027
 *
 * Plak de uitvoer op de plek uit het storyboard, en zet in de <head>
 * <script src="assets/uitleganimatie.js?v=..." defer></script> erbij.
 *
 * Wat hier uitkomt, is ook wat een zoekmachine en een bezoeker zonder
 * javascript lezen: de bronregel en de tekstversie, met de getallen zoals ze
 * nu in de rekenkern staan. scripts/uitleganimatie.test.mjs houdt elke
 * pagina tegen deze uitvoer, zodat een snippet niet stilletjes veroudert.
 */
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const WORTEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const KERN = join(WORTEL, "kern", "assets");

export function definities() {
  return readdirSync(KERN)
    .filter((n) => /^animatie-.+\.js$/.test(n))
    .map((n) => require(join(KERN, n)));
}

export function definitie(id) {
  return require(join(KERN, `animatie-${id}.js`));
}

const TELWOORD = ["nul", "een", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien"];
const MIN = "\u2212";
const duizend = (n) => String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
/* Dezelfde vormen staan in kern/assets/uitleganimatie-speler.js; de proef
   houdt die twee gelijk. */
export function vorm(w, soort) {
  const cent = Math.round(w * 100);
  if (soort === "cent") return String(cent);
  if (soort === "centwoord") return TELWOORD[cent] || String(cent);
  if (soort === "euro") return "€ " + w.toFixed(2).replace(".", ",");
  if (soort === "euroheel") return (w < 0 ? MIN + " " : "") + "€ " + duizend(Math.round(w));
  if (soort === "heel") return (w < 0 ? MIN : "") + duizend(Math.round(w));
  if (soort === "komma") return w.toFixed(1).replace(".", ",");
  if (soort === "procent") return String(Math.round(w * 100));
  if (soort === "omlaag") return String(Math.floor(w));
  return String(w).replace(".", ",");
}

/* ------------------------------------------------------------ getallen
   Vier soorten bron, zie docs/uitleganimaties.md:
     uit:  pad in de rekenkern            (met terugval)
     som:  functie over de rekenkern      (met terugval)
     data: pad in data/animatie-getallen.json van batterijmaatje; de snippet zet
           de waarde op de figure (data-getallen), de speler leest hem daar
     van:  functie over de andere getallen van dezelfde animatie */
export const rekenkern = require(join(WORTEL, "sites", "batterijmaatje", "assets", "rekenkern.js"));
export const GETALLEN_BESTAND = join(WORTEL, "sites", "batterijmaatje", "data", "animatie-getallen.json");
export const getallenData = () => JSON.parse(readFileSync(GETALLEN_BESTAND, "utf8"));
const opPad = (o, p) => p.split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);

/* Wat de animatie nu laat zien. Met kern = null de terugval, zoals de speler
   die gebruikt als de rekenkern niet laadt. */
export function waarden(def, data = getallenData(), kern = rekenkern) {
  const g = {};
  const specs = Object.entries(def.getallen || {});
  for (const [n, s] of specs) {
    if ("uit" in s) g[n] = kern ? opPad(kern, s.uit) : s.terugval;
    else if ("som" in s) g[n] = kern ? s.som(kern) : s.terugval;
    else if ("data" in s) g[n] = opPad(data, s.data);
  }
  for (const [n, s] of specs) if ("van" in s) g[n] = s.van(g);
  return g;
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* {naam:vorm} wordt een span die de speler later bijwerkt. */
function metGetallen(tekst, def, g) {
  return tekst.replace(/\{(\w+):(\w+)\}/g, (_, n, s) => {
    if (!(n in g) || g[n] == null) throw new Error(`${def.id}: onbekend getal ${n}`);
    return `<span data-getal="${n}" data-vorm="${s}">${vorm(g[n], s)}</span>`;
  });
}

export function snippet(def, g = waarden(def)) {
  const uitData = Object.entries(def.getallen || {}).filter(([, s]) => "data" in s).map(([n]) => [n, g[n]]);
  const attr = uitData.length ? ` data-getallen="${esc(JSON.stringify(Object.fromEntries(uitData))).replace(/"/g, "&quot;")}"` : "";
  return [
    `<figure class="uitleganimatie" data-animatie="${def.id}"${attr} aria-label="Animatie: ${esc(def.titel)}">`,
    `    <div class="ua-houder"><p class="ua-zonderjs">Hier staat een korte animatie. Zonder javascript lees je hem hieronder als tekst.</p></div>`,
    `    <p class="ua-bron">${metGetallen(def.bron, def, g)}</p>`,
    `    <details class="ua-tekstversie"><summary>Lees als tekst</summary><p>${metGetallen(esc(def.tekstversie), def, g)}</p></details>`,
    `  </figure>`,
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const id = process.argv[2];
  if (!id) {
    console.error("Gebruik: node scripts/animatie-html.mjs <id>\nBeschikbaar: " + definities().map((d) => d.id).join(", "));
    process.exit(1);
  }
  console.log(snippet(definitie(id)));
}
