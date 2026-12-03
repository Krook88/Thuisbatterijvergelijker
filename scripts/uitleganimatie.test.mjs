/**
 * Proeven voor de uitleganimaties (kern/assets/uitleganimatie.js).
 *
 * Drie dingen die stil mis kunnen gaan:
 *  - een getal in een animatie wijkt af van de rekenmodule;
 *  - een pagina toont een animatie op een site die er niet in de config staat;
 *  - de snippet op een pagina loopt achter op de definitie.
 * En de spelregels uit het storyboard: elke stap minstens 4 seconden, hooguit
 * twee zinnen, geen lang streepje.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { definities, snippet } from "./animatie-html.mjs";

const require = createRequire(import.meta.url);
const WORTEL = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITES = join(WORTEL, "sites");
const rekenkern = require(join(SITES, "batterijmaatje", "assets", "rekenkern.js"));
const opPad = (o, p) => p.split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);

const DEFS = definities();

function htmlIn(map, uit = []) {
  for (const naam of readdirSync(map)) {
    if (naam === "node_modules" || naam.startsWith(".")) continue;
    const pad = join(map, naam);
    if (statSync(pad).isDirectory()) htmlIn(pad, uit);
    else if (naam.endsWith(".html")) uit.push(pad);
  }
  return uit;
}

test("er is minstens één animatie", () => {
  assert.ok(DEFS.length > 0);
});

for (const def of DEFS) {
  test(`${def.id}: getallen gelijk aan de rekenkern`, () => {
    for (const [naam, g] of Object.entries(def.getallen || {})) {
      assert.equal(opPad(rekenkern, g.uit), g.terugval, `${naam} (${g.uit}) wijkt af van de rekenkern`);
    }
  });

  test(`${def.id}: stappen volgen de spelregels`, () => {
    for (const [i, s] of def.stappen.entries()) {
      assert.ok(s.duur >= 4, `stap ${i + 1} duurt korter dan 4 seconden`);
      const zinnen = s.tekst.split(/(?<=[.!?])\s+(?=[A-Z'])/).filter(Boolean);
      assert.ok(zinnen.length <= 2, `stap ${i + 1} heeft meer dan twee zinnen`);
      assert.ok(!/[—]/.test(s.tekst), `stap ${i + 1} heeft een lang streepje`);
      for (const m of s.tekst.matchAll(/\{(\w+):\w+\}/g)) assert.ok(m[1] in def.getallen, `stap ${i + 1}: onbekend getal ${m[1]}`);
    }
    assert.ok(Array.isArray(def.sites) && def.sites.length, "sites ontbreekt");
  });
}

test("pagina's: alleen op toegestane sites, met de actuele snippet", () => {
  const perId = Object.fromEntries(DEFS.map((d) => [d.id, d]));
  for (const site of readdirSync(SITES)) {
    for (const pad of htmlIn(join(SITES, site))) {
      const html = readFileSync(pad, "utf8");
      for (const m of html.matchAll(/<figure class="uitleganimatie" data-animatie="([^"]+)"[\s\S]*?<\/figure>/g)) {
        const def = perId[m[1]];
        assert.ok(def, `${pad}: onbekende animatie ${m[1]}`);
        assert.ok(def.sites.includes(site), `${pad}: ${def.id} mag niet op ${site}`);
        assert.equal(m[0], snippet(def), `${pad}: snippet van ${def.id} is verouderd; maak hem opnieuw met node scripts/animatie-html.mjs ${def.id}`);
        assert.match(html, /assets\/uitleganimatie\.js\?v=/, `${pad}: uitleganimatie.js wordt niet geladen`);
      }
    }
  }
});
