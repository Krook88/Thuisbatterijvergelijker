/**
 * Tests voor de tijdelijke winkelactie (aanbieding.actie; Kaart.actieHtml).
 * Een actie die blijft staan na de laatste dag belooft korting die er niet is.
 *
 * Draaien: npm test
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const Kaart = createRequire(import.meta.url)("../assets/kaart.js");

const A = {
  winkel: "Voltbaas", prijs_eur: 2495,
  actie: { tekst: "€250 korting: like de actiepost & reageer.", link_tekst: "actiepost", link: "https://voorbeeld.nl/p?a=1&b=2", tot: "2027-01-03" },
};

test("de actie staat er tot en met de laatste dag, en daarna niet meer", () => {
  assert.ok(Kaart.actieHtml(A, "2026-12-28"));
  assert.ok(Kaart.actieHtml(A, "2027-01-03"));
  assert.equal(Kaart.actieHtml(A, "2027-01-04"), "");
});

test("met een begindatum staat de actie er pas vanaf die dag", () => {
  const vanaf = { actie: { ...A.actie, van: "2027-01-01" } };
  assert.equal(Kaart.actieHtml(vanaf, "2026-12-31"), "");
  assert.ok(Kaart.actieHtml(vanaf, "2027-01-01"));
  assert.equal(Kaart.actieHtml(vanaf, "2027-01-04"), "");
});

test("de dag wisselt om middernacht Nederlandse tijd, niet UTC", () => {
  assert.equal(Kaart.vandaagNL(new Date("2027-01-03T22:59:00Z")), "2027-01-03");
  assert.equal(Kaart.vandaagNL(new Date("2027-01-03T23:00:00Z")), "2027-01-04");
});

test("het woord link_tekst wordt de link, de rest is gewone tekst", () => {
  assert.equal(
    Kaart.actieHtml(A, "2026-12-28"),
    '€250 korting: like de <a href="https://voorbeeld.nl/p?a=1&amp;b=2" target="_blank" rel="nofollow noopener">actiepost</a> &amp; reageer.',
  );
});

test("zonder einddatum of zonder actie komt er niets", () => {
  assert.equal(Kaart.actieHtml({ actie: { tekst: "Korting" } }, "2026-12-28"), "");
  assert.equal(Kaart.actieHtml({ winkel: "Voltbaas" }, "2026-12-28"), "");
});

test("een actie verandert de volgorde op prijs niet", () => {
  const lijst = [A, { winkel: "Marstek", prijs_eur: 2499 }, { winkel: "Buddy", prijs_eur: 2399 }];
  assert.deepEqual(Kaart.opPrijs(lijst).map((a) => a.winkel), ["Buddy", "Voltbaas", "Marstek"]);
});
