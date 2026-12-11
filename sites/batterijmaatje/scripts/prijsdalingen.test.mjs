import { test } from "node:test";
import assert from "node:assert/strict";
import { prijsdalingen, afgeslotenWeken, isoWeek, rss, dagenTerug } from "./prijsdalingen.mjs";

const verloop = {
  bijgewerkt: "2026-12-10",
  winkels: {
    // Echte daling bij een winkel die er al was: 1000 -> 900.
    a: { W1: [["2026-11-01", 1000], ["2026-12-08", 900]] },
    // Nieuwe goedkopere winkel: telt niet, want W2 was er een week geleden nog niet.
    b: { W1: [["2026-11-01", 1000]], W2: [["2026-12-09", 700]] },
    // Kleine daling onder de drempel.
    c: { W1: [["2026-11-01", 1000], ["2026-12-08", 990]] },
    // Duurder.
    d: { W1: [["2026-11-01", 1000], ["2026-12-08", 1100]] },
    // Niet meer te koop: geen daling.
    e: { W1: [["2026-11-01", 1000], ["2026-12-08", null]] },
    // Verborgen product.
    f: { W1: [["2026-11-01", 1000], ["2026-12-08", 500]] },
  },
};

test("alleen echte dalingen bij winkels die er aan beide kanten waren", () => {
  const r = prijsdalingen(verloop, { van: "2026-12-03", tot: "2026-12-10", ids: ["a", "b", "c", "d", "e"] });
  assert.deepEqual(r.dalingen.map((d) => d.id), ["a"]);
  assert.equal(r.dalingen[0].procent, 10);
  assert.equal(r.dalingen[0].winkel, "W1");
  assert.equal(r.gemeten, 4); // e had aan het eind geen prijs
  assert.equal(r.goedkoper, 2); // a en c
  assert.equal(r.duurder, 1);
});

test("zonder ids telt ook een product dat niet op de site staat", () => {
  const r = prijsdalingen(verloop, { van: "2026-12-03", tot: "2026-12-10" });
  assert.deepEqual(r.dalingen.map((d) => d.id), ["f", "a"]);
});

test("een daling buiten de periode telt niet", () => {
  const r = prijsdalingen(verloop, { van: "2026-11-20", tot: "2026-11-27", ids: ["a"] });
  assert.equal(r.dalingen.length, 0);
});

test("afgesloten weken lopen van maandag tot en met zondag", () => {
  // 2026-12-10 is een donderdag; de laatste afgesloten week eindigt zondag 6 december.
  const [w, vorige] = afgeslotenWeken("2026-12-10", 2);
  assert.deepEqual(w, { van: "2026-11-29", maandag: "2026-11-30", tot: "2026-12-06", week: "2026-W49" });
  assert.equal(vorige.tot, "2026-11-29");
  // Op een zondag is die dag zelf het eind.
  assert.equal(afgeslotenWeken("2026-12-06", 1)[0].tot, "2026-12-06");
});

test("ISO-weeknummers rond de jaarwisseling", () => {
  assert.equal(isoWeek("2026-12-31"), "2026-W53");
  assert.equal(isoWeek("2027-01-04"), "2027-W01");
  assert.equal(isoWeek("2027-01-03"), "2026-W53");
});

test("dagen terugrekenen", () => {
  assert.equal(dagenTerug("2026-12-10", 7), "2026-12-03");
  assert.equal(dagenTerug("2027-01-03", 7), "2026-12-27");
});

test("rss ontsnapt tekst en is geldig van vorm", () => {
  const x = rss({ titel: "A & B", link: "https://x.nl/", omschrijving: "<o>", zelf: "https://x.nl/f.xml",
    berichten: [{ guid: "g1", titel: "T", link: "https://x.nl/p", datum: "2026-12-07", html: "<p>1 & 2</p>" }] });
  assert.match(x, /<title>A &amp; B<\/title>/);
  assert.match(x, /<description>&lt;p&gt;1 &amp; 2&lt;\/p&gt;<\/description>/);
  assert.match(x, /<pubDate>Mon, 07 Dec 2026 07:00:00 GMT<\/pubDate>/);
});
