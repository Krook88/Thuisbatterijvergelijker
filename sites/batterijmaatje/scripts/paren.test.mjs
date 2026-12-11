import { test } from "node:test";
import assert from "node:assert/strict";
import { paarBezwaar, kiesParen, verschillen } from "./paren.mjs";

const h = {
  perKwh: (b) => b.p,
  koppelScore: (b) => b.k,
  koppelBekend: (b) => b.k != null,
  nood: (b) => b.n,
};
const bat = (id, extra = {}) => ({ id, type: "plug-in", fase: "1-fase", capaciteit_kwh: 5, capaciteit_soort: "bruikbaar", p: 300, k: 4, n: "ja", ...extra });

test("een zinvol paar mag", () => {
  assert.equal(paarBezwaar(bat("a"), bat("b", { p: 400 }), h), null);
});
test("ander type, andere fase en te grote maat vallen af", () => {
  assert.equal(paarBezwaar(bat("a"), bat("b", { type: "hybride", p: 400 }), h), "ander type");
  assert.equal(paarBezwaar(bat("a"), bat("b", { fase: "3-fase", p: 400 }), h), "andere aansluiting");
  assert.equal(paarBezwaar(bat("a", { fase: "beide" }), bat("b", { fase: "3-fase", p: 400 }), h), null);
  assert.equal(paarBezwaar(bat("a"), bat("b", { capaciteit_kwh: 7, p: 400 }), h), "capaciteit te verschillend");
});
test("bruto naast bruikbaar of een onbekende maat valt af", () => {
  assert.equal(paarBezwaar(bat("a"), bat("b", { capaciteit_soort: "nominaal", p: 400 }), h), "capaciteit anders gemeten");
  assert.equal(paarBezwaar(bat("a", { capaciteit_soort: "onbekend" }), bat("b", { capaciteit_soort: "onbekend", p: 400 }), h), "capaciteit anders gemeten");
});
test("te weinig gegevens valt af", () => {
  assert.equal(paarBezwaar(bat("a"), bat("b", { p: null }), h), "geen actuele prijs");
  assert.equal(paarBezwaar(bat("a"), bat("b", { n: "onbekend", p: 400 }), h), "noodstroom onbekend");
  assert.equal(paarBezwaar(bat("a"), bat("b", { k: null, p: 400 }), h), "Koppel-score onvolledig");
});
test("zonder verschil geen pagina", () => {
  assert.equal(paarBezwaar(bat("a"), bat("b", { p: 320 }), h), "geen verschil dat het vermelden waard is");
  assert.deepEqual(verschillen(bat("a"), bat("b", { p: 400, k: 2 }), h), ["prijs per kWh", "Koppel-score"]);
});
test("hooguit drie per batterij, bestaande tellen mee en komen niet terug", () => {
  const lijst = [bat("a"), ...["b", "c", "d", "e"].map((id, i) => bat(id, { p: 400 + i * 50 }))];
  const nieuw = kiesParen(lijst, [{ a: "b", b: "a" }], h);
  assert.ok(!nieuw.some((p) => [p.a, p.b].sort().join() === "a,b"));
  const vanA = nieuw.filter((p) => p.a === "a" || p.b === "a").length;
  assert.equal(vanA, 2);
});
test("de goedkoopste per kWh staat voorop, en elke run kiest hetzelfde", () => {
  const lijst = [bat("x", { p: 500 }), bat("y", { p: 300 })];
  assert.deepEqual(kiesParen(lijst, [], h), [{ a: "y", b: "x" }]);
  assert.deepEqual(kiesParen(lijst, [], h), kiesParen([...lijst].reverse(), [], h));
});
