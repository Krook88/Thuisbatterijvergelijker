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
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  leesFeed, koppel, verwerkFeed, markeerVerouderd, verbergVerouderd, leesKoppeling, levertijdTekst, bedrag, haalFeed, geldigeLink, WINKEL,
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

test("data: Rebor-winkel zonder commissie, met nofollow en retourvoorwaarden in de data", () => {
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

test("kaart: Rebor-link krijgt nofollow noopener", () => {
  const Kaart = require("../assets/kaart.js");
  Kaart.zetWinkels({ Rebor: { nofollow: true }, Gewoon: {} });
  const a = { winkel: "Rebor", url: "https://www.shop-rebor.com/p" };
  assert.equal(Kaart.koopRel(a), "nofollow noopener");
  assert.equal(Kaart.koopRel({ winkel: "Gewoon", url: "https://a.nl" }), "noopener");
  assert.equal(Kaart.koopRel({ winkel: "Rebor", url: "x", affiliate_url: "x?ref=1" }), "sponsored nofollow noopener");
});

test("uitverkocht telt ook als de prijs geweigerd wordt of ontbreekt", () => {
  for (const o of [{ prijs: "500.00 EUR" }, { prijs: "" }]) {
    const data = { batterijen: [batterij()] };
    verwerkFeed(data, leesFeed(feed(item())), koppeling, { vandaag: "2026-12-20" });
    verwerkFeed(data, leesFeed(feed(item({ ...o, beschikbaar: "out of stock" }), item({ id: "2", mpn: "Z" }))), koppeling, { vandaag: "2026-12-21", beslis: () => false });
    const a = data.batterijen[0].aanbiedingen.find((x) => x.winkel === WINKEL);
    assert.equal(a.niet_leverbaar, true);
    assert.equal(a.prijs_eur, 1906);
  }
});

test("een gekoppeld product zonder prijs is niet uit de feed verdwenen", () => {
  const data = { batterijen: [batterij()] };
  verwerkFeed(data, leesFeed(feed(item())), koppeling, { vandaag: "2026-12-20" });
  const v = verwerkFeed(data, leesFeed(feed(item({ prijs: "" }), item({ id: "2", mpn: "Z" }))), koppeling, { vandaag: "2026-12-21" });
  assert.equal(v.uitFeed.length, 0);
  assert.equal(data.batterijen[0].aanbiedingen.find((x) => x.winkel === WINKEL).niet_leverbaar, undefined);
});

test("alleen een https-link naar shop-rebor.com komt in de data", () => {
  assert.ok(geldigeLink("https://www.shop-rebor.com/products/x"));
  for (const l of ["http://www.shop-rebor.com/x", "javascript:alert(1)", "https://shop-rebor.com.kwaad.nl/x", "https://kwaad.nl/shop-rebor.com", "", null]) assert.ok(!geldigeLink(l), String(l));
  const data = { batterijen: [batterij()] };
  const items = leesFeed(feed(item()));
  items[0].link = "https://kwaad.nl/x";
  const v = verwerkFeed(data, items, koppeling, { vandaag: "2026-12-21" });
  assert.equal(v.overgeslagen.length, 1);
  assert.equal(data.batterijen[0].aanbiedingen.length, 1);
});

test("een GTIN die bij een maat staat, koppelt aan die maat", () => {
  const b = batterij();
  b.maten = [{ kwh: 30, aanbiedingen: [{ winkel: "X", ean: "1234567890123" }] }];
  const k = koppel(leesFeed(feed(item({ mpn: "Q", gtin: "1234567890123" }))), [b], new Map());
  assert.equal(k.gekoppeld[0].maat_kwh, 30);
  const strijdig = koppel(leesFeed(feed(item({ gtin: "1234567890123" }))), [b], koppeling);
  assert.equal(strijdig.gekoppeld.length, 0);
});

test("een actieprijs telt alleen binnen zijn looptijd", () => {
  const met = (looptijd) => leesFeed(feed(item().replace("<g:availability>", `<g:sale_price>1700 EUR</g:sale_price>${looptijd ? `<g:sale_price_effective_date>${looptijd}</g:sale_price_effective_date>` : ""}<g:availability>`)), new Date("2026-12-21T12:00:00Z"))[0].prijs_eur;
  assert.equal(met(null), 1700);
  assert.equal(met("2026-12-01T00:00+0100/2026-12-31T23:59+0100"), 1700);
  assert.equal(met("2026-11-01T00:00+0100/2026-11-30T23:59+0100"), 1905.75);
  assert.equal(met("onleesbaar"), 1905.75);
});

test("verzending van een ander land telt niet, en een lege levertijd is onbekend", () => {
  const [de] = leesFeed(feed(item().replace("<g:country>NL", "<g:country>DE")));
  assert.equal(de.verzending_eur, null);
  const [leeg] = leesFeed(feed(item({ min: "", max: "" })));
  assert.equal(levertijdTekst(leeg.transit_min, leeg.transit_max), null);
});

test("gewijzigd telt alleen echte wijzigingen", () => {
  const data = { batterijen: [batterij()] };
  const keer = (o) => verwerkFeed(data, leesFeed(feed(item(o))), koppeling, { vandaag: "2026-12-21" }).gewijzigd;
  assert.deepEqual([keer(), keer(), keer({ prijs: "1890 EUR" })], [1, 0, 1]);
});

/* De prijscontrole zelf staat in update-prices.mjs. Die draait hier echt, in
   een kopie van scripts/ en data/, met de feed als data-adres. */
function draaiPrijsupdate({ xml, kapot = false, pas = () => {} }) {
  const map = mkdtempSync(resolve(tmpdir(), "rebor-"));
  try {
    for (const d of ["scripts", "data"]) cpSync(resolve(ROOT, d), resolve(map, d), { recursive: true });
    const pad = resolve(map, "data/batterijen.json");
    const data = JSON.parse(readFileSync(pad, "utf8"));
    data.winkels.Rebor.feed = `data:text/xml,${encodeURIComponent(xml)}`;
    for (const b of data.batterijen) {
      b.aanbiedingen = (b.aanbiedingen || []).filter((a) => a.winkel !== WINKEL);
      for (const m of b.maten || []) if (m.aanbiedingen) m.aanbiedingen = m.aanbiedingen.filter((a) => a.winkel !== WINKEL);
    }
    const vind = (d, id) => d.batterijen.find((b) => b.id === id);
    pas(vind(data, "dyness-powerbrick-plus"), vind(data, "anker-solix-solarbank-3-pro"));
    writeFileSync(pad, JSON.stringify(data));
    if (kapot) writeFileSync(resolve(map, "data/rebor-koppeling.json"), "{kapot");
    const env = { ...process.env };
    delete env.GITHUB_STEP_SUMMARY;
    delete env.GITHUB_OUTPUT;
    const uit = spawnSync(process.execPath, [resolve(map, "scripts/update-prices.mjs"), "--alleen-feed"], { encoding: "utf8", env });
    const na = JSON.parse(readFileSync(pad, "utf8"));
    return { uit, dyness: vind(na, "dyness-powerbrick-plus"), anker: vind(na, "anker-solix-solarbank-3-pro") };
  } finally {
    rmSync(map, { recursive: true, force: true });
  }
}
const vanRebor = (lijst) => (lijst || []).find((a) => a.winkel === WINKEL);
const markt = (d) => { d.aanbiedingen = [{ winkel: "X", prijs_eur: 1925, url: "https://x.nl/", datum: "2026-12-21" }]; };

test("prijsupdate: een kapotte koppellijst wordt gemeld en laat de run niet crashen", () => {
  const { uit } = draaiPrijsupdate({ xml: feed(item()), kapot: true });
  assert.equal(uit.status, 0, uit.stderr);
  assert.match(uit.stdout, /niet te lezen/);
});

test("prijsupdate: een nieuwe prijs ver van de markt komt niet op de site, een gewone wel", () => {
  const fout = draaiPrijsupdate({ xml: feed(item({ prijs: "1.00 EUR" })), pas: markt });
  assert.equal(fout.uit.status, 0, fout.uit.stderr);
  assert.equal(vanRebor(fout.dyness.aanbiedingen), undefined);
  assert.match(fout.uit.stdout, /niet overgenomen/);
  const goed = draaiPrijsupdate({ xml: feed(item()), pas: markt });
  assert.equal(vanRebor(goed.dyness.aanbiedingen).prijs_eur, 1906);
});

test("prijsupdate: de markt wordt incl. btw vergeleken", () => {
  // 1500 excl. btw is 1815 incl.; tegen 1500 zou 1906 buiten de marge vallen.
  const r = draaiPrijsupdate({ xml: feed(item()), pas: (d) => { markt(d); Object.assign(d.aanbiedingen[0], { prijs_eur: 1500, btw_inbegrepen: false }); } });
  assert.equal(vanRebor(r.dyness.aanbiedingen).prijs_eur, 1906);
});

test("prijsupdate: een set wordt niet met de losse basisunit vergeleken", () => {
  // Derde run met dezelfde nieuwe prijs; de basisunit kost ongeveer 1.000 euro.
  const r = draaiPrijsupdate({
    xml: feed(item({ mpn: "SB3-PRO-16K", prijs: "3900 EUR" })),
    pas: (_, a) => {
      a.maten.find((m) => m.kwh === 16.14).aanbiedingen = [
        { winkel: WINKEL, prijs_eur: 5354, url: "https://www.shop-rebor.com/p", datum: "2026-12-18", bron: "feed", afwijking: { prijs: 3900, sinds: "2026-12-18", laatst: "2026-12-19", runs: 2 } },
        { winkel: "X", prijs_eur: 4000, url: "https://x.nl/", datum: "2026-12-21" },
      ];
    },
  });
  const set = vanRebor(r.anker.maten.find((m) => m.kwh === 16.14).aanbiedingen);
  assert.equal(set.prijs_eur, 3900);
  assert.equal(set.niet_leverbaar, undefined);
});
