/**
 * Tests voor de commissielinks uit de centrale affiliate_param per winkel
 * (data/batterijen.json, "winkels"; Kaart.affiliateUrl).
 *
 * De referralcode staat op één plek. Gaat het samenvoegen mis, dan krijgt een
 * link twee keer de code, een tweede "?", of helemaal geen code: de winkel ziet
 * de bezoeker dan niet als doorverwezen. Ook het gegenereerde bestand dat de
 * browser leest (data/site/batterijen.json) wordt hier nagelopen.
 *
 * Draaien: npm test
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const Kaart = require("../assets/kaart.js");
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const PARAM = "sca_ref=12891111.9z4GoK4ECs0SA2";
Kaart.zetWinkels({
  "Batterij Buddy": { affiliate: true, affiliate_param: PARAM },
  "Zonder code": { affiliate: false, affiliate_param: "x=1" },
});

test("zonder vraagteken komt de code er met ? achter", () => {
  assert.equal(
    Kaart.affiliateUrl({ winkel: "Batterij Buddy", url: "https://mijnbatterijbuddy.nl/thuisbatterijen/anker-solix-solarbank-max-ac" }),
    `https://mijnbatterijbuddy.nl/thuisbatterijen/anker-solix-solarbank-max-ac?${PARAM}`,
  );
});

test("met een vraagteken in de url komt de code er met & achter", () => {
  assert.equal(
    Kaart.affiliateUrl({ winkel: "Batterij Buddy", url: "https://mijnbatterijbuddy.nl/thuisbatterijen/marstek-venus-e?variant=123" }),
    `https://mijnbatterijbuddy.nl/thuisbatterijen/marstek-venus-e?variant=123&${PARAM}`,
  );
});

test("staat de code er al in, dan komt hij er niet nog een keer bij", () => {
  const url = `https://mijnbatterijbuddy.nl/thuisbatterijen/marstek-venus-e?${PARAM}`;
  assert.equal(Kaart.affiliateUrl({ winkel: "Batterij Buddy", url }), url);
});

test("een eigen affiliate_url gaat voor, en winkels zonder commissie krijgen niets", () => {
  assert.equal(Kaart.affiliateUrl({ winkel: "Batterij Buddy", url: "https://a.nl/x", affiliate_url: "https://a.nl/x?ref=y" }), "https://a.nl/x?ref=y");
  assert.equal(Kaart.affiliateUrl({ winkel: "Zonder code", url: "https://a.nl/x" }), "");
  assert.equal(Kaart.affiliateUrl({ winkel: "Onbekend", url: "https://a.nl/x" }), "");
});

test("in data/site/batterijen.json heeft elke link van een winkel met affiliate_param de code precies één keer", () => {
  const data = JSON.parse(readFileSync(resolve(ROOT, "data/site/batterijen.json"), "utf8"));
  for (const [naam, w] of Object.entries(data.winkels || {})) {
    if (!w.affiliate || !w.affiliate_param) continue;
    for (const b of data.batterijen || []) {
      for (const a of (b.aanbiedingen || []).filter((x) => x && x.winkel === naam)) {
        const link = a.affiliate_url || "";
        assert.equal(link.split(w.affiliate_param).length - 1, 1, `${b.id} @ ${naam}: ${link}`);
        assert.equal((link.match(/\?/g) || []).length, 1, `${b.id} @ ${naam}: ${link}`);
      }
    }
  }
});
