import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isde2027 } from "./isde-tarief.mjs";

test("het rekenvoorbeeld van RVO komt uit, zonder de slimme bonus", () => {
  assert.equal(isde2027(2125, 4), 1955 - 200);
  assert.equal(isde2027(1925, 4), 1505);
});
test("een bedrag van 2027 blijft staan", () => {
  for (const b of [1505, 1755, 1705, 1955]) assert.equal(isde2027(b, 4), b);
});
test("een bedrag buiten de opbouw geeft een fout, een ontbrekend bedrag niet", () => {
  assert.throws(() => isde2027(2000, 4), /past niet/);
  assert.equal(isde2027(null, 4), null);
});
test("elke pomp en elke maat op de site staat op het tarief van 2027", () => {
  const { warmtepompen } = JSON.parse(readFileSync(new URL("../data/warmtepompen.json", import.meta.url)));
  for (const w of warmtepompen) {
    assert.equal(isde2027(w.isde_indicatie_eur, w.vermogen_kw), w.isde_indicatie_eur, w.id);
    for (const v of w.varianten || []) assert.equal(isde2027(v.isde_eur, v.vermogen_kw), v.isde_eur, `${w.id} ${v.meldcode}`);
  }
});
