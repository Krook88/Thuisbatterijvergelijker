/**
 * Controleert de productbestanden van de drie sites tegen DATASCHEMA.md.
 *
 * Waarom: een tikfout in de gegevens faalt stil. "btw_inbegrepen": "false"
 * (als tekst) is voor JavaScript waar, dus een prijs excl. btw wordt dan
 * gewoon als inclusief getoond. "niet_leverbaar_door": "pagina-weg" haalt de
 * prijsupdate nooit meer weg, want die zoekt "pagina weg". En een aanbieding
 * met "prijs-route" in plaats van "prijs_route" doet niets, zonder dat iemand
 * het merkt. De proeven vangen veel, maar lezen de gegevens alleen voor zover
 * ze ze nodig hebben.
 *
 * Wat hier staat is bewust de kleine kern van DATASCHEMA.md: de vorm van een
 * aanbieding (gedeeld door alle sites), het id, de datums en de velden met een
 * vaste reeks waarden. Wat een veld betekent staat in DATASCHEMA.md; dit
 * script houdt alleen bij dat de vorm klopt.
 *
 *   node scripts/dataschema.mjs     (ook onderdeel van npm run controle)
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const WORTEL = join(dirname(fileURLToPath(import.meta.url)), "..");

export const BESTANDEN = [
  { site: "batterijmaatje", bestand: "batterijen.json", lijst: "batterijen" },
  { site: "warmtepompmaatje", bestand: "warmtepompen.json", lijst: "warmtepompen" },
  { site: "zonnestroommaatje", bestand: "panelen.json", lijst: "panelen" },
  { site: "zonnestroommaatje", bestand: "omvormers.json", lijst: "omvormers" },
];

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Alle velden die een aanbieding mag hebben (DATASCHEMA.md, deel 2). Een
// onbekende sleutel is bijna altijd een tikfout, en die doet stil niets.
const AANBIEDING_VELDEN = new Set([
  "winkel", "url", "prijs_eur", "datum", "btw_inbegrepen", "omvat",
  "prijs_controle", "prijs_controle_reden", "niet_leverbaar", "niet_leverbaar_door",
  "niet_leverbaar_reden", "weg_sinds", "afwijking", "prijs_route", "prijs_variant", "ean", "affiliate_url",
  // Alleen uit een productfeed (batterijmaatje, Rebor): zie sites/batterijmaatje/scripts/rebor-feed.mjs.
  "bron", "mpn", "verzending_eur", "levertijd",
  // Alleen batterijmaatje: tijdelijke winkelactie, verdwijnt vanzelf na actie.tot.
  "actie",
]);

const ROUTES = new Set([
  "structured data", "json in de pagina", "meta-tag", "prijsveld in de pagina",
  "zichtbare tekst", "gekozen variant", "bij variant",
]);

// Velden met een vaste reeks waarden, per site. Een nieuwe waarde is prima,
// maar dan hoort de code die het veld leest hem te kennen; voeg hem hier toe
// en in DATASCHEMA.md tegelijk.
const VASTE_WAARDEN = {
  batterijmaatje: {
    vermogen_conditie: ["continu", "max", "stopcontact", "vaste-aansluiting", "onbekend"],
    capaciteit_soort: ["bruikbaar", "nominaal", "onbekend"],
    rendement_soort: ["ac", "accu", "zonzijde"],
    type: ["plug-in", "ac-gekoppeld", "hybride"],
    installatie: ["zelf", "installateur"],
    fase: ["1-fase", "3-fase", "beide"],
  },
  warmtepompmaatje: {
    vermogen_conditie: ["Prated", "A7/W35", "onbekend"],
    scop_conditie: ["35", "55", "onbekend"],
    type: ["hybride", "all-electric"],
    fase: ["1-fase", "3-fase", "beide"],
  },
  zonnestroommaatje: {
    type: ["micro", "optimizer", "hybride", "string"],
  },
};

function isDatum(w) {
  return typeof w === "string" && DATUM.test(w) && !Number.isNaN(Date.parse(`${w}T12:00:00Z`));
}

function isHttps(w) {
  return typeof w === "string" && /^https:\/\/[^\s]+$/.test(w);
}

/** Geeft een lijst met bevindingen voor één aanbieding. */
export function controleerAanbieding(o, site) {
  const fout = [];
  if (!o || typeof o !== "object") return ["is geen object"];
  for (const k of Object.keys(o)) if (!AANBIEDING_VELDEN.has(k)) fout.push(`onbekend veld "${k}"`);
  if (typeof o.winkel !== "string" || !o.winkel.trim()) fout.push("winkel ontbreekt");
  if (!isHttps(o.url)) fout.push(`url is geen https-adres (${JSON.stringify(o.url)})`);
  if ("prijs_eur" in o && o.prijs_eur !== null && !(Number.isInteger(o.prijs_eur) && o.prijs_eur > 0)) {
    fout.push(`prijs_eur is geen positief geheel getal (${JSON.stringify(o.prijs_eur)})`);
  }
  if ("datum" in o && o.datum !== null && !isDatum(o.datum)) fout.push(`datum is geen JJJJ-MM-DD (${JSON.stringify(o.datum)})`);
  if ("btw_inbegrepen" in o && o.btw_inbegrepen !== false) fout.push("btw_inbegrepen mag alleen false zijn (of weg)");
  if ("niet_leverbaar" in o && o.niet_leverbaar !== true) fout.push("niet_leverbaar mag alleen true zijn (of weg)");
  if ("niet_leverbaar_door" in o) {
    if (!["voorraad", "pagina weg", "prijs wijkt af", "feed"].includes(o.niet_leverbaar_door)) fout.push(`niet_leverbaar_door onbekend (${JSON.stringify(o.niet_leverbaar_door)})`);
    if (o.niet_leverbaar !== true) fout.push("niet_leverbaar_door zonder niet_leverbaar");
  }
  if ("weg_sinds" in o && !isDatum(o.weg_sinds)) fout.push("weg_sinds is geen JJJJ-MM-DD");
  if ("bron" in o && o.bron !== "feed") fout.push(`bron mag alleen "feed" zijn`);
  if ("verzending_eur" in o && !(typeof o.verzending_eur === "number" && o.verzending_eur >= 0)) fout.push("verzending_eur is geen bedrag");
  if (o.niet_leverbaar_door === "feed" && o.bron !== "feed") fout.push('niet_leverbaar_door "feed" zonder bron "feed"');
  if ("afwijking" in o) {
    const a = o.afwijking;
    if (!a || typeof a.prijs !== "number" || !isDatum(a.sinds) || !isDatum(a.laatst) || !Number.isInteger(a.runs)) fout.push("afwijking moet { prijs, sinds, laatst, runs } zijn");
  }
  if ("prijs_controle" in o && o.prijs_controle !== "handmatig") fout.push(`prijs_controle mag alleen "handmatig" zijn`);
  if ("prijs_route" in o) {
    if (!ROUTES.has(o.prijs_route)) fout.push(`prijs_route onbekend (${JSON.stringify(o.prijs_route)})`);
    // De prijsscripts van de andere twee sites geven het veld niet door.
    if (site !== "batterijmaatje") fout.push("prijs_route werkt alleen op batterijmaatje");
    if (o.prijs_route === "bij variant" && !(typeof o.prijs_variant === "string" && o.prijs_variant.trim())) {
      fout.push('prijs_route "bij variant" zonder prijs_variant');
    }
  }
  if ("ean" in o && !(typeof o.ean === "string" && /^\d{13}$/.test(o.ean))) fout.push("ean is geen tekst van 13 cijfers");
  if ("affiliate_url" in o && !isHttps(o.affiliate_url)) fout.push("affiliate_url is geen https-adres");
  if ("actie" in o) {
    const a = o.actie || {};
    if (site !== "batterijmaatje") fout.push("actie werkt alleen op batterijmaatje");
    if (typeof a.tekst !== "string" || !a.tekst.trim()) fout.push("actie zonder tekst");
    if (!isDatum(a.tot)) fout.push("actie.tot is geen JJJJ-MM-DD; zonder einddatum verdwijnt de tekst nooit");
    if ("van" in a && !(isDatum(a.van) && a.van <= a.tot)) fout.push("actie.van is geen JJJJ-MM-DD op of voor actie.tot");
    if (("code" in a || "korting_procent" in a) && !(typeof a.code === "string" && a.code.trim() && a.korting_procent > 0 && a.korting_procent < 100)) fout.push("actie.code en actie.korting_procent horen bij elkaar");
    if ("link" in a && !isHttps(a.link)) fout.push("actie.link is geen https-adres");
    if ("link" in a && !(a.link_tekst && String(a.tekst).includes(a.link_tekst))) fout.push("actie.link_tekst staat niet in actie.tekst");
  }
  return fout;
}

/** Geeft een lijst met bevindingen voor een heel productbestand. */
export function controleerBestand(data, { site, lijst }) {
  const fout = [];
  if (!data || !Array.isArray(data[lijst])) return [`lijst "${lijst}" ontbreekt`];
  if ("laatst_bijgewerkt" in data && !isDatum(data.laatst_bijgewerkt)) fout.push("laatst_bijgewerkt is geen JJJJ-MM-DD");
  const ids = new Set();
  const vast = VASTE_WAARDEN[site] || {};
  for (const [i, p] of data[lijst].entries()) {
    const naam = p && typeof p.id === "string" ? p.id : `#${i}`;
    const meld = (t) => fout.push(`${naam}: ${t}`);
    if (!p || typeof p !== "object") { meld("is geen object"); continue; }
    if (typeof p.id !== "string" || !ID.test(p.id)) meld("id mag alleen kleine letters, cijfers en koppeltekens bevatten");
    else if (ids.has(p.id)) meld("id komt twee keer voor");
    ids.add(p.id);
    for (const veld of ["merk", "model"]) if (typeof p[veld] !== "string" || !p[veld].trim()) meld(`${veld} ontbreekt`);
    if ("richtprijs_eur" in p && p.richtprijs_eur !== null && !(Number.isInteger(p.richtprijs_eur) && p.richtprijs_eur > 0)) {
      meld(`richtprijs_eur is geen positief geheel getal (${JSON.stringify(p.richtprijs_eur)})`);
    }
    if ("prijs_datum" in p && p.prijs_datum !== null && !isDatum(p.prijs_datum)) meld("prijs_datum is geen JJJJ-MM-DD");
    if ("prijs_controle" in p && p.prijs_controle !== "handmatig") meld(`prijs_controle mag alleen "handmatig" zijn`);
    // Als tekst is "false" waar, en dan blijft een product zonder actuele prijs
    // op de site staan (kern/scripts/zichtbaar.mjs vergelijkt met true).
    if ("prijs_uit_offerte" in p && p.prijs_uit_offerte !== true) meld("prijs_uit_offerte mag alleen true zijn; laat het veld anders weg");
    // Koppel-score: losse tekst telt als "deels" (1 punt). Een tekst die met
    // "geen" of "niet" begint zegt het tegendeel; dan hoort er een object met
    // status "nee" (of "deels") te staan, anders krijgt hij een punt dat hij
    // volgens zijn eigen uitleg niet verdient.
    if (site === "batterijmaatje") for (const veld of ["homey", "home_assistant", "dynamisch_contract"]) {
      if (typeof p[veld] === "string" && /^(geen|niet|nee)\b/i.test(p[veld].trim())) meld(`${veld} begint met "${p[veld].trim().split(/\s/)[0]}"; gebruik {status, tekst}`);
    }
    // Getallen waarop de vergelijker sorteert; een toelichting hoort in het
    // bijbehorende _toelichting-veld, anders sorteert "10.000 (fabrieksopgave)"
    // als tekst.
    for (const veld of ["cycli", "garantie_jaar"]) {
      if (veld in p && p[veld] !== null && !(Number.isInteger(p[veld]) && p[veld] > 0)) meld(`${veld} is geen positief geheel getal (${JSON.stringify(p[veld])}); zet de tekst in ${veld === "cycli" ? "cycli_toelichting" : "garantie_toelichting"}`);
    }
    if ("scop_55" in p && !(typeof p.scop_55 === "number" && p.scop_55 > 1 && p.scop_55 < 7)) meld(`scop_55 is geen SCOP tussen 1 en 7 (${JSON.stringify(p.scop_55)})`);
    if ("scop_55" in p && !(typeof p.scop_55_bron === "string" && p.scop_55_bron.trim())) meld("scop_55 zonder scop_55_bron");
    // Maten van één systeem (REDACTIE.md, capaciteitsvarianten). Oplopend,
    // met de maat waar de prijs van de regel bij hoort erin, en niet groter dan
    // uitbreidbaar_tot_kwh: anders toont de kaart een maat die het filter niet
    // kent, of een prijs bij een uitvoering die niet bestaat.
    if (site === "batterijmaatje" && "maten" in p) {
      const MAAT_VELDEN = new Set(["kwh", "nominaal_kwh", "opbouw", "prijs_eur", "prijs_datum", "aanbiedingen"]);
      if (!Array.isArray(p.maten) || p.maten.length < 2) meld("maten is geen lijst van minstens twee uitvoeringen");
      else {
        let vorige = 0;
        for (const m of p.maten) {
          if (!m || typeof m.kwh !== "number" || m.kwh <= 0) { meld("maten: elke uitvoering heeft een positief kwh"); continue; }
          for (const k of Object.keys(m)) if (!MAAT_VELDEN.has(k)) meld(`maten: onbekend veld "${k}"`);
          if (m.kwh <= vorige) meld(`maten: niet oplopend bij ${m.kwh}`);
          vorige = m.kwh;
          if ("nominaal_kwh" in m && !(typeof m.nominaal_kwh === "number" && m.nominaal_kwh >= m.kwh)) meld(`maten: nominaal_kwh kleiner dan kwh bij ${m.kwh}`);
          if ("prijs_eur" in m && !(Number.isInteger(m.prijs_eur) && m.prijs_eur > 0)) meld(`maten: prijs_eur is geen positief geheel getal bij ${m.kwh}`);
          if ("prijs_datum" in m && !isDatum(m.prijs_datum)) meld(`maten: prijs_datum is geen JJJJ-MM-DD bij ${m.kwh}`);
          if ("aanbiedingen" in m) {
            if (!Array.isArray(m.aanbiedingen)) meld(`maten: aanbiedingen is geen lijst bij ${m.kwh}`);
            else for (const o of m.aanbiedingen) for (const t of controleerAanbieding(o, site)) meld(`maten ${m.kwh} kWh @ ${o?.winkel ?? "aanbieding"}: ${t}`);
          }
        }
        if (typeof p.capaciteit_kwh === "number" && !p.maten.some((m) => m && Math.abs(m.kwh - p.capaciteit_kwh) < 0.01)) meld("maten: capaciteit_kwh staat er niet tussen");
        const grootste = p.maten[p.maten.length - 1];
        if (grootste && typeof p.uitbreidbaar_tot_kwh === "number" && grootste.kwh > p.uitbreidbaar_tot_kwh + 0.01) meld("maten: grootste maat is groter dan uitbreidbaar_tot_kwh");
      }
    }
    // Losse uitbreidingsaccu's bij een batterij (DATASCHEMA.md). Geen eigen
    // product: ze staan als regel bij de batterij waar ze op passen, met eigen
    // aanbiedingen die de prijscheck net zo naloopt.
    if (site === "batterijmaatje" && "uitbreidingen" in p) {
      const VELDEN = new Set(["naam", "kwh", "max_per_unit", "aanbiedingen"]);
      if (!Array.isArray(p.uitbreidingen)) meld("uitbreidingen is geen lijst");
      else for (const u of p.uitbreidingen) {
        if (!u || typeof u.naam !== "string" || !u.naam.trim()) { meld("uitbreidingen: naam ontbreekt"); continue; }
        for (const k of Object.keys(u)) if (!VELDEN.has(k)) meld(`uitbreidingen ${u.naam}: onbekend veld "${k}"`);
        if (!(typeof u.kwh === "number" && u.kwh > 0)) meld(`uitbreidingen ${u.naam}: kwh is geen positief getal`);
        if ("max_per_unit" in u && !(Number.isInteger(u.max_per_unit) && u.max_per_unit > 0)) meld(`uitbreidingen ${u.naam}: max_per_unit is geen positief geheel getal`);
        if (!Array.isArray(u.aanbiedingen)) { meld(`uitbreidingen ${u.naam}: aanbiedingen is geen lijst`); continue; }
        for (const o of u.aanbiedingen) for (const t of controleerAanbieding(o, site)) meld(`uitbreidingen ${u.naam} @ ${o?.winkel ?? "aanbieding"}: ${t}`);
      }
    }
    for (const [veld, waarden] of Object.entries(vast)) {
      if (veld in p && p[veld] !== null && !waarden.includes(p[veld])) meld(`${veld} heeft een onbekende waarde (${JSON.stringify(p[veld])})`);
    }
    if (typeof p.afbeelding === "string" && !/^https?:\/\//.test(p.afbeelding) && site) {
      if (!existsSync(join(WORTEL, "sites", site, p.afbeelding))) meld(`afbeelding ${p.afbeelding} bestaat niet`);
    }
    if ("aanbiedingen" in p) {
      if (!Array.isArray(p.aanbiedingen)) { meld("aanbiedingen is geen lijst"); continue; }
      const winkels = new Set();
      for (const o of p.aanbiedingen) {
        for (const t of controleerAanbieding(o, site)) meld(`${o?.winkel ?? "aanbieding"}: ${t}`);
        // De winkelnaam is deel van de sleutel in prijsverloop.json en
        // prijs-aandacht.json; twee keer dezelfde winkel loopt daar door elkaar.
        if (o && winkels.has(o.winkel)) meld(`winkel "${o.winkel}" staat er twee keer`);
        if (o) winkels.add(o.winkel);
      }
    }
  }
  return fout;
}

function hoofd() {
  let totaal = 0;
  for (const b of BESTANDEN) {
    const pad = join(WORTEL, "sites", b.site, "data", b.bestand);
    const data = JSON.parse(readFileSync(pad, "utf8"));
    const fout = controleerBestand(data, b);
    totaal += fout.length;
    if (fout.length) {
      console.error(`\n${b.site}/data/${b.bestand}: ${fout.length} bevinding(en)`);
      for (const f of fout) console.error(`  - ${f}`);
    } else {
      console.log(`${b.site}/data/${b.bestand}: in orde (${data[b.lijst].length} producten)`);
    }
  }
  if (totaal) {
    console.error(`\n${totaal} bevinding(en). Zie DATASCHEMA.md voor wat elk veld mag bevatten.`);
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) hoofd();
