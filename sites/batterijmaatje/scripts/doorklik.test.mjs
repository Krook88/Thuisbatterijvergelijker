/* Op 22 december 2026 stond op de statistiekenpagina alleen een lijst domeinen,
   met de drie sites door elkaar. Niet te zien was welke kliks iets opleverden. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const { registerVan, verrijk, registers } = createRequire(import.meta.url)("../api/_doorklik.js");
const lees = (n) => JSON.parse(readFileSync(new URL(`../${n}`, import.meta.url), "utf8"));
const bat = registerVan([lees("data/site/batterijen.json")], lees("data/leveranciers.json").leveranciers);
const klik = (domein, product = "", site = "bat") => ({ site, domein, product, pagina: "/", aantal: 1 });

test("een commissielink van bol.com telt als betaald, een gewone bol-link niet", () => {
  const [partner, gewoon, voltbaas] = verrijk([klik("partner.bol.com"), klik("bol.com"), klik("voltbaas.nl")], { bat });
  assert.deepEqual([partner.soort, partner.commissie], ["winkel", true]);
  assert.deepEqual([gewoon.soort, gewoon.commissie], ["winkel", false]);
  assert.deepEqual([voltbaas.soort, voltbaas.commissie], ["winkel", true]);
});
test("een overheidssite is geen winkel, een energieleverancier krijgt een eigen soort", () => {
  const [rvo, tibber] = verrijk([klik("rvo.nl"), klik("tibber.com")], { bat });
  assert.equal(rvo.soort, "overig");
  assert.equal(tibber.soort, "energie");
});
test("het product krijgt zijn volledige naam", () => {
  const p = lees("data/site/batterijen.json").batterijen[0];
  assert.equal(verrijk([klik("voltbaas.nl", p.id)], { bat })[0].naam, `${p.merk} ${p.model}`);
});
test("zonder de gegevens van een andere site blijven de kliks staan", async () => {
  const oud = process.cwd();
  process.chdir(new URL("..", import.meta.url).pathname);
  try {
    const reg = await registers(async () => { throw new Error("weg"); });
    const [k] = verrijk([klik("stralendgroen.nl", "trina-vertex-s", "zon")], reg);
    assert.deepEqual([k.naam, k.soort, k.commissie], ["Trina vertex s", "onbekend", false]);
  } finally { process.chdir(oud); }
});
