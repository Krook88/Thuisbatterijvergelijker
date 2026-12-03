/**
 * Proeven voor de uitleganimaties (kern/assets/uitleganimatie.js).
 *
 * Dingen die stil mis kunnen gaan:
 *  - een getal in een animatie wijkt af van de rekenmodule, of van de pagina
 *    waar het met de hand staat (rekenvoorbeeld, voorbeelddag, storingen);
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
import vm from "node:vm";
import { definities, snippet, vorm, getallenData, waarden } from "./animatie-html.mjs";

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
  test(`${def.id}: getallen gelijk aan hun bron`, () => {
    const data = getallenData();
    const g = waarden(def);
    for (const [naam, s] of Object.entries(def.getallen || {})) {
      const soorten = ["uit", "som", "data", "van"].filter((k) => k in s);
      assert.equal(soorten.length, 1, `${naam}: geef precies één bron (uit, som, data of van)`);
      if ("uit" in s) assert.equal(opPad(rekenkern, s.uit), s.terugval, `${naam} (${s.uit}) wijkt af van de rekenkern`);
      if ("som" in s) assert.equal(s.som(rekenkern), s.terugval, `${naam}: som over de rekenkern geeft iets anders dan de terugval`);
      if ("data" in s) {
        const w = opPad(data, s.data);
        assert.ok(typeof w === "number" || (Array.isArray(w) && w.every((x) => typeof x === "number")), `${naam}: ${s.data} staat niet in data/animatie-getallen.json`);
      }
      assert.ok(g[naam] != null && (typeof g[naam] !== "number" || isFinite(g[naam])), `${naam}: geen waarde`);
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

test("speler en snippet schrijven getallen hetzelfde", () => {
  const ctx = { window: { matchMedia: () => ({ matches: false }) }, self: {} };
  vm.runInNewContext(readFileSync(join(WORTEL, "kern", "assets", "uitleganimatie-speler.js"), "utf8"), ctx);
  const spelerVorm = ctx.self.UitleganimatieSpeler.vorm;
  for (const w of [0.3, 0.01, 0.05, 1299, 2900, -26.28, 5.56, 0.7, 6.3, 15.27, 432.5])
    for (const soort of ["cent", "centwoord", "euro", "euroheel", "heel", "komma", "procent", "omlaag", "kaal"])
      assert.equal(spelerVorm(w, soort), vorm(w, soort), `${w} als ${soort}`);
});

/* Getallen die met de hand op een pagina staan, staan ook in
   data/animatie-getallen.json. Verandert de pagina, dan moet de lijst mee. */
test("animatie-getallen.json klopt met de pagina's", () => {
  const d = getallenData();
  const lees = (n) => readFileSync(join(SITES, "batterijmaatje", n), "utf8").replace(/\u00a0/g, " ");
  const rm = lees("rekenmodule.html");
  const r = d.rekenvoorbeeld;
  assert.match(rm, new RegExp(`${vorm(r.capaciteit, "komma")} kWh voor ${vorm(r.prijs, "euroheel")}`), "rekenvoorbeeld: prijs of capaciteit");
  assert.match(rm, new RegExp(`Totale besparing</td><td class="bedrag">≈ € ${r.besparing}<`), "rekenvoorbeeld: besparing");
  assert.match(rm, new RegExp(`ongeveer ${r.tvtLaag} tot ${r.tvtHoog} jaar</b>, met ${vorm(r.tvtMidden, "komma")} jaar`), "rekenvoorbeeld: terugverdientijd");
  /* En het rekenvoorbeeld zelf volgt de rekenkern: verandert daar een
     standaard, dan moeten pagina en json mee. */
  const invoer = { contract: "dynamisch", investering: r.prijs, capaciteit: r.capaciteit };
  const uit = rekenkern.bereken(invoer), band = rekenkern.bandbreedte(invoer);
  assert.equal(Math.round(uit.totaal), r.besparing, "rekenvoorbeeld: besparing wijkt af van de rekenkern");
  assert.equal(Math.round(uit.terugverdientijd * 10) / 10, r.tvtMidden, "rekenvoorbeeld: middenscenario wijkt af van de rekenkern");
  assert.equal(Math.round(band.laag), r.tvtLaag, "rekenvoorbeeld: vroegste terugverdientijd wijkt af");
  assert.equal(Math.round(band.hoog), r.tvtHoog, "rekenvoorbeeld: laatste terugverdientijd wijkt af");
  const ui = lees("uitleg.html");
  d.voorbeelddag.prijzen.forEach((p, u) => {
    const uur = (x) => String(x).padStart(2, "0") + ":00";
    assert.ok(ui.includes(`${uur(u)} – ${uur(u + 1)}: ${vorm(p, "euro")} per kWh`), `voorbeelddag ${u} uur wijkt af van uitleg.html`);
  });
  assert.ok(ui.includes(`zo'n ${d.storing.minutenPerJaar} minuten zonder stroom`), "storingsminuten wijken af van uitleg.html");
  const kost = lees("wat-kost-een-thuisbatterij.html");
  const v = d.vergelijker;
  assert.ok(kost.includes(`Met stekker: ${vorm(v.stekkerCompleetVan, "euroheel")} tot ${vorm(v.stekkerCompleetTot, "euroheel")} compleet`), "stekkerprijzen wijken af van wat-kost-een-thuisbatterij.html");
  assert.ok(kost.includes(`Met installateur: ${vorm(v.vastCompleetVan, "euroheel")} tot ${vorm(v.vastCompleetTot, "euroheel")} compleet`), "installateursprijzen wijken af");
});
