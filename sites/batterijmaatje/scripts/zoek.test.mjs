import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const vereis = createRequire(import.meta.url);
const Zoek = vereis("../assets/zoek.js");
const Kaart = vereis("../assets/kaart.js");
const lees = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const index = lees("../data/zoekindex.json");
const { batterijen } = lees("../data/site/batterijen.json");
const eerste = (v) => (Zoek.zoek(index, v)[0] || {}).u;

test("zoektermen die eerst niets opleverden", () => {
  for (const v of ["Venus E3", "venus e 3", "marstek venus e 3.0"]) assert.equal(eerste(v), "batterij/marstek-venus-e-3.html", v);
  assert.match(eerste("marstec"), /marstek/);
  assert.match(eerste("saldering"), /saldering-stopt|#salder/);
  const nood = Zoek.zoek(index, "noodstroom").map((i) => i.u);
  assert.ok(nood.includes("woordenlijst.html#noodstroom") && nood.includes("?noodstroom=1#vergelijker"));
  assert.equal(eerste("zonder zonnepanelen"), "thuisbatterij-zonder-zonnepanelen.html");
  for (const v of ["thuisaccu", "wat kost een thuisbatterij", "subsidie", "brandveiligheid", "home assistant", "powerwall"]) assert.ok(eerste(v), v);
});

test("hele vragen en andere woorden leveren iets passends op", () => {
  for (const v of ["einde salderingsregeling", "loont een batterij na de salderingsregeling"]) assert.equal(eerste(v), "saldering-stopt.html", v);
  assert.equal(eerste("welke batterij past bij mij"), "advies.html");
  assert.equal(eerste("marstek venus e3 prijs"), "batterij/marstek-venus-e-3.html");
  assert.match(eerste("mastrek"), /marstek/);
  assert.match(eerste("marstek 5 kwh"), /batterij\/marstek-venus-e/);
  assert.match(eerste("marstek vs sessy"), /^vergelijk\//);
  assert.match(eerste("veiligheid"), /#veilig/);
  // Eerst de uitleg van het woord, dan de batterijen die erop passen.
  assert.deepEqual(Zoek.zoek(index, "driefase").slice(0, 2).map((i) => i.u), ["woordenlijst.html#fase", "aansluiting/3-fase.html"]);
  assert.match(eerste("ha"), /[?]ha=1|home-assistant/);
  for (const v of ["goedkoopste", "garantie", "levensduur", "installatie", "warmtepomp", "marstek vs zendure"]) assert.ok(eerste(v), v);
});

test("onzin levert niets op, en een lege vraag ook niet", () => {
  for (const v of ["qqqxyz", "constructor", ""]) assert.deepEqual(Zoek.zoek(index, v), [], v);
});

test("een typefout telt pas als er letterlijk niets is", () => {
  const lijst = ["Marstek Venus", "Marstec Kopie"];
  assert.deepEqual(Zoek.filter("marstek", lijst, (x) => x), ["Marstek Venus"]);
  assert.deepEqual(Zoek.filter("marstrk", lijst, (x) => x), ["Marstek Venus"]);
});

test("invoer wordt ontsnapt in de melding", () => {
  assert.ok(!Zoek.resultaatHtml(index, "<img src=x>zzzz").includes("<img"));
});

test("elke batterij in de lijst staat in de index", () => {
  const paden = new Set(index.map((i) => i.u));
  for (const b of batterijen) assert.ok(paden.has(`batterij/${b.id}.html`), b.id);
});

test("omvormer apart alleen waar de prijs een losse batterij is", () => {
  const apart = (s) => Kaart.omvormerApart({ prijs_omvat: s });
  assert.ok(apart("incl. btw; losse batterijmodule, hybride omvormer en installatie apart"));
  assert.ok(apart("alleen batterij; excl. hybride omvormer en installatie"));
  assert.ok(!apart("excl. btw, incl. geïntegreerde 8 kW hybride omvormer, via Frank Energie incl. installatie"));
  assert.ok(!apart("compleet pakket: hybride omvormer plus 10 kWh batterij, excl. installatie"));
  assert.ok(!apart("incl. btw, omvormer én installatie: compleet gebruiksklaar"));
  assert.ok(!apart(undefined));
});
