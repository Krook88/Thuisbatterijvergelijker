/* ==========================================================================
   Kliks leesbaar maken voor de statistiekenpagina.

   De teller bewaart alleen een domein en het id van een product. Hier komt
   erbij hoe het product heet, of het doel een winkel is, en of een klik iets
   kan opleveren. Dat laatste is de vraag waar het om gaat: een winkel met veel
   kliks zonder commissie is de eerste om een partnerprogramma bij te zoeken.
   ========================================================================== */

"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const ELDERS = {
  pomp: ["https://warmtepompmaatje.nl/data/site/warmtepompen.json"],
  zon: ["https://zonnestroommaatje.nl/data/site/panelen.json", "https://zonnestroommaatje.nl/data/site/omvormers.json"],
};

function domeinVan(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

function productenUit(data) {
  return Object.values(data || {}).find((v) => Array.isArray(v) && v[0] && v[0].id && v[0].merk) || [];
}

/* Per site: namen van producten, domeinen van winkels en domeinen waar een
   klik commissie kan geven. Zelfde regels als aanbodLink in assets/kaart.js. */
function registerVan(databestanden, energie = []) {
  const reg = { namen: {}, winkels: new Set(), betaald: new Set(), energie: new Set() };
  for (const data of databestanden) {
    for (const p of productenUit(data)) {
      reg.namen[p.id] = `${p.merk} ${p.model || ""}`.trim();
      for (const a of p.aanbiedingen || []) {
        const domein = domeinVan(a.url);
        if (domein) reg.winkels.add(domein);
        const w = (data.winkels || {})[a.winkel];
        if (a.affiliate_url) {
          reg.winkels.add(domeinVan(a.affiliate_url));
          reg.betaald.add(domeinVan(a.affiliate_url));
        } else if (domein && w && w.affiliate && w.affiliate_param) reg.betaald.add(domein);
      }
    }
  }
  for (const l of energie) {
    if (!l.dynamisch) continue;
    for (const url of [l.dynamisch.bron, l.dynamisch.afsluit_url, l.dynamisch.affiliate_url]) if (url) reg.energie.add(domeinVan(url));
    if (l.dynamisch.affiliate_url) reg.betaald.add(domeinVan(l.dynamisch.affiliate_url));
  }
  return reg;
}

// Zonder gegevens blijft het id over: "trina-vertex-s" wordt "Trina vertex s".
function naamUitId(id) {
  const t = String(id || "").replace(/-/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function verrijk(kliks, registers) {
  return kliks.map((k) => {
    const reg = registers[k.site];
    const soort = !reg ? "onbekend" : reg.winkels.has(k.domein) ? "winkel" : reg.energie.has(k.domein) ? "energie" : "overig";
    return {
      ...k,
      naam: k.product ? (reg && reg.namen[k.product]) || naamUitId(k.product) : "",
      soort,
      commissie: !!(reg && reg.betaald.has(k.domein)),
    };
  });
}

function lees(naam) {
  return JSON.parse(readFileSync(join(process.cwd(), "data", ...naam), "utf8"));
}

/* De andere twee sites staan in een eigen project. Hun gegevens komen van de
   live site; lukt dat niet binnen drie seconden, dan blijven de kliks staan
   met het id als naam en soort "onbekend". */
async function registers(haal = fetch) {
  const uit = { bat: registerVan([lees(["site", "batterijen.json"])], lees(["leveranciers.json"]).leveranciers) };
  await Promise.all(Object.entries(ELDERS).map(async ([site, adressen]) => {
    try {
      uit[site] = registerVan(await Promise.all(adressen.map(async (u) => {
        const r = await haal(u, { signal: AbortSignal.timeout(3000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })));
    } catch { /* zie hierboven */ }
  }));
  return uit;
}

module.exports = { registerVan, naamUitId, verrijk, registers };
