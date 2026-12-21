/**
 * Tests voor de productfeed van Rebor (scripts/rebor-feed.mjs).
 *
 * De feed bepaalt zonder tussenkomst van een mens welke prijs er bij een model
 * staat. Wat hier bewaakt wordt: dat een kapotte of lege feed niets kapot
 * maakt, dat er alleen op vaststaande gegevens gekoppeld wordt, dat er nooit
 * een productfoto uit de feed in de data komt, en dat Rebor na zeven dagen
 * zonder bevestiging van de site verdwijnt.
 *
 * Draaien: npm test
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  leesFeed, koppel, verwerkFeed, markeerVerouderd, verbergVerouderd, leesKoppeling, levertijdTekst, bedrag, haalFeed, WINKEL,
} from "./rebor-feed.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

const item = ({ id = "1", mpn = "Powerbrick-Plus-16.07", gtin = "", prijs = "1905.75 EUR", beschikbaar = "in stock", verzending = "83.49 EUR", min = 2, max = 5 } = {}) => `
    <item>
      <g:id>${id}</g:id>
      <g:title><![CDATA[Dyness PowerBrick Plus 16,07 kWh & meer]]></g:title>
      <g:link>https://www.shop-rebor.com/products/dyness-powerbrick-plus?variant=${id}</g:link>
      <g:image_link>https://cdn.shop-rebor.com/foto-${id}.jpg</g:image_link>
      <g:price>${prijs}</g:price>
      <g:availability>${beschikbaar}</g:availability>
      <g:brand>Dyness</g:brand>
      <g:mpn>${mpn}</g:mpn>
      ${gtin ? `<g:gtin>${gtin}</g:gtin>` : ""}
      <g:shipping>
        <g:country>NL</g:country>
        <g:price>${verzending}</g:price>
        <g:min_transit_time>${min}</g:min_transit_time>
        <g:max_transit_time>${max}</g:max_transit_time>
      </g:shipping>
    </item>`;
const feed = (...items) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Rebor</title>${items.join("")}
  </channel>
</rss>`;

const koppeling = new Map([["powerbrick-plus-16.07", { id: "dyness-powerbrick-plus" }]]);
const batterij = () => ({
  id: "dyness-powerbrick-plus",
  capaciteit_kwh: 15.27,
  richtprijs_eur: 1925,
  aanbiedingen: [{ winkel: "NKON", prijs_eur: 1925, url: "https://www.nkon.nl/x.html", datum: "2026-11-14" }],
});

test("leest een Google Merchant-feed: prijs, verzending, levertijd, voorraad", () => {
  const [i] = leesFeed(feed(item()));
  assert.equal(i.prijs_eur, 1905.75);
  assert.equal(i.verzending_eur, 83.49);
  assert.equal(i.mpn, "Powerbrick-Plus-16.07");
  assert.equal(i.titel, "Dyness PowerBrick Plus 16,07 kWh & meer");
  assert.equal(i.beschikbaarheid, "in_stock");
  assert.equal(levertijdTekst(i.transit_min, i.transit_max), "2-5 werkdagen");
});

test("leest geen productfoto's uit de feed", () => {
  const [i] = leesFeed(feed(item()));
  assert.ok(!JSON.stringify(i).includes("cdn.shop-rebor.com"), "image_link mag nergens in het item staan");
  const data = { batterijen: [batterij()] };
  verwerkFeed(data, [i], koppeling, { vandaag: "2026-12-21" });
  assert.ok(!JSON.stringify(data).includes("foto-"), "geen foto in de data");
});

test("een lege, kapotte of prijsloze feed geeft een fout in plaats van een lege lijst", () => {
  assert.throws(() => leesFeed(""), /leeg/);
  assert.throws(() => leesFeed("<html><body>502 Bad Gateway</body></html>"), /geen RSS/);
  assert.throws(() => leesFeed(feed()), /geen producten/);
  assert.throws(() => leesFeed(feed(item({ prijs: "op aanvraag" }))), /geen enkele prijs/);
  assert.throws(() => leesFeed(null), /leeg/);
});

test("bedrag accepteert alleen euro's", () => {
  assert.equal(bedrag("1905.75 EUR"), 1905.75);
  assert.equal(bedrag("22,99 EUR"), 22.99);
  assert.equal(bedrag("1905.75 USD"), null);
  assert.equal(bedrag(""), null);
});

test("koppelt op MPN en zet prijs, verzending en datum bij het model", () => {
  const data = { batterijen: [batterij()] };
  const v = verwerkFeed(data, leesFeed(feed(item())), koppeling, { vandaag: "2026-12-21" });
  assert.equal(v.nieuw.length, 1);
  const a = data.batterijen[0].aanbiedingen.find((x) => x.winkel === WINKEL);
  assert.deepEqual(a, {
    winkel: "Rebor", prijs_eur: 1906, url: "https://www.shop-rebor.com/products/dyness-powerbrick-plus?variant=1",
    datum: "2026-12-21", bron: "feed", mpn: "Powerbrick-Plus-16.07", verzending_eur: 83.49, levertijd: "2-5 werkdagen",
  });
});

test("niet op voorraad: niet leverbaar; weer op voorraad: markering weg", () => {
  const data = { batterijen: [batterij()] };
  verwerkFeed(data, leesFeed(feed(item({ beschikbaar: "out of stock" }))), koppeling, { vandaag: "2026-12-21" });
  const a = data.batterijen[0].aanbiedingen.find((x) => x.winkel === WINKEL);
  assert.equal(a.niet_leverbaar, true);
  assert.equal(a.niet_leverbaar_door, "feed");
  verwerkFeed(data, leesFeed(feed(item())), koppeling, { vandaag: "2026-12-22" });
  assert.equal(a.niet_leverbaar, undefined);
});

test("twijfel: geen koppeling", () => {
  const b = batterij();
  b.aanbiedingen[0].ean = "6975514334047";
  const ander = { id: "ander-model", aanbiedingen: [] };
  // MPN onbekend
  let k = koppel(leesFeed(feed(item({ mpn: "Onbekend-1" }))), [b], koppeling);
  assert.equal(k.gekoppeld.length, 0);
  // MPN en GTIN spreken elkaar tegen
  const naarAnder = new Map([["powerbrick-plus-16.07", { id: "ander-model" }]]);
  k = koppel(leesFeed(feed(item({ gtin: "6975514334047" }))), [b, ander], naarAnder);
  assert.equal(k.gekoppeld.length, 0);
  assert.match(k.zonderMatch[0].reden, /MPN wijst naar ander-model, GTIN naar dyness-powerbrick-plus/);
  // Twee feedproducten op hetzelfde model
  k = koppel(leesFeed(feed(item({ id: "1" }), item({ id: "2" }))), [b], koppeling);
  assert.equal(k.gekoppeld.length, 0);
  assert.equal(k.zonderMatch.length, 2);
  // GTIN alleen, en eenduidig: wel
  k = koppel(leesFeed(feed(item({ mpn: "X", gtin: "06975514334047" }))), [b], new Map());
  assert.equal(k.gekoppeld.length, 1);
  assert.equal(k.gekoppeld[0].via, "GTIN");
});

test("een prijssprong gaat via de sprongregel en wordt dan niet overgenomen", () => {
  const data = { batterijen: [batterij()] };
  verwerkFeed(data, leesFeed(feed(item())), koppeling, { vandaag: "2026-12-20" });
  const v = verwerkFeed(data, leesFeed(feed(item({ prijs: "999.00 EUR" }))), koppeling, { vandaag: "2026-12-21", beslis: () => false });
  assert.equal(v.overgeslagen.length, 1);
  const a = data.batterijen[0].aanbiedingen.find((x) => x.winkel === WINKEL);
  assert.equal(a.prijs_eur, 1906);
  assert.equal(a.datum, "2026-12-20");
});

test("verdwijnt een product uit de feed, dan telt het niet meer mee", () => {
  const data = { batterijen: [batterij()] };
  verwerkFeed(data, leesFeed(feed(item())), koppeling, { vandaag: "2026-12-20" });
  const v = verwerkFeed(data, leesFeed(feed(item({ mpn: "Iets-anders" }))), koppeling, { vandaag: "2026-12-21" });
  assert.equal(v.uitFeed.length, 1);
  assert.equal(data.batterijen[0].aanbiedingen.find((x) => x.winkel === WINKEL).niet_leverbaar, true);
});

test("feed onbereikbaar: prijs en datum blijven, na 7 dagen telt Rebor niet meer mee en staat hij niet op de site", () => {
  const data = { batterijen: [batterij()] };
  verwerkFeed(data, leesFeed(feed(item())), koppeling, { vandaag: "2026-12-14" });
  const a = data.batterijen[0].aanbiedingen.find((x) => x.winkel === WINKEL);
  assert.deepEqual(markeerVerouderd(data, "2026-12-21"), []);
  assert.equal(a.niet_leverbaar, undefined);
  assert.equal(markeerVerouderd(data, "2026-12-22").length, 1);
  assert.equal(a.niet_leverbaar, true);
  assert.equal(a.prijs_eur, 1906);
  assert.equal(a.datum, "2026-12-14");

  const winkels = { Rebor: { verberg_na_dagen: 7 } };
  const site = structuredClone(data.batterijen);
  assert.equal(verbergVerouderd(site, winkels, "2026-12-21").length, 0);
  assert.equal(verbergVerouderd(site, winkels, "2026-12-22").length, 1);
  assert.ok(!site[0].aanbiedingen.some((x) => x.winkel === WINKEL));
  assert.ok(site[0].aanbiedingen.some((x) => x.winkel === "NKON"), "andere winkels blijven");
});

test("haalFeed: een HTTP-fout of time-out wordt een fout met reden", async () => {
  await assert.rejects(haalFeed("https://x", { fetcher: async () => ({ ok: false, status: 503 }) }), /HTTP 503/);
  await assert.rejects(haalFeed("https://x", { fetcher: async () => { throw new TypeError("fetch failed"); } }), /fetch failed/);
});

test("data: Rebor-winkel zonder commissie, met nofollow en zichtbare retourvoorwaarden", () => {
  const data = JSON.parse(readFileSync(resolve(ROOT, "data/batterijen.json"), "utf8"));
  const w = data.winkels.Rebor;
  assert.equal(w.affiliate, false);
  assert.equal(w.affiliate_param, undefined);
  assert.equal(w.nofollow, true);
  assert.match(w.retour, /14 dagen bedenktijd/);
  for (const b of data.batterijen) {
    for (const a of [...(b.aanbiedingen || []), ...(b.maten || []).flatMap((m) => (m && m.aanbiedingen) || [])]) {
      if (a.winkel !== WINKEL) continue;
      assert.equal(a.affiliate_url, undefined, `${b.id}: geen commissielink bij Rebor`);
      assert.equal(a.bron, "feed", `${b.id}: Rebor-prijs komt uit de feed`);
    }
  }
  const k = leesKoppeling(resolve(ROOT, "data/rebor-koppeling.json"));
  const ids = new Set(data.batterijen.map((b) => b.id));
  for (const [mpn, doel] of k) assert.ok(ids.has(doel.id), `koppeling ${mpn} wijst naar onbekend model ${doel.id}`);
});

test("kaart: Rebor-link krijgt nofollow noopener, verzending en retour staan erbij", () => {
  const Kaart = require("../assets/kaart.js");
  Kaart.zetWinkels({ Rebor: { nofollow: true, retour: "14 dagen bedenktijd" }, Gewoon: {} });
  const a = { winkel: "Rebor", url: "https://www.shop-rebor.com/p", verzending_eur: 83.49, levertijd: "2-5 werkdagen" };
  assert.equal(Kaart.koopRel(a), "nofollow noopener");
  assert.equal(Kaart.koopRel({ winkel: "Gewoon", url: "https://a.nl" }), "noopener");
  assert.equal(Kaart.koopRel({ winkel: "Rebor", url: "x", affiliate_url: "x?ref=1" }), "sponsored nofollow noopener");
  const info = Kaart.winkelInfoHtml(a);
  assert.match(info, /verzending €\s?83,49/);
  assert.match(info, /levertijd 2-5 werkdagen/);
  assert.match(info, /retour: 14 dagen bedenktijd/);
});
