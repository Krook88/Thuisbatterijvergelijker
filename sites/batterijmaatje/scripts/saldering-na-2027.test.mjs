import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { salderingVolgensDatum, WISSELS } from "./saldering-na-2027.mjs";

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
