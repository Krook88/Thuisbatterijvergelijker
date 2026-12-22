import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const vereis = createRequire(import.meta.url);
const D = vereis("../assets/dagscene.js");
const Dagmaat = vereis("../assets/dagmaat.js");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const eind = (met) => D.stand(D.EIND, met);

test("zonder batterij haalt het huis de dagbehoefte van dagmaat.js van het net", () => {
  // Iets meer: vlak na zonsopkomst en vlak voor zonsondergang levert de zon te weinig.
  assert.ok(Math.abs(eind(false).vanNet - Dagmaat.dagbehoefteVan(2900)) < 0.1, String(eind(false).vanNet));
});

test("met batterij scheelt het de inhoud van de batterij, niet meer", () => {
  assert.ok(Math.abs(eind(false).vanNet - eind(true).vanNet - D.BATTERIJ) < 0.05);
});

test("op elk moment klopt de balans en blijft de batterij binnen zijn grenzen", () => {
  for (const met of [true, false]) for (let u = D.BEGIN; u <= D.EIND; u += 0.25) {
    const s = D.stand(u, met);
    assert.ok(Math.abs(s.zon + s.net - s.huis - s.batterij) < 1e-9, `balans om ${u}`);
    assert.ok(s.inhoud > -1e-9 && s.inhoud < D.BATTERIJ + 1e-9, `inhoud om ${u}`);
    assert.ok(D.bijschrift(u, met).length > 10);
  }
});

test("de klok telt door na middernacht", () => {
  assert.equal(D.klok(9), "09:00");
  assert.equal(D.klok(23.95), "00:00");
  assert.equal(D.klok(33), "09:00");
});

test("de uitkomst zonder javascript staat goed in de pagina", () => {
  const k = (n) => n.toFixed(1).replace(".", ",");
  assert.ok(html.includes(`${k(eind(true).vanNet)} kWh van het net in plaats van ${k(eind(false).vanNet)} kWh`));
});
