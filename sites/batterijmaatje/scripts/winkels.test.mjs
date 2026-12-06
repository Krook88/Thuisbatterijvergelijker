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
      const alle = [...(b.aanbiedingen || []), ...(b.uitbreidingen || []).flatMap((u) => u.aanbiedingen || [])];
      for (const a of alle.filter((x) => x && x.winkel === naam)) {
        const link = a.affiliate_url || "";
        assert.equal(link.split(w.affiliate_param).length - 1, 1, `${b.id} @ ${naam}: ${link}`);
        assert.equal((link.match(/\?/g) || []).length, 1, `${b.id} @ ${naam}: ${link}`);
      }
    }
  }
});

/* Batterij Buddy heeft één pagina per reeks; de prijscheck leest de variant met
   prijs_route "bij variant". De tekst hieronder is de zichtbare keuzelijst zoals
   de pagina's hem op 6 december 2026 toonden (via de werkstroom "Wat staat er op
   een winkelpagina"). Elke prijs_variant in de data moet hier de juiste prijs
   opleveren - vooral "Pro Max", dat ook in "Pro Max AC" staat. */
test("Batterij Buddy: elke prijs_variant leest de prijs van de eigen variant", async () => {
  const { prijsBijVariant } = await import("./prijs-uitlezen.mjs");
  const paginas = {
    "marstek-venus-e": "<p>Kies uw batterij</p><div>2,01 kWh</div><div>€ 659</div><div>Venus E Mini</div><div>Aanbevolen start</div><div>5,12 kWh</div><div>€ 1.149</div><div>Venus E 3.0</div><div>10,05 kWh</div><div>€ 2.399</div><div>Venus E Max</div><p>Venus E 3.0 € 1.149,00 Verzending € 49,95</p>",
    "jackery-solarvault-3": "<p>Kies uw uitvoering</p><div>Pro</div><div>€ 799</div><div>Met paneelingang</div><div>Pro Max AC</div><div>€ 899</div><div>Voor bestaande panelen</div><div>Pro Max</div><div>€ 1.139</div><div>Noodstroom 2.500 W</div>",
    "zendure-solarflow": "<p>Kies uw uitvoering</p><div>Aanbevolen start</div><div>2400 AC+</div><div>€ 899</div><div>Voor bestaande panelen</div><div>2400 Pro</div><div>€ 1.029</div><div>Met paneelingang</div><div>3000 Mix AC+</div><div>€ 1.849</div><div>8 kWh, noodstroom</div>",
  };
  const verwacht = {
    "marstek-venus-e-mini": 659,
    "marstek-venus-e-3": 1149,
    "marstek-venus-e-max": 2399,
    "jackery-solarvault-3-pro": 799,
    "jackery-solarvault-3-pro-max-ac": 899,
    "jackery-solarvault-3-pro-max": 1139,
    "zendure-solarflow-2400-ac-plus": 899,
    "zendure-solarflow-2400-pro": 1029,
    "zendure-solarflow-3000-mix-ac": 1849,
  };
  const data = JSON.parse(readFileSync(resolve(ROOT, "data/batterijen.json"), "utf8"));
  let gezien = 0;
  for (const b of data.batterijen) {
    for (const a of (b.aanbiedingen || []).filter((x) => x.winkel === "Batterij Buddy" && x.prijs_route === "bij variant")) {
      const reeks = a.url.split("/").pop();
      assert.ok(paginas[reeks], `${b.id}: geen voorbeeldpagina voor ${reeks}`);
      assert.equal(prijsBijVariant(paginas[reeks], { variant: a.prijs_variant }), verwacht[b.id], `${b.id} (${a.prijs_variant})`);
      gezien += 1;
    }
  }
  assert.equal(gezien, Object.keys(verwacht).length);
});

/* De uitbreidingenpagina van Batterij Buddy toont alle losse accu's onder
   elkaar, elk met "alleen te gebruiken met <batterij>" vlak voor de prijs. */
test("Batterij Buddy: elke uitbreiding leest de eigen prijs van de uitbreidingenpagina", async () => {
  const { prijsBijVariant } = await import("./prijs-uitlezen.mjs");
  const blok = (past, prijs) => `<div><p>Past op ${past}</p><p>Alleen te gebruiken met ${past}</p><p>. Twijfelt u? <a>Bel ons</a>.</p><p>€ ${prijs} incl. btw</p></div>`;
  const pagina = [
    blok("Jackery SolarVault 3", "609"), blok("Zendure SolarFlow 2400 AC+ / 2400 Pro", "669"),
    blok("SigenMate 2700 Ultra", "999"), blok("Anker SOLIX Solarbank Max AC", "1.699"),
    blok("Anker SOLIX Solarbank 4 E5000 Pro", "1.349"),
  ].join("");
  const verwacht = { "Jackery SolarVault BP2500": 609, "Zendure AB3000L": 669, "SigenMate BAT 2700": 999, "Anker SOLIX BP7000": 1699, "Anker SOLIX BP5000": 1349 };
  const data = JSON.parse(readFileSync(resolve(ROOT, "data/batterijen.json"), "utf8"));
  let gezien = 0;
  for (const b of data.batterijen) {
    for (const u of b.uitbreidingen || []) {
      for (const a of u.aanbiedingen.filter((x) => x.winkel === "Batterij Buddy")) {
        assert.equal(prijsBijVariant(pagina, { variant: a.prijs_variant }), verwacht[u.naam], `${b.id}: ${u.naam}`);
        gezien += 1;
      }
    }
  }
  assert.equal(gezien, 8);
});
