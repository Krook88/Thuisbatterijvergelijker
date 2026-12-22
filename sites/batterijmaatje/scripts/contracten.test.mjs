import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const vereis = createRequire(import.meta.url);
const C = vereis("../assets/contracten.js");
const lees = (n) => readFileSync(new URL(`../${n}`, import.meta.url), "utf8");
const lijst = JSON.parse(lees("data/leveranciers.json")).leveranciers.filter((l) => l.contract === "dynamisch");
const bijId = (id) => lijst.find((l) => l.id === id).dynamisch;

test("elke dynamische leverancier heeft contractgegevens met bron en peildatum", () => {
  for (const l of lijst) {
    assert.match(l.dynamisch?.bron || "", /^https:\/\//, l.id);
    assert.match(l.dynamisch.afsluit_url || "", /^https:\/\//, l.id);
    assert.match(l.dynamisch.peildatum, /^\d{4}-\d{2}$/, l.id);
  }
});
test("vast bedrag plus opslag min de toeslag bij terugleveren", () => {
  const d = { vaste_kosten_maand: 5, opslag_per_kwh: 0.02, teruglever_plus_per_kwh: 0.01, teruglever_plus_max_kwh: 1000 };
  assert.equal(C.jaarkosten(d, 2000, 500), 60 + 40 - 5);
  assert.equal(C.jaarkosten(d, 2000, 5000), 60 + 40 - 10, "boven het maximum telt de toeslag niet verder");
});
test("ANWB rekent een lagere opslag als je niets teruglevert", () => {
  assert.equal(Math.round(C.jaarkosten(bijId("anwb"), 1000, 0)), 117);
  assert.equal(Math.round(C.jaarkosten(bijId("anwb"), 1000, 1)), 119);
});
test("een onbekend tarief geeft geen bedrag en staat onderaan", () => {
  const met = [{ id: "x", naam: "Aap", dynamisch: { vaste_kosten_maand: null, opslag_per_kwh: null, teruglever_plus_per_kwh: null } }, ...lijst];
  const laatste = C.rangschik(met, 2500, 2000).at(-1);
  assert.deepEqual([laatste.l.id, laatste.kosten], ["x", null]);
  assert.equal(C.verschil(null, C.rangschik(met, 2500, 2000)), "tarief niet gevonden");
});
/* De kaart van ANWB toonde € 0,017 terwijl de som zonder teruglevering met
   € 0,015 rekende. */
test("de kaart toont de opslag waar de som mee rekent", () => {
  assert.equal(C.tarief(C.opslagBij(bijId("anwb"), 0)), "€ 0,015");
  assert.equal(C.tarief(C.opslagBij(bijId("anwb"), 2000)), "€ 0,017");
});
test("een commissielink verandert de volgorde niet", () => {
  const met = lijst.map((l) => ({ ...l, dynamisch: { ...l.dynamisch, affiliate_url: "https://voorbeeld.nl/" } })).reverse();
  assert.deepEqual(C.rangschik(met, 3000, 1000).map((r) => r.l.id), C.rangschik(lijst, 3000, 1000).map((r) => r.l.id));
});
test("lege en onmogelijke invoer geeft een bruikbaar getal", () => {
  assert.equal(C.leesKwh("", 2500), 2500);
  assert.equal(C.leesKwh("2.500", 1), 2500);
  assert.equal(C.leesKwh("2 500", 1), 2500);
  assert.equal(C.leesKwh("2499,6", 1), 2500);
  assert.equal(C.leesKwh("abc", 2500), 2500);
  assert.equal(C.leesKwh("-5", 2500), 0);
  assert.equal(C.leesKwh("99999999", 2500), C.MAX_KWH);
});

/* Op 22 december 2026 noemde over-ons.html twee commissiewinkels terwijl er
   drie waren, en noemde alle andere links onbetaald. */
test("over-ons en privacy noemen elke winkel met een commissielink", () => {
  const data = JSON.parse(lees("data/batterijen.json"));
  const winkels = new Set(Object.entries(data.winkels).filter(([, w]) => w.affiliate).map(([n]) => n));
  for (const b of data.batterijen) for (const a of b.aanbiedingen || []) if (a.affiliate_url) winkels.add(a.winkel);
  for (const pagina of ["over-ons.html", "privacy.html"]) {
    const html = lees(pagina);
    for (const w of winkels) assert.ok(html.includes(w), `${pagina} noemt ${w} niet`);
  }
});
