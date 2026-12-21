/**
 * De productfeed van Rebor, gelezen binnen de dagelijkse prijsupdate.
 *
 * Rebor is de eerste winkel met een eigen feed (Google Merchant, RSS 2.0 met de
 * namespace g:). De prijzen hoeven dus niet van de winkelpagina's gelezen te
 * worden: update-prices.mjs haalt de feed één keer op en zet de bedragen bij de
 * modellen die al op de site staan. De pagina's van Rebor worden daarna niet
 * meer apart bezocht.
 *
 * Afspraken met Rebor (december 2026):
 *   - geen productfoto's uit de feed: g:image_link wordt niet eens gelezen;
 *   - geen affiliate, dus geen commissielink en geen "sponsored".
 *
 * Koppelen gebeurt alleen op wat vaststaat:
 *   - de MPN uit de feed staat in data/rebor-koppeling.json bij een batterij-id
 *     (met de hand nagekeken), of
 *   - de GTIN uit de feed is dezelfde EAN die al bij een aanbieding van die
 *     batterij staat.
 * Zeggen die twee iets anders, of past een GTIN bij twee batterijen, dan wordt
 * er niet gekoppeld en komt het product in de lijst "zonder match". Een
 * verkeerde koppeling zet een prijs bij een ander product; geen koppeling kost
 * alleen een winkel minder.
 */

import { readFileSync } from "node:fs";

export const WINKEL = "Rebor";
export const FEED_URL = "https://rebor-google-feed.rborro49.workers.dev/vergelijker-nl.xml";
// Een feedprijs die niet ververst is, staat na zoveel dagen niet meer op de
// site (winkels.Rebor.verberg_na_dagen in data/batterijen.json gaat voor).
export const VERBERG_NA_DAGEN = 7;
export const DOOR = "feed";

/* ------------------------------------------------------------------ */
/* Lezen                                                               */
/* ------------------------------------------------------------------ */

function ontsnap(tekst) {
  return String(tekst)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .trim();
}

// De eerste <tag>...</tag> in een stuk xml, of null.
function veld(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? ontsnap(m[1]) : null;
}

function alle(xml, tag) {
  return [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "gi"))].map((m) => m[1]);
}

// "1905.75 EUR" -> 1905.75. Alleen euro's; iets anders is geen prijs voor deze site.
export function bedrag(tekst) {
  if (!tekst) return null;
  const m = String(tekst).trim().match(/^([0-9]+(?:[.,][0-9]{1,2})?)\s*(EUR)?$/i);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

// Leeg is onbekend, niet nul: Number("") is 0, en dan stond er "0 werkdagen".
function geheel(tekst) {
  const kaal = String(tekst ?? "").trim();
  if (!kaal) return null;
  const n = Number(kaal);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/* Verzending: g:shipping kan meer dan eens voorkomen (per land of dienst).
   Alleen Nederland telt, of een regel zonder land: de kosten van een ander
   land zeggen niets over een bezoeker hier. De transittijd staat volgens Google
   binnen g:shipping; staat hij los in het item, dan telt dat ook. */
function verzendingUit(itemXml) {
  const blokken = alle(itemXml, "g:shipping");
  const nl = blokken.find((b) => /^nl$/i.test(veld(b, "g:country") || "")) || blokken.find((b) => !veld(b, "g:country")) || null;
  const prijs = nl ? bedrag(veld(nl, "g:price")) : null;
  const min = geheel((nl && veld(nl, "g:min_transit_time")) ?? veld(itemXml, "g:min_transit_time"));
  const max = geheel((nl && veld(nl, "g:max_transit_time")) ?? veld(itemXml, "g:max_transit_time"));
  return { verzending_eur: prijs, transit_min: min, transit_max: max };
}

/* De prijs die nu geldt. Een actieprijs telt alleen binnen zijn looptijd
   (g:sale_price_effective_date, "begin/einde"); een looptijd die niet te lezen
   is, telt niet. Zonder looptijd geldt de actieprijs gewoon. */
function geldendePrijs(itemXml, nu) {
  const gewoon = bedrag(veld(itemXml, "g:price"));
  const actie = bedrag(veld(itemXml, "g:sale_price"));
  if (actie === null) return gewoon;
  const looptijd = veld(itemXml, "g:sale_price_effective_date");
  if (!looptijd) return actie;
  const [van, tot] = looptijd.split("/").map((d) => new Date(d.trim().replace(/([+-]\d{2})(\d{2})$/, "$1:$2")).getTime());
  return van <= nu.getTime() && nu.getTime() <= tot ? actie : gewoon;
}

// Alleen een https-adres op het domein van Rebor mag als link op de site.
export function geldigeLink(link) {
  try {
    const u = new URL(link);
    return u.protocol === "https:" && /^(www\.)?shop-rebor\.com$/.test(u.hostname);
  } catch {
    return false;
  }
}

export function levertijdTekst(min, max) {
  if (min === null && max === null) return null;
  const a = min ?? max;
  const b = max ?? min;
  if (a === b) return `${a} werkdag${a === 1 ? "" : "en"}`;
  return `${Math.min(a, b)}-${Math.max(a, b)} werkdagen`;
}

/**
 * Leest de feed. Gooit een fout als dit geen bruikbare feed is (geen RSS,
 * geen items, of geen enkel item met een prijs): dan blijven de oude prijzen
 * staan en meldt de prijsupdate het.
 */
export function leesFeed(xml, nu = new Date()) {
  if (typeof xml !== "string" || !xml.trim()) throw new Error("feed is leeg");
  if (!/<rss[\s>]/i.test(xml) || !/<channel[\s>]/i.test(xml)) throw new Error("geen RSS-feed");
  const items = [];
  for (const ruw of alle(xml, "item")) {
    // g:image_link en g:additional_image_link worden bewust niet gelezen.
    const item = {
      id: veld(ruw, "g:id"),
      titel: veld(ruw, "g:title") ?? veld(ruw, "title"),
      link: veld(ruw, "g:link") ?? veld(ruw, "link"),
      prijs_eur: geldendePrijs(ruw, nu),
      beschikbaarheid: (veld(ruw, "g:availability") || "").toLowerCase().replace(/[\s-]+/g, "_"),
      merk: veld(ruw, "g:brand"),
      mpn: veld(ruw, "g:mpn"),
      gtin: (veld(ruw, "g:gtin") || "").replace(/\D/g, "") || null,
      ...verzendingUit(ruw),
    };
    items.push(item);
  }
  if (!items.length) throw new Error("feed bevat geen producten");
  if (!items.some((i) => typeof i.prijs_eur === "number")) throw new Error("feed bevat geen enkele prijs");
  return items;
}

export function opVoorraad(item) {
  return item.beschikbaarheid === "in_stock";
}

/* ------------------------------------------------------------------ */
/* Koppelen                                                            */
/* ------------------------------------------------------------------ */

export function normMpn(mpn) {
  return String(mpn || "").trim().toLowerCase().replace(/[\s_]+/g, "-");
}

function normGtin(g) {
  const s = String(g || "").replace(/\D/g, "");
  return s ? s.replace(/^0+/, "") : null;
}

export function leesKoppeling(pad) {
  const ruw = JSON.parse(readFileSync(pad, "utf8"));
  const uit = new Map();
  for (const [mpn, doel] of Object.entries(ruw.koppelingen || {})) {
    if (doel && typeof doel.id === "string") uit.set(normMpn(mpn), doel);
  }
  return uit;
}

// De basismaat heet altijd null, ook als hij met zijn kWh genoemd wordt.
function maatVan(batterij, kwh) {
  return typeof kwh === "number" && kwh !== batterij.capaciteit_kwh ? kwh : null;
}

// Alle EAN's die al in de data staan, met het model én de maat waar ze bij horen.
function eansPerBatterij(batterijen) {
  const kaart = new Map();
  for (const b of batterijen) {
    const zet = (a, maatKwh) => {
      const e = normGtin(a && a.ean);
      if (!e) return;
      if (!kaart.has(e)) kaart.set(e, new Map());
      kaart.get(e).set(`${b.id}@${maatKwh ?? ""}`, { id: b.id, maat_kwh: maatKwh });
    };
    for (const a of b.aanbiedingen || []) zet(a, null);
    for (const m of b.maten || []) for (const a of (m && m.aanbiedingen) || []) zet(a, maatVan(b, m.kwh));
  }
  return kaart;
}

/**
 * Bepaalt per feeditem bij welke batterij (en eventueel welke maat) het hoort.
 * Geeft { gekoppeld: [{item, batterij, maat_kwh, via}], zonderMatch: [{item, reden}] }.
 */
export function koppel(items, batterijen, koppeling) {
  const perId = new Map(batterijen.map((b) => [b.id, b]));
  const eans = eansPerBatterij(batterijen);
  const gekoppeld = [];
  const zonderMatch = [];
  for (const item of items) {
    const viaMpn = item.mpn ? koppeling.get(normMpn(item.mpn)) : null;
    const g = normGtin(item.gtin);
    const viaGtin = g && eans.has(g) ? [...eans.get(g).values()] : [];
    if (viaGtin.length > 1) {
      zonderMatch.push({ item, reden: `GTIN past bij meer dan één model of maat (${[...eans.get(g).keys()].join(", ")})` });
      continue;
    }
    if (viaMpn && viaGtin.length && viaGtin[0].id !== viaMpn.id) {
      zonderMatch.push({ item, reden: `MPN wijst naar ${viaMpn.id}, GTIN naar ${viaGtin[0].id}` });
      continue;
    }
    const id = viaMpn ? viaMpn.id : viaGtin[0]?.id;
    if (!id) {
      zonderMatch.push({ item, reden: item.mpn ? "MPN niet in de koppeltabel" : "geen MPN of GTIN" });
      continue;
    }
    const batterij = perId.get(id);
    if (!batterij) {
      zonderMatch.push({ item, reden: `koppeltabel noemt ${id}, maar dat model staat niet in de data` });
      continue;
    }
    const maatKwh = maatVan(batterij, (viaMpn || viaGtin[0]).maat_kwh);
    if (viaMpn && viaGtin.length && viaGtin[0].maat_kwh !== maatKwh) {
      zonderMatch.push({ item, reden: `MPN en GTIN wijzen naar een andere maat van ${id}` });
      continue;
    }
    gekoppeld.push({ item, batterij, maat_kwh: maatKwh, via: viaMpn ? "MPN" : "GTIN" });
  }
  // Twee feeditems op dezelfde plek: niet raden welke de juiste is.
  const plek = (k) => `${k.batterij.id}@${k.maat_kwh ?? ""}`;
  const telling = new Map();
  for (const k of gekoppeld) telling.set(plek(k), (telling.get(plek(k)) || 0) + 1);
  const uniek = [];
  for (const k of gekoppeld) {
    if (telling.get(plek(k)) > 1) zonderMatch.push({ item: k.item, reden: `meer feedproducten op ${plek(k)}` });
    else uniek.push(k);
  }
  return { gekoppeld: uniek, zonderMatch };
}

/* De lijst aanbiedingen waar de Rebor-regel in hoort: die van de batterij zelf,
   of die van een maat als de koppeltabel een andere maat noemt. Een maat die
   niet bestaat, wordt niet aangemaakt (geen nieuwe productpagina's). */
export function doelLijst(batterij, maatKwh) {
  if (maatKwh === null || maatKwh === undefined || maatKwh === batterij.capaciteit_kwh) {
    if (!batterij.aanbiedingen) batterij.aanbiedingen = [];
    return batterij.aanbiedingen;
  }
  const maat = (batterij.maten || []).find((m) => m && m.kwh === maatKwh);
  if (!maat) return null;
  if (!maat.aanbiedingen) maat.aanbiedingen = [];
  return maat.aanbiedingen;
}

// Alle Rebor-aanbiedingen in de data, met de lijst waar ze in staan.
export function reborAanbiedingen(batterijen) {
  const uit = [];
  for (const b of batterijen) {
    for (const a of b.aanbiedingen || []) if (a && a.winkel === WINKEL) uit.push({ batterij: b, aanbieding: a, maat_kwh: null });
    for (const m of b.maten || []) {
      for (const a of (m && m.aanbiedingen) || []) if (a && a.winkel === WINKEL) uit.push({ batterij: b, aanbieding: a, maat_kwh: m.kwh });
    }
  }
  return uit;
}

export function dagenOud(datum, vandaag) {
  if (typeof datum !== "string") return Infinity;
  const d = Math.round((new Date(`${vandaag}T12:00:00`) - new Date(`${datum}T12:00:00`)) / 86400000);
  return Number.isFinite(d) ? d : Infinity;
}

/* Voor de generator: haalt aanbiedingen weg van winkels met verberg_na_dagen
   waarvan de prijs langer niet bevestigd is. Ze blijven in data/batterijen.json
   staan (met hun laatste prijs en datum), maar niet op de site. */
export function verbergVerouderd(batterijen, winkels, vandaag) {
  const weg = [];
  const grens = (naam) => {
    const w = (winkels || {})[naam];
    return w && typeof w.verberg_na_dagen === "number" ? w.verberg_na_dagen : null;
  };
  const filter = (b, lijst) => (lijst || []).filter((a) => {
    const g = a && grens(a.winkel);
    if (g === null || g === undefined) return true;
    if (dagenOud(a.datum, vandaag) <= g) return true;
    weg.push({ id: b.id, winkel: a.winkel, datum: a.datum });
    return false;
  });
  for (const b of batterijen) {
    if (b.aanbiedingen) b.aanbiedingen = filter(b, b.aanbiedingen);
    for (const m of b.maten || []) if (m && m.aanbiedingen) m.aanbiedingen = filter(b, m.aanbiedingen);
  }
  return weg;
}

/* ------------------------------------------------------------------ */
/* Verwerken                                                           */
/* ------------------------------------------------------------------ */

/**
 * Zet de feed in de data. `beslis(aanbieding, nieuw, batterij, { lijst, maat_kwh, item })`
 * is de prijscontrole van de prijsupdate: geeft true als het bedrag over mag.
 * Een aanbieding die er nog niet stond, komt daar zonder prijs_eur langs.
 * Geeft een verslag terug; schrijft alleen als droog false is.
 */
export function verwerkFeed(data, items, koppeling, { vandaag, droog = false, beslis = () => true } = {}) {
  const batterijen = data.batterijen || [];
  const { gekoppeld, zonderMatch } = koppel(items, batterijen, koppeling);
  const verslag = { gewijzigd: 0, bijgewerkt: [], nieuw: [], nietOpVoorraad: [], overgeslagen: [], zonderMatch, uitFeed: [], zonderRebor: [] };
  const geraakt = new Set();

  for (const { item, batterij, maat_kwh: maatKwh, via } of gekoppeld) {
    const lijst = doelLijst(batterij, maatKwh);
    if (!lijst) {
      zonderMatch.push({ item, reden: `maat ${maatKwh} kWh bestaat niet bij ${batterij.id}` });
      continue;
    }
    // Hele euro's, zoals de andere prijzen op de site (€ 1.924,95 staat er als 1925).
    let a = lijst.find((x) => x && x.winkel === WINKEL);
    const isNieuw = !a;
    if (!a) a = { winkel: WINKEL };
    geraakt.add(a);

    /* Uitverkocht staat los van de prijs: ook als het bedrag hieronder
       geweigerd wordt, mag een uitverkocht product niet leverbaar blijven. */
    if (!droog && !isNieuw && !opVoorraad(item) && !a.niet_leverbaar) {
      a.niet_leverbaar = true;
      a.niet_leverbaar_door = DOOR;
    }
    const mis = typeof item.prijs_eur !== "number" ? "geen prijs in de feed"
      : !geldigeLink(item.link) ? "link is geen https-adres op shop-rebor.com" : null;
    if (mis) {
      verslag.overgeslagen.push({ id: batterij.id, item, reden: mis });
      continue;
    }
    const prijs = Math.round(item.prijs_eur);
    if (!beslis(a, prijs, batterij, { lijst, maat_kwh: maatKwh, item })) {
      verslag.overgeslagen.push({ id: batterij.id, item, reden: "prijs wijkt te ver af", prijscontrole: true });
      continue;
    }
    if (a.prijs_eur !== prijs) verslag.gewijzigd += 1;
    const velden = {
      winkel: WINKEL,
      prijs_eur: prijs,
      url: item.link,
      datum: vandaag,
      bron: "feed",
      mpn: item.mpn || undefined,
      verzending_eur: typeof item.verzending_eur === "number" ? item.verzending_eur : undefined,
      levertijd: levertijdTekst(item.transit_min, item.transit_max) || undefined,
    };
    if (!droog) {
      for (const k of ["mpn", "verzending_eur", "levertijd"]) delete a[k];
      for (const [k, v] of Object.entries(velden)) if (v !== undefined) a[k] = v;
      if (opVoorraad(item)) {
        if (a.niet_leverbaar && a.niet_leverbaar_door === DOOR) {
          delete a.niet_leverbaar;
          delete a.niet_leverbaar_door;
        }
      } else if (!a.niet_leverbaar) {
        a.niet_leverbaar = true;
        a.niet_leverbaar_door = DOOR;
      }
      if (isNieuw) lijst.push(a);
    }
    const regel = { id: batterij.id + (maatKwh ? `@${maatKwh}kwh` : ""), prijs, verzending: item.verzending_eur, via, mpn: item.mpn };
    (isNieuw ? verslag.nieuw : verslag.bijgewerkt).push(regel);
    if (!opVoorraad(item)) verslag.nietOpVoorraad.push({ ...regel, beschikbaarheid: item.beschikbaarheid || "onbekend" });
  }

  // Stond Rebor er al, maar zit het product niet meer in de feed: niet meer
  // leverbaar, met de laatste prijs. Komt het terug, dan gaat dat er vanzelf af.
  for (const { batterij, aanbieding } of reborAanbiedingen(batterijen)) {
    if (geraakt.has(aanbieding)) continue;
    verslag.uitFeed.push({ id: batterij.id, prijs: aanbieding.prijs_eur, datum: aanbieding.datum });
    if (!droog && !aanbieding.niet_leverbaar) {
      aanbieding.niet_leverbaar = true;
      aanbieding.niet_leverbaar_door = DOOR;
    }
  }

  const metRebor = new Set(reborAanbiedingen(batterijen).map((r) => r.batterij.id));
  for (const k of gekoppeld) metRebor.add(k.batterij.id);
  verslag.zonderRebor = batterijen.filter((b) => !metRebor.has(b.id)).map((b) => b.id);
  return verslag;
}

/**
 * Feed onbereikbaar of ongeldig: niets aan de prijzen veranderen (de datum
 * blijft "laatst bevestigd op"), maar een Rebor-aanbieding die langer dan de
 * grens niet bevestigd is telt niet meer mee. De generator haalt hem dan ook
 * van de site.
 */
export function markeerVerouderd(data, vandaag, grens = VERBERG_NA_DAGEN, droog = false) {
  const verouderd = [];
  for (const { batterij, aanbieding } of reborAanbiedingen(data.batterijen || [])) {
    if (dagenOud(aanbieding.datum, vandaag) <= grens) continue;
    verouderd.push({ id: batterij.id, datum: aanbieding.datum });
    if (!droog && !aanbieding.niet_leverbaar) {
      aanbieding.niet_leverbaar = true;
      aanbieding.niet_leverbaar_door = DOOR;
    }
  }
  return verouderd;
}

/* Ophalen: een gewone fetch met tijdslimiet. Geen browserterugval: een feed
   is voor machines bedoeld. */
export async function haalFeed(url = FEED_URL, { timeoutMs = 30000, fetcher = fetch } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetcher(url, { signal: controller.signal, headers: { Accept: "application/rss+xml, application/xml, text/xml" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } catch (err) {
    throw new Error(err.name === "AbortError" ? `geen antwoord binnen ${timeoutMs / 1000} s` : err.message);
  } finally {
    clearTimeout(timer);
  }
}
