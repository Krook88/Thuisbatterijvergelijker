import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { opDatum, WISSELS_PER_PAGINA } from "./na-2026.mjs";

for (const [bestand, wissels] of Object.entries(WISSELS_PER_PAGINA)) {
  const html = readFileSync(new URL(`../${bestand}`, import.meta.url), "utf8");
  test(`${bestand}: blijft gelijk tot en met 31 december`, () => {
    assert.equal(opDatum(html, "2026-12-31", bestand), html);
  });
  test(`${bestand}: op 1 januari staat geen oude zin er nog, en daarna verandert er niets meer`, () => {
    const na = opDatum(html, "2027-01-01", bestand);
    assert.deepEqual(wissels.filter(([oud]) => na.includes(oud)).map(([oud]) => oud), []);
    assert.equal(opDatum(na, "2027-01-02", bestand), na);
    assert.doesNotMatch(na, /salderingsregeling (definitief )?stopt|mag je (dus )?nog volledig salderen|<b>Subsidie daalt|Teken uiterlijk 31/);
  });
}
test("een met de hand herschreven zin geeft een fout", () => {
  assert.throws(() => opDatum("<p>iets anders</p>", "2027-01-01", "rekenmodule.html"), /geen van beide vormen/);
});
