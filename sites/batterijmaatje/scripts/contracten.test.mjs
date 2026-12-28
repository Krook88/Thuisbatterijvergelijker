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
  for (const l of lijst) if (l.dynamisch.affiliate_url) winkels.add(l.naam.replace(/\s*\(dynamisch\)$/, ""));
  for (const pagina of ["over-ons.html", "privacy.html"]) {
    const html = lees(pagina);
    for (const w of winkels) assert.ok(html.includes(w), `${pagina} noemt ${w} niet`);
  }
});

/* Met een meterbestand. Vier weken met elke dag om 12:00 UTC 1 kWh terug en
   om 18:00 UTC 1 kWh af; de beurs staat vast op 100 euro per MWh. */
const START = Date.UTC(2026, 5, 1) / 3600000;
const weken = Array.from({ length: 28 * 24 }, (_, i) => ({ uur: (START + i) * 3600000, afname: i % 24 === 18 ? 1 : 0, terug: i % 24 === 12 ? 1 : 0 }));
const prijzen = { start: START, prijzen: weken.map(() => 100) };
const kaal = { vaste_kosten_maand: 5, opslag_per_kwh: 0.02, teruglever_plus_per_kwh: 0 };
const dichtbij = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is geen ${b}`);

test("meterkosten: btw en belasting op afname, de kale beursprijs terug, omgerekend naar een jaar", () => {
  const { kosten, bonus } = C.meterkosten(kaal, C.metPrijs(weken, prijzen), false);
  dichtbij(kosten, 60 + 365 * (0.121 + 0.02 + C.ENERGIEBELASTING) - 365 * 0.1);
  assert.equal(bonus, 0);
  dichtbij(C.vasteKosten(C.metPrijs(weken, prijzen), { prijs: 0.3, maand: 7, vergoeding: 0.01 }), 84 + 365 * 0.29);
});
test("bonussen: plafond in euro's en in kWh, niet bij een negatieve prijs, niet met een batterij", () => {
  const uren = C.metPrijs(weken, prijzen);
  const met = (b, extra) => C.meterkosten({ ...kaal, ...extra, bonus_som: b }, uren, false).bonus;
  dichtbij(met({ deel: 0.5, venster: "zon" }), 365 * 0.05);
  dichtbij(met({ deel: 0.1, venster: "zon", over_plus: true }, { teruglever_plus_per_kwh: 0.1 }), 365 * 0.02);
  dichtbij(met({ deel: 0.5, venster: "zon", max_eur: 10 }), 10);
  dichtbij(met({ deel: 0.5, venster: "zon", max_kwh: 73 }), 73 * 0.05);
  assert.equal(C.meterkosten({ ...kaal, bonus_som: { deel: 0.5, venster: "zon", niet_met_batterij: true } }, uren, true).bonus, 0);
  const min = C.metPrijs(weken, { start: START, prijzen: weken.map(() => -100) });
  assert.equal(C.meterkosten({ ...kaal, bonus_som: { deel: 0.5, venster: "zon" } }, min, false).bonus, 0);
});
test("een uur zonder beursprijs telt nergens mee", () => {
  const gat = { start: START + 24, prijzen: prijzen.prijzen.slice(48) };
  assert.equal(C.metPrijs(weken, gat).length, 26 * 24);
  gat.prijzen[0] = null;
  assert.equal(C.metPrijs(weken, gat).length, 26 * 24 - 1);
  assert.equal(C.meterkosten(kaal, [], false).kosten, null);
});
test("zonsopkomst en zonsondergang in De Bilt kloppen op een half uur", () => {
  // 21 juni 2026: op 3:18, onder 20:03 UTC. 21 december: op 7:44, onder 15:29 UTC.
  for (const [m, op, onder] of [[5, 3.3, 20.05], [11, 7.73, 15.48]]) {
    const u = (h) => Date.UTC(2026, m, 21) + h * 3600000;
    assert.deepEqual([op - 0.5, op + 0.5, onder - 0.5, onder + 0.5].map((h) => C.zonOp(u(h))), [false, true, true, false]);
  }
});
test("uurprijzen: kwartieren worden een uurgemiddelde en een gat blijft leeg", async () => {
  const { perUur, voegSamen } = await import("./haal-uurprijzen.mjs");
  const nieuw = perUur([7200, 8100, 9000, 9900, 14400], [10, 20, 30, 40, -5.4]);
  assert.deepEqual([...nieuw], [[2, 25], [4, -5]]);
  assert.deepEqual(voegSamen({ start: 1, prijzen: [7, 8] }, nieuw), { start: 1, prijzen: [7, 25, null, -5] });
  assert.deepEqual(voegSamen({ start: 1, prijzen: [7, 8] }, nieuw, 2), { start: 3, prijzen: [null, -5] });
});
