import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { salderingVolgensDatum, WISSELS, WISSELS_PER_PAGINA } from "./saldering-na-2027.mjs";

const pagina = readFileSync(new URL("../saldering-stopt.html", import.meta.url), "utf8");

test("voor de overgang blijft de pagina gelijk", () => {
  assert.equal(salderingVolgensDatum(pagina, "2026-12-31"), pagina);
});
test("elke oude zin staat nu op de pagina, zodat de wissel straks iets vindt", () => {
  const huidig = salderingVolgensDatum(pagina, "2026-12-31");
  const missend = WISSELS.filter(([oud, nieuw]) => !huidig.includes(oud) && !huidig.includes(nieuw)).map(([oud]) => oud);
  assert.deepEqual(missend, []);
});
test("op 1 januari 2027 staat er geen tegenwoordige tijd meer", () => {
  const na = salderingVolgensDatum(pagina, "2027-01-01");
  assert.match(na, /<title>Saldering is gestopt/);
  assert.doesNotMatch(na, /stopt de salderingsregeling|mag je teruggeleverde stroom nog/);
});
test("tweede keer draaien verandert niets", () => {
  const na = salderingVolgensDatum(pagina, "2027-01-02");
  assert.equal(salderingVolgensDatum(na, "2027-01-03"), na);
});
test("een met de hand herschreven zin geeft een fout", () => {
  assert.throws(() => salderingVolgensDatum("<p>iets anders</p>", "2027-01-01", [["oud", "nieuw"]]), /oud/);
});

for (const [bestand, wissels] of Object.entries(WISSELS_PER_PAGINA)) {
  test(`${bestand}: elke wissel vindt zijn zin en laat na 1 januari geen oude staan`, () => {
    const html = readFileSync(new URL(`../${bestand}`, import.meta.url), "utf8");
    const na = salderingVolgensDatum(html, "2027-01-01", wissels, bestand);
    assert.deepEqual(wissels.filter(([oud]) => na.includes(oud)).map(([oud]) => oud), []);
    assert.equal(salderingVolgensDatum(na, "2027-01-02", wissels, bestand), na);
  });
}
