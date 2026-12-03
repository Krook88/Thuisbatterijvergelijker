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
import { readdirSync } from "node:fs";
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
export function vorm(w, soort) {
  const cent = Math.round(w * 100);
  if (soort === "cent") return String(cent);
  if (soort === "centwoord") return TELWOORD[cent] || String(cent);
  if (soort === "euro") return "€ " + w.toFixed(2).replace(".", ",");
  return String(w).replace(".", ",");
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* {naam:vorm} wordt een span die de speler later bijwerkt. */
function metGetallen(tekst, def) {
  return tekst.replace(/\{(\w+):(\w+)\}/g, (_, n, s) => {
    const g = def.getallen[n];
    if (!g) throw new Error(`${def.id}: onbekend getal ${n}`);
    return `<span data-getal="${n}" data-vorm="${s}">${vorm(g.terugval, s)}</span>`;
  });
}

export function snippet(def) {
  return [
    `<figure class="uitleganimatie" data-animatie="${def.id}" aria-label="Animatie: ${esc(def.titel)}">`,
    `    <div class="ua-houder"><p class="ua-zonderjs">Hier staat een korte animatie. Zonder javascript lees je hem hieronder als tekst.</p></div>`,
    `    <p class="ua-bron">${metGetallen(def.bron, def)}</p>`,
    `    <details class="ua-tekstversie"><summary>Lees als tekst</summary><p>${metGetallen(esc(def.tekstversie), def)}</p></details>`,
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
