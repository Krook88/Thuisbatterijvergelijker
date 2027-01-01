#!/usr/bin/env node
/**
 * Genereert statische detailpagina's per batterij in /batterij/<id>.html
 * op basis van data/batterijen.json, en herbouwt sitemap.xml.
 *
 * Wordt lokaal gedraaid bij wijzigingen en dagelijks door de
 * prijsupdate-workflow, zodat prijzen op de pagina's actueel blijven.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { paginaStand, lastmodMaker } from "./sitemap-datum.mjs";
import { houdbaarTot } from "./prijs-houdbaarheid.mjs";
import { verdeel, verborgenPagina, aantalWinkels, zonderPrijsHtml, zetZonderPrijs, zonderOudeWinkelprijzen, vergeetWinkels } from "./zichtbaar.mjs";
import { zetStatistiekOveral } from "./statistiek.mjs";
import { zetVoorladenOveral } from "./voorladen.mjs";
import { zetKruimelpadOveral, indexeerbarePaginas } from "./kruimelpad.mjs";
import { zetZoekOveral, schrijfIndex } from "./zoekindex.mjs";
import { salderingVolgensDatum, OVERGANG, WISSELS_PER_PAGINA } from "./saldering-na-2027.mjs";
import { kiesParen } from "./paren.mjs";
import { prijsdalingen, afgeslotenWeken, dagenTerug, rss, DREMPEL as DALING_DREMPEL } from "./prijsdalingen.mjs";
import * as Uitleg from "./uitleg.mjs";
import { deelbeeldMaker, delenHtml } from "./delen.mjs";
import { verbergVerouderd } from "./rebor-feed.mjs";

// Dezelfde prijslogica en iconen als de browser gebruikt, zodat een
// batterijpagina nooit een ander bedrag of ander icoon toont dan de vergelijker.
const vereis = createRequire(import.meta.url);
const Prijs = vereis("../assets/prijs.js");
const Rekenkern = vereis("../assets/rekenkern.js");
const Contracten = vereis("../assets/contracten.js");
const Iconen = vereis("../assets/iconen.js");
const Kaart = vereis("../assets/kaart.js");
const DagmaatMaten = vereis("../assets/dagmaat.js");
const PrijsGrafiek = vereis("../assets/prijsgrafiek.js");

/* Het prijsalarm onder het prijsverloop: een mail zodra de beste winkelprijs
   op of onder een bedrag komt. Het versturen doet api/prijsalarm.js, het
   formulier assets/prijsalarm.js. Zonder bedrag geldt elke daling. */
function prijsalarmHtml(b) {
  const a = Prijs.beste(b);
  const nu = a && !a.is_richtprijs && !Prijs.prijsAchteraan(b) ? Prijs.vergelijkPrijs(a) : null;
  const leeg = nu ? `Leeg laten: bij elke daling onder ${eur(nu)}.` : "Er is nu geen winkelprijs, dus vul een bedrag in.";
  return `<h2 id="prijsalarm">Prijsalarm</h2>
  <p>Laat je e-mailadres achter, dan krijg je een mail zodra de beste winkelprijs op of onder jouw bedrag komt. Je bevestigt eerst via een mail en stopt via de link onderaan elke mail. Meer in de <a href="/privacy.html#prijsalarm">privacyverklaring</a>. Wil je alle modellen volgen, kijk dan bij de <a href="/prijsdalingen.html">prijsdalingen van deze week</a>.</p>
  <div class="prijsalarm-actie waarschuwing-kader" id="prijsalarmActie" hidden></div>
  <form class="contact-formulier prijsalarm-formulier" id="prijsalarmFormulier" data-batterij="${esc(b.id)}" novalidate>
    <div class="veld">
      <label for="prijsalarmEmail">Je e-mailadres</label>
      <input id="prijsalarmEmail" name="email" type="email" maxlength="254" autocomplete="email" required>
    </div>
    <div class="veld">
      <label for="prijsalarmDrempel">Mail me bij dit bedrag of lager (euro, incl. btw)</label>
      <input id="prijsalarmDrempel" name="drempel" type="text" inputmode="numeric" maxlength="8"${nu ? ` placeholder="${Math.round(nu * 0.9)}"` : ""}>
      <small>${leeg}</small>
    </div>
    <div class="honingpot" aria-hidden="true">
      <label for="prijsalarmWebsite">Website (niet invullen)</label>
      <input id="prijsalarmWebsite" name="website" type="text" tabindex="-1" autocomplete="off">
    </div>
    <button class="knop" type="submit">Zet het prijsalarm aan</button>
    <p class="formulier-status" role="status" aria-live="polite"></p>
  </form>`;
}
PrijsGrafiek.laad(JSON.parse(readFileSync(new URL("../data/prijsverloop.json", import.meta.url), "utf8")));

// Hoe de capaciteit in lopende tekst verschijnt.
//
// Sinds de bruikbare capaciteit de norm is, verdween de bruto maat van de
// pagina - en dat is precies het getal waarop mensen zoeken. Een Marstek Venus
// E heet in elke webshop "5,12 kWh"; wie daarop googelt vond ons daarna niet
// meer, want op onze pagina stond alleen nog 4,6. De bruikbare maat blijft
// leidend, de bruto maat staat erachter zodat beide vindbaar zijn.
function capaciteitInTekst(b) {
  const bruikbaar = `${nl(b.capaciteit_kwh)} kWh`;
  const nominaal = b.capaciteit_nominaal_kwh;
  if (!nominaal || Math.abs(nominaal - b.capaciteit_kwh) < 0.005) return bruikbaar;
  return `${bruikbaar} bruikbaar (${nl(nominaal)} kWh bruto)`;
}


// Het merkicoon staat in de kop en de voet van elke pagina.
const ICOON_LOGO = Iconen.svg("batterij", { klasse: "icoon-groot" });

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const SITE = "https://batterijmaatje.nl";
const deelbeeld = deelbeeldMaker(ROOT, SITE);
// MAATJE_VANDAAG=2027-01-02 laat de generator rekenen alsof het die dag is;
// alleen om datumafhankelijke tekst vooraf te bekijken.
const VANDAAG = process.env.MAATJE_VANDAAG || new Date().toISOString().slice(0, 10);

/* Een Set met paden beperkt de nieuwe merk-, capaciteits-, aansluitings- en
   vergelijkingspagina's tot die paden, om een opzet eerst als voorbeeld te
   bekijken. null maakt alles wat de gegevens dragen. */
const VOORBEELDEN = null;
/* Het jaartal in een titel is een verskeurmerk: "(2026)" nodigt uit tot
   klikken zolang het 2026 is, en werkt op 1 januari tegen ons. Daarom komt het
   uit de kalender en niet uit de tekst - de dagelijkse prijsrun bouwt deze
   pagina's toch al opnieuw, dus rolt het vanzelf om.

   Alleen voor titels die "de stand van nu" betekenen. Een jaartal dat bij een
   wet of een subsidiebedrag hoort blijft staan waar het staat: dat is een
   feit, geen keurmerk, en dat mag niet meebewegen. */
const JAAR = new Date().getFullYear();
/* Versienummer achter css/js-links: dwingt browsers om na een wijziging het
   nieuwe bestand op te halen in plaats van een oude kopie uit de cache.

   Het stond hier als losse constante, en dat ging een keer mis: de stylesheet
   werd verbouwd, de handgeschreven pagina's kregen een nieuw nummer, en de
   59 pagina's die dit script maakt zetten er stilletjes het oude nummer weer
   in. Bezoekers kregen daardoor nieuwe HTML met een stylesheet van maximaal
   zeven dagen oud - op warmtepompmaatje leverde dat een onleesbare link op.

   Nu is style.css de enige plek waar het nummer staat: dit script leest het
   daar uit de @import. Bumpen doe je dus in style.css, en dan pakt zowel de
   pagina als de generator hetzelfde op. kern-verdelen --controleer bewaakt
   dat ze gelijk blijven. */
function assetVersie() {
  const css = readFileSync(resolve(ROOT, "assets/style.css"), "utf8");
  const m = css.match(/@import url\("[^"]*\.css\?v=([A-Za-z0-9]+)"\)/);
  if (!m) throw new Error("Geen ?v= gevonden in de @import van assets/style.css.");
  return m[1];
}

const ASSET_VERSIE = assetVersie();

const data = JSON.parse(readFileSync(resolve(ROOT, "data/batterijen.json"), "utf8"));
// Gegevens per winkel (data.winkels), voor de commissielink en de rel van de links.
Kaart.zetWinkels(data.winkels);
/* Commissielinks uit de centrale affiliate_param van de winkel (data.winkels).
   In data/batterijen.json staat bij zo'n aanbieding alleen de gewone `url`;
   hier komt de affiliate_url erbij, voor de pagina's én data/site/batterijen.json.
   Een aanbieding die al een eigen affiliate_url heeft, houdt die. */
for (const b of data.batterijen || []) {
  for (const a of [...(b.aanbiedingen || []), ...(b.uitbreidingen || []).flatMap((u) => u.aanbiedingen || []), ...(b.maten || []).flatMap((m) => (m && m.aanbiedingen) || [])]) {
    if (a && !a.affiliate_url) {
      const link = Kaart.affiliateUrl(a);
      if (link) a.affiliate_url = link;
    }
  }
}

/* Een winkelactie buiten zijn dagen (aanbieding.actie, voor `van` of na `tot`) gaat er hier uit, dus
   ook uit data/site/. In data/batterijen.json mag hij blijven staan. */
for (const b of data.batterijen || []) {
  for (const a of b.aanbiedingen || []) {
    if (a && a.actie && !Kaart.actieGeldig(a, VANDAAG)) delete a.actie;
  }
}

/* Het scriptje haalt de tekst ook weg als de pagina na de laatste dag nog niet
   opnieuw gebouwd is, of uit een cache komt. */
function actiesHtml(b) {
  return (b.aanbiedingen || []).filter((a) => Kaart.actieGeldig(a, VANDAAG) && !a.actie.code).map((a) =>
    `\n  <p data-actie-tot="${esc(a.actie.tot)}">${Kaart.actieHtml(a, VANDAAG)}</p><script>(function(s){var p=s.previousElementSibling;if(new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Amsterdam",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())>p.dataset.actieTot)p.remove()})(document.currentScript)</script>`,
  ).join("");
}

/* Alleen batterijen met een prijs die in de afgelopen 14 weken bevestigd is
   staan op de site; zie kern/scripts/zichtbaar.mjs. Vanaf hier ziet het hele
   script alleen die lijst: de kaarten, de tellingen, de vergelijkingen en de
   sitemap. De browser krijgt dezelfde lijst via data/site/batterijen.json. */
/* Een winkel met verberg_na_dagen (Rebor, prijzen uit een feed) verdwijnt bij
   een product zodra die prijs langer niet bevestigd is; zie scripts/rebor-feed.mjs. */
for (const v of verbergVerouderd(data.batterijen || [], data.winkels, VANDAAG)) {
  console.log(`  ~ ${v.id} @ ${v.winkel}: prijs van ${v.datum || "onbekend"} te oud, niet getoond`);
}
const { zichtbaar: ZICHTBAAR, verborgen: VERBORGEN } = verdeel(data.batterijen || [], VANDAAG);
data.batterijen = ZICHTBAAR;

/* Een winkelprijs die langer dan een maand niet bevestigd is gaat eruit zolang
   een andere winkel wel een verse heeft; zie kern/scripts/zichtbaar.mjs. */
{
  const weg = zonderOudeWinkelprijzen(data.batterijen, VANDAAG);
  for (const w of weg) console.log(`  ~ ${w.id} @ ${w.winkel}: prijs van ${w.datum} ouder dan een maand, niet getoond`);
  PrijsGrafiek.laad(vergeetWinkels(JSON.parse(readFileSync(new URL("../data/prijsverloop.json", import.meta.url), "utf8")), data.batterijen, weg));
}
for (const { product, reden } of VERBORGEN) console.log(`  ~ ${product.id} staat er niet op: ${reden}`);

/* Hoeveel batterijen noodstroom kunnen, geteld zoals de kaart het toont.
   Staat hier en niet als vast getal in de tekst, want een hand-geschreven
   aantal in een gegenereerde alinea veroudert stil - dat is op deze site al
   drie keer gebeurd ("30 pompen", "14 panelen", "7 van de 14 glas-glas"). */
const noodstroomTelling = (() => {
  const lijst = data.batterijen || [];
  const stand = (v) => {
    if (v === undefined || v === null) return "onbekend";
    if (v === true) return "ja";
    if (v === false) return "nee";
    if (typeof v === "object") return v.status || "deels";
    return String(v).trim() ? "deels" : "nee";
  };
  const uit = { totaal: lijst.length, ja: 0, deels: 0, nee: 0, onbekend: 0 };
  for (const b of lijst) uit[stand(b.noodstroom)] += 1;
  // De zin noemt vier groepen en een totaal. Telt een status buiten die vier
  // mee, dan klopt de optelling op de pagina niet meer, en dat rekent een
  // lezer na: zo stond er "14 en 17, bij 8 onbekend" bij 42 batterijen.
  const som = uit.ja + uit.deels + uit.nee + uit.onbekend;
  if (som !== uit.totaal) throw new Error(`noodstroom telt ${som} van ${uit.totaal}: onbekende status in de data`);
  return uit;
})();

/* De stand van de pagina's vóór dit script ze overschrijft. Daarmee kan de
   sitemap straks zeggen welke pagina's echt veranderd zijn, in plaats van elke
   dag alles als vers te melden. Zie kern/scripts/sitemap-datum.mjs. */
const STAND_VOOR = paginaStand(ROOT);
mkdirSync(resolve(ROOT, "batterij"), { recursive: true });

/* ------------------------------------------------------------------ */

const esc = (s) => String(s == null ? "" : s)
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#39;");

const eur = (n) => "€ " + Number(n).toLocaleString("nl-NL", { maximumFractionDigits: 0 });
const nl = (n) => String(n).replace(".", ",");
const eur2 = (n) => "€\u00a0" + Number(n).toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* De tabel "Verkrijgbare maten" op de batterijpagina (batterij.maten).
   Eén regel per systeem in de vergelijker, maar hier zie je wat elke maat
   oplevert: hoeveel je er bruikbaar uit haalt, hoe hij is opgebouwd, wat hij
   kost als die prijs bekend is, en welk deel van een gemiddelde dag hij dekt.
   Een prijs per maat staat er alleen als hij uit een bron komt; anders een
   streepje, geen geschatte vermenigvuldiging. */
/* Losse uitbreidingsaccu's (batterij.uitbreidingen): geen eigen product in de
   vergelijker, wel een regel op de pagina van de batterij waar ze op passen,
   met de winkels op prijs. Een losse accu naast complete batterijen zetten zou
   de vergelijking scheef trekken; hier zie je wat het kost om later op te
   schalen. De prijzen loopt de dagelijkse prijscheck net zo na. */
function uitbreidingenHtml(b) {
  const lijst = (b.uitbreidingen || []).filter((u) => (u.aanbiedingen || []).some((a) => a && a.url && !Prijs.nietLeverbaar(a) && typeof a.prijs_eur === "number"));
  if (!lijst.length) return "";
  const rijen = [];
  for (const u of lijst) {
    for (const a of Kaart.opPrijs(u.aanbiedingen.filter((x) => x && x.url && !Prijs.nietLeverbaar(x) && typeof x.prijs_eur === "number"))) {
      const prijs = Prijs.vergelijkPrijs(a);
      rijen.push(`<tr><td>${esc(u.naam)}</td><td class="getal">${nl(u.kwh)} kWh</td><td><a href="${esc(Kaart.koopUrl(a))}" target="_blank" rel="${Kaart.koopRel(a)}">${esc(Kaart.winkelNaam(a))}</a></td><td class="getal"><b>${eur(prijs)}</b></td><td class="getal">${eur(Math.round(prijs / u.kwh))}</td><td>${a.datum ? esc(datumKort(a.datum)) : ""}</td></tr>`);
    }
  }
  const uitleg = lijst.map((u) => `${esc(u.naam)} voegt ${nl(u.kwh)} kWh toe${u.max_per_unit ? `, tot ${u.max_per_unit} per unit` : ""}`).join("; ");
  const commissie = lijst.some((u) => u.aanbiedingen.some((a) => a && a.affiliate_url));
  return `<h2 id="uitbreiding">Uitbreiding los kopen</h2>
  <p>Begin je met één unit, dan kun je later opslag bijkopen. ${uitleg}. Zo'n accu past alleen op batterijen uit dezelfde reeks en staat daarom niet als eigen batterij in de vergelijker.</p>
  <div class="tabel-blok">
  <table class="data-tabel">
    <thead><tr><th>Uitbreiding</th><th class="getal">Extra opslag</th><th>Winkel</th><th class="getal">Prijs</th><th class="getal">Per kWh</th><th>Gecontroleerd</th></tr></thead>
    <tbody>
      ${rijen.join("\n      ")}
    </tbody>
  </table>
  </div>
  <p class="datum-stempel">Prijzen incl. btw, zonder verzendkosten; de prijs op de website van de winkel is altijd leidend.</p>${commissie ? `\n  <p class="datum-stempel disclosure">${esc(Kaart.DISCLOSURE)} <a href="/over-ons.html#commissie">Uitleg</a></p>` : ""}
`;
}

const datumKort = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" });
function matenTabelHtml(b) {
  const lijst = Prijs.matenMetPrijs(b);
  if (!lijst || lijst.length < 2) return "";
  const m = lijst.map((x) => x.maat);
  const bruikbaar = Prijs.capaciteitBevestigd(b);
  const metBruto = m.some((x) => typeof x.nominaal_kwh === "number" && Math.abs(x.nominaal_kwh - x.kwh) >= 0.005);
  const metOpbouw = m.some((x) => x.opbouw);
  let samengesteld = false, metWinkel = false, metCommissie = false;
  const rijen = lijst.map(({ maat: x, prijs: p }) => {
    const deze = p && p.soort === "regel";
    const perKwh = p ? Math.round(p.prijs / x.kwh) : null;
    const d = DagmaatMaten.bereken({ capaciteit: x.kwh, bevestigd: bruikbaar });
    const dag = d ? (d.over > 0 ? "hele dag" : `${Math.round(d.deel * 100)}%`) : "";
    let prijsCel = "&ndash;", herkomst = "";
    if (p) {
      prijsCel = eur(p.prijs);
      if (p.soort === "winkel" && p.aanbieding && p.aanbieding.url) {
        metWinkel = true;
        if (p.aanbieding.affiliate_url) metCommissie = true;
        prijsCel = `<a href="${esc(Kaart.koopUrl(p.aanbieding))}" target="_blank" rel="${Kaart.koopRel(p.aanbieding)}">${eur(p.prijs)}</a>`;
        herkomst = `bij ${esc(Kaart.winkelNaam(p.aanbieding))}${p.aanbieding.datum ? `, ${esc(datumKort(p.aanbieding.datum))}` : ""}`;
      } else if (p.soort === "samengesteld") {
        samengesteld = true;
        herkomst = `<span title="Basis ${esc(eur(p.basis))} plus ${p.aantal} &times; ${esc(p.uitbreiding)}">samengesteld</span>`;
      } else if (p.soort === "bron") {
        herkomst = p.datum ? esc(datumKort(p.datum)) : "";
      } else if (deze) {
        herkomst = "prijs hierboven";
      }
    }
    return `<tr${deze ? ' class="maat-deze"' : ""}><td class="getal">${nl(Math.round(x.kwh * 100) / 100)} kWh</td>${metBruto ? `<td class="getal">${typeof x.nominaal_kwh === "number" ? `${nl(x.nominaal_kwh)} kWh` : ""}</td>` : ""}${metOpbouw ? `<td>${esc(x.opbouw || "")}</td>` : ""}<td class="getal"><b>${prijsCel}</b>${herkomst ? `<br><small>${herkomst}</small>` : ""}</td><td class="getal">${perKwh ? eur(perKwh) : "&ndash;"}</td><td class="getal">${dag}</td></tr>`;
  }).join("\n      ");
  const verder = b.uitbreidbaar_tot_kwh && b.uitbreidbaar_tot_kwh > m[m.length - 1].kwh + 0.005
    ? ` Met meer modules of torens kom je tot ${nl(b.uitbreidbaar_tot_kwh)} kWh.` : "";
  const leeg = lijst.some((x) => !x.prijs);
  const noten = [
    samengesteld ? "Een samengestelde prijs is de goedkoopste prijs van de basisunit plus het aantal losse uitbreidingsaccu's tegen hun goedkoopste winkelprijs (zie <a href=\"#uitbreiding\">Uitbreiding los kopen</a>). Die kunnen bij verschillende winkels liggen." : "",
    leeg ? "Een streepje bij de prijs betekent dat ik voor die maat geen winkelprijs heb; vraag hem na bij de winkel of installateur." : "",
    `"Dekt van een dag" rekent met ${DagmaatMaten.VERBRUIK_STANDAARD.toLocaleString("nl-NL")} kWh per jaar${bruikbaar ? "" : " en ongeveer 90% bruikbaar"}.`,
  ].filter(Boolean).join(" ");
  return `<h2 id="maten">Verkrijgbare maten</h2>
  <p>De ${esc(b.merk)} ${esc(b.model.replace(/\s*\(.*\)\s*$/, ""))} koop je in ${m.length} maten. In de vergelijker staat hij als één regel met de prijs van de ${nl(b.capaciteit_kwh)} kWh; daar kun je ook een andere maat kiezen.${verder}</p>
  <div class="tabel-blok">
  <table class="data-tabel maten-tabel">
    <thead><tr><th class="getal">${bruikbaar ? "Bruikbaar" : "Capaciteit"}</th>${metBruto ? '<th class="getal">Bruto</th>' : ""}${metOpbouw ? "<th>Opbouw</th>" : ""}<th class="getal">Prijs</th><th class="getal">Per kWh</th><th class="getal">Dekt van een dag</th></tr></thead>
    <tbody>
      ${rijen}
    </tbody>
  </table>
  </div>
  <p class="datum-stempel">${noten}</p>${metWinkel && metCommissie ? `\n  <p class="datum-stempel disclosure">${esc(Kaart.DISCLOSURE)} <a href="/over-ons.html#commissie">Uitleg</a></p>` : ""}
`;
}

// ISO-datum (2026-07-13) leesbaar maken als "13 juli 2026"
const datumNL = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });
};

// Zoekmachines tonen ongeveer 60 tekens van een titel en 155 van een
// omschrijving; de rest wordt afgekapt. Dat is meestal net de merknaam of de
// zin die de bezoeker moest overhalen. Deze functies houden daar rekening mee
// in plaats van te hopen dat het past.
const TITEL_MAX = 60;
const OMSCHRIJVING_MAX = 155;
const MERK_ACHTERVOEGSEL = " | Batterijmaatje";

// De merknaam achteraan is prettig voor herkenning, maar niet ten koste van de
// inhoud: past hij niet, dan valt hij weg in plaats van de titel af te kappen.
function titelMetMerk(kern) {
  return kern.length + MERK_ACHTERVOEGSEL.length <= TITEL_MAX ? kern + MERK_ACHTERVOEGSEL : kern;
}

// Kiest de eerste variant die binnen de ruimte past. De modelnaam staat altijd
// vooraan, want daar zoekt de bezoeker op; het achtervoegsel mag wijken.
function besteTitel(varianten) {
  for (const variant of varianten) {
    const metMerk = titelMetMerk(variant);
    if (metMerk.length <= TITEL_MAX) return metMerk;
  }
  return varianten[varianten.length - 1];
}

// Afkappen op een woordgrens, zodat er geen half woord blijft staan.
function kortOmschrijving(tekst, maximum = OMSCHRIJVING_MAX) {
  if (tekst.length <= maximum) return tekst;
  const geknipt = tekst.slice(0, maximum - 1);
  const spatie = geknipt.lastIndexOf(" ");
  return (spatie > maximum * 0.6 ? geknipt.slice(0, spatie) : geknipt).replace(/[,.;:]$/, "") + "\u2026";
}

// Voor titels: de capaciteit tussen haakjes achter een modelnaam is nuttig op
// de pagina zelf, maar vreet de ruimte op in een zoekresultaat.
const naamZonderHaakjes = (b) => volledigeNaam(b).replace(/\s*\([^)]*\)\s*$/, "").trim();

const bestePrijs = Prijs.beste;

/* Een verwijzing naar de zustersite waar hij de lezer verder helpt. Een
   hybride batterij hangt aan de omvormer, dus daar gaat het om; bij een
   stekkerbatterij is de vraag eerder wat de panelen na 2027 nog opleveren. */
const ZON = "https://zonnestroommaatje.nl";
function zonLink(b) {
  if (b.type === "hybride") {
    return `<p>Of een hybride batterij bij je huidige installatie past, hangt af van je omvormer. Op Zonnestroommaatje <a href="${ZON}/omvormers.html" target="_blank" rel="noopener">vergelijk ik omvormers</a> op batterijkoppeling, schaduw en slimme aansturing.</p>`;
  }
  return `<p>Hoeveel zonnestroom er na 1 januari 2027 overblijft om op te slaan, reken ik door op Zonnestroommaatje, onder <a href="${ZON}/hebben-zonnepanelen-nog-zin.html" target="_blank" rel="noopener">hebben zonnepanelen nog zin?</a></p>`;
}
const perKwhInclBtw = Prijs.prijsPerKwh;

function driewaardig(v) {
  // Objectvorm {status, tekst}: officiële ondersteuning ("ja") mét uitlegtekst
  if (v && typeof v === "object") return { status: v.status || "deels", tekst: v.tekst || "" };
  if (v === true) return { status: "ja", tekst: "Ja" };
  if (typeof v === "string" && v.trim()) return { status: "deels", tekst: v };
  // DATASCHEMA.md: null of ontbrekend is "niet bekend", net als in assets/kaart.js.
  // Hier stond eerst "Nee", waardoor een onbekend veld als gemis werd getoond.
  if (v === undefined || v === null) return { status: "onbekend", tekst: "Onbekend" };
  return { status: "nee", tekst: "Nee" };
}

function vierwaardig(v) {
  if (v === undefined || v === null) return { status: "onbekend", tekst: "Onbekend; controleer dit bij de leverancier" };
  return driewaardig(v);
}

function totaalprijsTekst(b) {
  if (!b.totaalprijs_van_eur) return null;
  return eur(b.totaalprijs_van_eur) + (b.totaalprijs_tot_eur ? " tot " + eur(b.totaalprijs_tot_eur) : "");
}

/* Eén vorm voor elk oordeel op een schaal, gelijk aan de kaart en de tabel.
   Sterren stonden hier eerder; die lezen als een recensiecijfer van gebruikers
   terwijl dit een rekensom is die op uitleg.html wordt uitgelegd. */
function waardering(score, max) {
  const n = Math.max(0, Math.min(max, Math.round(Number(score) || 0)));
  const deel = n / max;
  const niveau = deel >= 0.8 ? "hoog" : deel >= 0.5 ? "midden" : "laag";
  return `<span class="waardering niveau-${niveau}" role="img" aria-label="${n} van ${max}"><b>${n}</b><span class="van">/${max}</span></span>`;
}

function sterren(score) {
  const s = Math.max(0, Math.min(5, Math.round(score || 0)));
  const ster = (gevuld) => Iconen.svg("ster", { gevuld });
  return `<span class="sterren-rij" role="img" aria-label="${s} van 5 sterren">${ster(true).repeat(s)}${ster(false).repeat(5 - s)}</span>`;
}

// Koppel-score: zelfde formule als assets/app.js en woordenlijst.html#koppel-score.
// Homey, Home Assistant en dynamisch contract tellen elk: ja = 2, deels = 1, nee = 0.
function koppelScore(b) {
  const punt = (v) => { const s = driewaardig(v).status; return s === "ja" ? 2 : s === "deels" ? 1 : 0; };
  return punt(b.homey) + punt(b.home_assistant) + punt(b.dynamisch_contract);
}

function koppelScoreBadge(b) {
  const score = koppelScore(b);
  const klasse = score >= 5 ? "koppel-hoog" : score >= 3 ? "koppel-midden" : "koppel-laag";
  return `<span class="badge koppel-score ${klasse}" title="Punten voor Homey, Home Assistant en dynamisch contract">${Iconen.svg("koppeling")} Koppel-score ${score}/6</span>`;
}

// Merklogo: officiële logo's uit assets/logos/, geregistreerd in data (merk_logos)
function merkLogoHtml(merk) {
  const logo = (data.merk_logos || {})[merk];
  return logo ? `<img class="merk-logo" src="/${esc(logo)}" alt="" loading="lazy"> ` : "";
}

// Mini-illustraties per batterijtype, in de huisstijl (inkt-teal, teal, amber).
// Eigen tekeningen, dus geen rechtenkwesties.
function typeIllustratie(type) {
  const svgs = {
    "plug-in": `<svg viewBox="0 0 170 120" role="img" aria-label="Stekkerbatterij: batterij met stekker in een gewoon stopcontact" class="type-illustratie">
      <rect x="14" y="26" width="58" height="82" rx="9" fill="#0e4f49"/>
      <rect x="24" y="84" width="38" height="11" rx="3" fill="#2dd4bf"/>
      <rect x="24" y="68" width="38" height="11" rx="3" fill="#2dd4bf"/>
      <rect x="24" y="52" width="38" height="11" rx="3" fill="#2dd4bf" opacity="0.45"/>
      <circle cx="43" cy="38" r="4" fill="#f59e0b"/>
      <path d="M 72 60 C 100 60, 104 74, 124 74" fill="none" stroke="#0a3733" stroke-width="4" stroke-linecap="round"/>
      <rect x="124" y="66" width="14" height="16" rx="3" fill="#0a3733"/>
      <rect x="142" y="52" width="22" height="44" rx="6" fill="#ffffff" stroke="#0a3733" stroke-width="3"/>
      <circle cx="153" cy="68" r="2.6" fill="#0a3733"/>
      <circle cx="153" cy="80" r="2.6" fill="#0a3733"/>
      <text x="14" y="16" font-size="11" font-weight="700" fill="#0a3733">zelf aansluiten</text>
    </svg>`,
    "ac-gekoppeld": `<svg viewBox="0 0 170 120" role="img" aria-label="AC-gekoppelde batterij: aangesloten op de meterkast, werkt naast elk zonnepanelensysteem" class="type-illustratie">
      <rect x="14" y="26" width="58" height="82" rx="9" fill="#0e4f49"/>
      <rect x="24" y="84" width="38" height="11" rx="3" fill="#2dd4bf"/>
      <rect x="24" y="68" width="38" height="11" rx="3" fill="#2dd4bf"/>
      <rect x="24" y="52" width="38" height="11" rx="3" fill="#2dd4bf" opacity="0.45"/>
      <circle cx="43" cy="38" r="4" fill="#f59e0b"/>
      <path d="M 72 66 L 116 66" fill="none" stroke="#0a3733" stroke-width="4" stroke-linecap="round" stroke-dasharray="8 6"/>
      <rect x="116" y="30" width="42" height="78" rx="6" fill="#ffffff" stroke="#0a3733" stroke-width="3"/>
      <circle cx="137" cy="52" r="10" fill="none" stroke="#0f766e" stroke-width="3"/>
      <line x1="137" y1="52" x2="143" y2="46" stroke="#0f766e" stroke-width="3" stroke-linecap="round"/>
      <rect x="126" y="74" width="22" height="8" rx="2" fill="#f59e0b"/>
      <rect x="126" y="88" width="22" height="8" rx="2" fill="#0f766e" opacity="0.4"/>
      <text x="14" y="16" font-size="11" font-weight="700" fill="#0a3733">via de meterkast</text>
    </svg>`,
    "hybride": `<svg viewBox="0 0 170 120" role="img" aria-label="Hybride systeem: zonnepanelen en batterij delen één omvormer" class="type-illustratie">
      <g transform="rotate(-14 40 44)">
        <rect x="16" y="30" width="24" height="17" rx="2" fill="#0f766e" stroke="#0a3733" stroke-width="2"/>
        <rect x="43" y="30" width="24" height="17" rx="2" fill="#0f766e" stroke="#0a3733" stroke-width="2"/>
        <rect x="16" y="50" width="24" height="17" rx="2" fill="#0f766e" stroke="#0a3733" stroke-width="2"/>
        <rect x="43" y="50" width="24" height="17" rx="2" fill="#0f766e" stroke="#0a3733" stroke-width="2"/>
      </g>
      <path d="M 72 52 L 92 52" fill="none" stroke="#f59e0b" stroke-width="4" stroke-linecap="round" stroke-dasharray="7 6"/>
      <rect x="92" y="34" width="34" height="36" rx="6" fill="#ffffff" stroke="#0a3733" stroke-width="3"/>
      <path d="M 99 52 q 5 -8 10 0 q 5 8 10 0" fill="none" stroke="#0f766e" stroke-width="3" stroke-linecap="round"/>
      <path d="M 109 70 L 109 82" fill="none" stroke="#0a3733" stroke-width="4" stroke-linecap="round"/>
      <rect x="82" y="82" width="54" height="30" rx="7" fill="#0e4f49"/>
      <rect x="92" y="90" width="34" height="9" rx="3" fill="#2dd4bf"/>
      <circle cx="130" cy="89" r="3" fill="#f59e0b"/>
      <text x="92" y="16" font-size="11" font-weight="700" fill="#0a3733">één omvormer</text>
      <text x="92" y="28" font-size="11" font-weight="700" fill="#0a3733">voor alles</text>
    </svg>`,
  };
  return svgs[type] || "";
}

/* ------------------------------------------------------------------ */


/* Winkels die dit artikel nog voeren.
 *
 * Hier stond `p.aanbiedingen` onverkort, en dat betekende dat een winkel die
 * het artikel niet meer verkoopt gewoon onder "Verkrijgbaar bij" bleef staan,
 * met een werkende link erbij. Bij de AEG SolarCube wees die naar een pagina
 * van AH die doorverwijst naar de homepage; bij de Canadian Solar naar een 404.
 * De markup eronder klopte wel - die gebruikt Prijs.geldigeAanbiedingen - dus
 * de pagina sprak zichzelf tegen: geen aanbieding in de structured data, wel
 * een winkel in de lijst.
 *
 * Niet Prijs.geldigeAanbiedingen gebruiken: die eist ook een bedrag, en een
 * winkel zonder bedrag is hier wel degelijk een adres waar je terecht kunt.
 * Die krijgt "(prijsindicatie; klik voor de actuele prijs)" mee. */
function teKoop(product) {
  return (product.aanbiedingen || []).filter((a) => a && !Prijs.nietLeverbaar(a));
}

/* De winkels voor de tabel onder het prijsverloop. Ook een winkel die het
 * artikel niet meer voert staat erin, zonder link (die wees bij zo'n winkel
 * naar een 404 of de homepage) maar met de prijs die hij het laatst vroeg.
 * Daarmee is de oude lijst "Verkrijgbaar bij" opgegaan in deze tabel. */
/* Winkelvoorwaarden (verzending, levertijd, retour) staan niet in deze tabel:
 * die is voor prijzen. Ze staan nergens op de site (ook niet op de kaarten of
 * de batterijpagina's); ze blijven wel in de data. */

/* De winkeltabel komt uit kern/assets/prijsgrafiek.js, die ook zonnestroommaatje
 * gebruikt. Commissielinks krijgen hier "sponsored nofollow noopener"; dat
 * gebeurt na het opbouwen, zodat de gedeelde code en de andere site gelijk blijven. */
function metAffiliateRel(html) {
  return html.replace(/rel="noopener sponsored"/g, 'rel="sponsored nofollow noopener"').replace(
    /<a href="([^"]*)" target="_blank" rel="noopener">/g,
    (heel, url) => (NOFOLLOW_HOSTS.has(hostVan(url)) ? `<a href="${url}" target="_blank" rel="nofollow noopener">` : heel),
  );
}

/* Winkels zonder commissie die toch "nofollow" krijgen (data.winkels[].nofollow,
   zoals Rebor). De gedeelde winkeltabel kent alleen "noopener" en "noopener
   sponsored"; hier wordt dat per winkeldomein rechtgezet. */
function hostVan(url) {
  try {
    return new URL(String(url).replace(/&amp;/g, "&")).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}
const NOFOLLOW_HOSTS = new Set(Object.values(data.winkels || {}).filter((w) => w && w.nofollow && w.url).map((w) => hostVan(w.url)));

function winkelRijen(product) {
  return (product.aanbiedingen || []).filter((a) => a && a.winkel && !a.is_richtprijs).map((a) => ({
    winkel: a.winkel,
    url: a.affiliate_url || a.url,
    sponsored: !!a.affiliate_url,
    leverbaar: !Prijs.nietLeverbaar(a),
    prijs: Prijs.nietLeverbaar(a) ? null : Prijs.vergelijkPrijs(a),
    datum: a.datum,
    code: Kaart.actieCode(a, VANDAAG),
    toelichting: [a.omvat, Prijs.isOmgerekend(a) ? `de winkel noemt ${eur(a.prijs_eur)} excl. btw` : ""].filter(Boolean).join("; "),
  }));
}

/* Tot 300 tekens, afgekapt na de laatste hele zin. Een harde knip liet
   "Je bestaa" achter in wat Google als productomschrijving kan tonen. */
function ldOmschrijving(tekst, maximum = 300) {
  if (tekst.length <= maximum) return tekst;
  const geknipt = tekst.slice(0, maximum);
  const zin = Math.max(geknipt.lastIndexOf(". "), geknipt.lastIndexOf("? "), geknipt.lastIndexOf("! "));
  return zin > maximum * 0.4 ? geknipt.slice(0, zin + 1) : kortOmschrijving(tekst, maximum);
}

function productLd(b) {
  // Prijs.geldigeAanbiedingen en niet een eigen filter: dat sluit ook de
  // aanbiedingen uit die de winkel niet meer voert. Die stonden hier wel in,
  // waardoor de structured data een prijs beloofde die de vergelijker zelf al
  // niet meer meetelde.
  const offers = Prijs.geldigeAanbiedingen(b);
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": `${volledigeNaam(b)}`,
    "brand": { "@type": "Brand", "name": b.merk },
    "description": ldOmschrijving(`${volledigeNaam(b)}: thuisbatterij van ${capaciteitInTekst(b)}. ${b.zonnepanelen_koppeling || ""}`.trim()),
    "url": `${SITE}/batterij/${b.id}.html`,
  };
  if (b.afbeelding) {
    ld.image = /^https?:/i.test(b.afbeelding) ? b.afbeelding : `${SITE}/${b.afbeelding.replace(/^\//, "")}`;
  }
  if (offers.length === 1) {
    ld.offers = {
      "@type": "Offer",
      "price": Prijs.vergelijkPrijs(offers[0]),
      "priceCurrency": "EUR",
      "url": offers[0].url,
      "availability": "https://schema.org/InStock",
      "itemCondition": "https://schema.org/NewCondition",
      ...(houdbaarTot(offers[0].datum || b.prijs_datum) ? { "priceValidUntil": houdbaarTot(offers[0].datum || b.prijs_datum) } : {}),
    };
  } else if (offers.length > 1) {
    const prijzen = offers.map((o) => Prijs.vergelijkPrijs(o));
    ld.offers = {
      "@type": "AggregateOffer",
      "lowPrice": Math.min(...prijzen),
      "highPrice": Math.max(...prijzen),
      "priceCurrency": "EUR",
      "offerCount": offers.length,
      "availability": "https://schema.org/InStock",
      "itemCondition": "https://schema.org/NewCondition",
      ...(houdbaarTot(b.prijs_datum) ? { "priceValidUntil": houdbaarTot(b.prijs_datum) } : {}),
    };
  }
  return JSON.stringify(ld, null, 2);
}

function breadcrumbLd(b) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Thuisbatterijen", "item": `${SITE}/` },
      { "@type": "ListItem", "position": 2, "name": volledigeNaam(b), "item": `${SITE}/batterij/${b.id}.html` },
    ],
  }, null, 2);
}

/* Kop en voet stonden drie keer letterlijk in dit bestand, en dat is precies
   hoe een menu-item op de ene pagina wel en op de andere niet terechtkomt.
   Nu staan ze een keer. */
const NAV_HTML = `<header class="site-header">
  <div class="container">
    <a class="logo" href="/">
      <span class="logo-icoon">${ICOON_LOGO}</span>
      <span>Batterij<b>maatje</b></span>
    </a>
    <button class="menu-knop" type="button" aria-expanded="false" aria-controls="hoofdnav" aria-label="Menu openen"><svg class="icoon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></svg></button>
    <nav class="hoofdnav" id="hoofdnav">
      <a href="/">Thuisbatterijen</a>
      <a href="/advies.html">Keuzehulp</a>
      <a href="/rekenmodule.html">Terugverdientijd</a>
      <a href="/meterdata.html">Meterdata-check</a>
      <a href="/uitleg.html">Uitleg</a>
      <details class="nav-meer">
        <summary>Meer ▾</summary>
        <div class="nav-meer-paneel">
          <a href="/thuisbatterij-slim-laden.html">Slim laden</a>
          <a href="/woordenlijst.html">Woordenlijst</a>
          <a href="/dynamisch-energiecontract-vergelijken.html">Energiecontract vergelijken</a>
          <a href="/saldering-stopt.html">Saldering stopt</a>
          <a href="/regelgeving.html">Regels &amp; subsidies</a>
          <a href="/thuisbatterij-met-stekker.html">Batterij met stekker</a>
          <a href="/thuisbatterij-met-installateur.html">Batterij met installateur</a>
          <a href="/wat-kost-een-thuisbatterij.html">Wat kost er een?</a>
          <a href="/nu-kopen-of-wachten.html">Nu kopen of wachten?</a>
          <a href="/thuisbatterij-zonder-zonnepanelen.html">Zonder zonnepanelen</a>
          <a href="/thuisbatterij-dynamisch-contract.html">Met dynamisch contract</a>
          <a href="/beste-thuisbatterij-home-assistant.html">Beste voor Home Assistant</a>
          <a href="/beste-thuisbatterij-homey.html">Beste voor Homey</a>
          <a href="/over-ons.html">Over mij</a>
          <a href="/contact.html">Contact</a>
          <a href="/steun.html" class="nav-steun"><svg class="icoon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2v2" /> <path d="M14 2v2" /> <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" /> <path d="M6 2v2" /></svg> Steun deze site</a>
        </div>
      </details>
    </nav>
  </div>
</header>`;

const VOET_HTML = `<footer class="site-footer">
  <div class="container">
    <b>${ICOON_LOGO} Batterijmaatje</b>
    <p>Onafhankelijke vergelijking van thuisbatterijen voor Nederlandse huishoudens.</p>
    <p><a href="/">Thuisbatterijen</a> · <a href="/uitleg.html">Uitleg</a> · <a href="/thuisbatterij-slim-laden.html">Slim laden</a> · <a href="/woordenlijst.html">Woordenlijst</a> · <a href="/advies.html">Keuzehulp</a> · <a href="/rekenmodule.html">Terugverdientijd</a> · <a href="/meterdata.html">Meterdata-check</a> · <a href="/regelgeving.html">Regels &amp; subsidies</a> · <a href="/saldering-stopt.html">Saldering stopt</a> · <a href="/#veelgestelde-vragen">Veelgestelde vragen</a> · <a href="/beste-thuisbatterij-home-assistant.html">Beste voor Home Assistant</a> · <a href="/beste-thuisbatterij-homey.html">Beste voor Homey</a> · <a href="/thuisbatterij-met-stekker.html">Batterij met stekker</a> · <a href="/thuisbatterij-met-installateur.html">Batterij met installateur</a> · <a href="/wat-kost-een-thuisbatterij.html">Wat kost er een?</a> · <a href="/nu-kopen-of-wachten.html">Nu kopen of wachten?</a> · <a href="/thuisbatterij-zonder-zonnepanelen.html">Zonder zonnepanelen</a> · <a href="/thuisbatterij-dynamisch-contract.html">Met dynamisch contract</a> · <a href="/dynamisch-energiecontract-vergelijken.html">Dynamische contracten</a> · <a href="/over-ons.html">Over mij</a> · <a href="/contact.html">Contact</a> · <a href="/steun.html">Steun deze site</a> · <a href="/privacy.html">Privacy &amp; disclaimer</a></p>
    <p class="disclaimer">Disclaimer: prijzen en specificaties veranderen regelmatig; er kunnen geen rechten aan worden ontleend. De prijs en voorwaarden op de website van de aanbieder zijn altijd leidend.</p>
  </div>
</footer>`;

/* "Prijzen dagelijks gecontroleerd, laatst op 13 juli" is een zin die zichzelf
   tegenspreekt zodra die datum ver weg ligt. Dat stond hier: de belofte kwam
   uit de sjabloon en de datum uit de gegevens, en niemand vergeleek de twee.
   Nu bepaalt de ouderdom welke zin er staat, en het bedrag zelf draagt dezelfde
   markering als op de kaart. */
function prijsZin(b) {
  const datum = Prijs.prijsDatum(b);
  const oud = Prijs.prijsOuderdomLabel(b);
  if (!datum) return "Voor dit model heb ik geen bevestigde winkelprijs.";
  if (oud) return `Deze prijs is voor het laatst bevestigd op ${esc(datumNL(datum))}, ${oud.dagen} dagen geleden.`;
  return `Prijzen dagelijks gecontroleerd, laatst op ${esc(datumNL(datum))}.`;
}

/* Een lezer die een fout ziet, moet die in één keer kwijt kunnen. De knop
   opent het gewone contactformulier (api/contact.js) met het onderwerp al
   gekozen en de pagina erbij, zodat de melding meteen zegt waar het om gaat. */
function meldFoutHtml(b) {
  const q = `?melding=${encodeURIComponent(`batterij/${b.id}`)}&over=${encodeURIComponent(volledigeNaam(b))}`;
  return `<p class="meld-fout">Klopt een prijs of gegeven op deze pagina niet? <a class="knop knop-secundair" href="/contact.html${esc(q)}#contactFormulier" rel="nofollow">Meld het</a></p>`;
}

function ouderdomHtml(b) {
  const oud = Prijs.prijsOuderdomLabel(b);
  if (!oud) return "";
  return `<span class="prijs-ouderdom" title="Dit bedrag is ${oud.dagen} dagen niet bevestigd bij de winkel; controleer het daar voordat je bestelt">prijs van ${esc(datumNL(oud.datum))}</span>`;
}

/**
 * Wie deze batterij op de onbalansmarkt kan laten meedoen.
 *
 * Waarom dit apart staat van "dynamisch contract": dat zijn twee markten.
 * Day-ahead prijzen staan een dag vooruit vast en daar kan een batterij zelf
 * op sturen met zijn eigen app. De onbalansmarkt gaat per kwartier en vraagt
 * reactie binnen seconden; dat kan een huishouden niet zelf, dat loopt altijd
 * via een leverancier of aggregator die honderden batterijen bundelt. Wij
 * gooiden die twee in één veld vrije tekst, waardoor je niet kon opzoeken
 * welke batterij nu eigenlijk mee kan doen en via wie.
 *
 * Geen veld betekent: niet uitgezocht. Dat is iets anders dan "nee", en het
 * hoort ook zo op de pagina te staan - anders leest een bezoeker een leeg
 * vakje als een antwoord.
 */
function onbalansHtml(b) {
  const o = b.onbalans;
  const uitleg = `<a class="term-link" href="/thuisbatterij-slim-laden.html#day-ahead-en-onbalans" title="Wat is de onbalansmarkt? Lees de uitleg">Onbalansmarkt</a>`;
  if (!o) return `<li><b>${uitleg}:</b> nog niet uitgezocht voor dit model.</li>`;

  const via = (o.via || []).map((v) => {
    const naam = v.bron ? `<a href="${esc(v.bron)}" target="_blank" rel="noopener">${esc(v.partij)}</a>` : esc(v.partij);
    /* De voorwaarde hoort binnen de haakjes van díé partij. Zet je hem
       erachter, dan leest "via A of B, energiecontract nodig" alsof hij voor
       allebei geldt - terwijl het juist het verschil tussen die twee kan zijn. */
    const bij = [v.dienst && esc(v.dienst), v.eigen_contract && `energiecontract bij ${esc(v.partij)} nodig`].filter(Boolean);
    return `${naam}${bij.length ? ` (${bij.join("; ")})` : ""}`;
  });

  const kop = o.status === "ja" ? `Ja, via ${via.join(" of ")}.`
    : o.status === "nee" ? "Nee."
    : via.length ? `Niet nagegaan; wel een koppeling met ${via.join(" of ")}.` : "Niet nagegaan.";

  return `<li><b>${uitleg}:</b> ${kop}${o.toelichting ? ` ${esc(o.toelichting)}` : ""}</li>`;
}

function pagina(b) {
  const beste = bestePrijs(b);
  const totaal = totaalprijsTekst(b);
  const perKwh = perKwhInclBtw(b);
  const homey = driewaardig(b.homey);
  const ha = driewaardig(b.home_assistant);
  const dyn = driewaardig(b.dynamisch_contract);
  const nood = vierwaardig(b.noodstroom);
  const typeLabel = { "plug-in": "Plug-in (stopcontact)", "ac-gekoppeld": "AC-gekoppeld", "hybride": "Hybride omvormer" }[b.type] || b.type;

  // Twee staarten: de lange noemt Homey en Home Assistant met naam, en daar
  // wordt op gezocht. Past die niet binnen wat Google toont, dan de korte -
  // beter een hele zin dan een afgekapte met "en je…" erachter.
  const kop = `${naamZonderHaakjes(b)}: thuisbatterij van ${capaciteitInTekst(b)}` +
    (beste ? `, vanaf ${eur(Prijs.vergelijkPrijs(beste)).replace(" ", " ")} incl. btw` : "");
  const lang = kop + ". Specificaties, koppeling met Homey en Home Assistant, en je terugverdientijd.";
  const metaDesc = lang.length <= OMSCHRIJVING_MAX
    ? lang
    : kortOmschrijving(kop + ". Specificaties, koppelingen en terugverdientijd.");
  const kortenaam = naamZonderHaakjes(b);
  // Zoekopdrachten zijn meestal "<merk> thuisbatterij prijs" (Search Console,
  // november 2026): het woord thuisbatterij hoort dus in de titel als het past.
  // Staat "batterij" al in de modelnaam, dan wordt dat dubbelop.
  // Wie al "Battery" in de naam heeft, krijgt de fase erbij: daar wordt bij
  // SolarEdge op gezocht ("solaredge batterij 1 fase", "3 fase prijs").
  const faseKort = b.type !== "plug-in" && (b.fase === "1-fase" || b.fase === "3-fase") ? b.fase : null;
  const metSoort = /batter/i.test(kortenaam)
    ? (faseKort ? [`${kortenaam} (${faseKort}): prijs en specificaties`, `${kortenaam} (${faseKort}): prijs en specs`] : [])
    : [
    `${kortenaam} thuisbatterij: prijs en specificaties`,
    `${kortenaam} thuisbatterij: prijs en specs`,
    `${kortenaam} thuisbatterij: prijs`,
  ];
  const paginaTitel = besteTitel([
    ...metSoort,
    `${kortenaam}: prijs en specificaties`,
    `${kortenaam}: prijs en specs`,
    `${kortenaam}: prijs`,
    kortenaam,
  ]);

  const specRij = (label, waarde) => waarde == null || waarde === "" ? "" :
    `<tr><th>${esc(label)}</th><td>${waarde}</td></tr>`;

  const badgeIcoon = { ja: Iconen.svg("ja"), deels: Iconen.svg("deels"), nee: Iconen.svg("nee"), onbekend: Iconen.svg("onbekend") };
  const badge = (label, d) =>
    `<span class="badge ${d.status}" title="${esc(d.tekst || "")}">${badgeIcoon[d.status] || "?"} ${esc(label)}</span>`;

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(paginaTitel)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/batterij/${esc(b.id)}.html">
  <meta property="og:title" content="${esc(volledigeNaam(b))}: prijs en specificaties">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="product">
  <meta property="og:url" content="${SITE}/batterij/${esc(b.id)}.html">
  <meta property="og:locale" content="nl_NL">
  ${deelbeeld(b.id, `${volledigeNaam(b)}, thuisbatterij van ${capaciteitInTekst(b)}`)}
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">
${productLd(b)}
  </script>
  <script type="application/ld+json">
${breadcrumbLd(b)}
  </script>
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="content-pagina">

  <p class="datum-stempel"><a href="/">Vergelijker</a> › ${esc(volledigeNaam(b))}</p>
  <div class="product-kop">
    <div class="product-kop-tekst">
      <h1>${merkLogoHtml(b.merk)}${esc(volledigeNaam(b))}</h1>
      <p class="intro">${esc(typeLabel)} thuisbatterij van ${capaciteitInTekst(b)}${b.uitbreidbaar_tot_kwh ? `, uitbreidbaar tot ${nl(b.uitbreidbaar_tot_kwh)} kWh` : ""}. ${prijsZin(b)}</p>
    </div>
    ${/* Geen loading="lazy": deze foto is op een telefoon het grootste
         element in beeld (LCP). Lui laden liet de browser er pas om vragen
         nadat de opmaak klaar was; gemeten op een trage 4G-verbinding kwam
         hij daardoor een seconde na de tekst binnen. */ ""}${b.afbeelding
      ? `<div class="kaart-foto batterij-foto-groot">
      <img src="/${esc(b.afbeelding.replace(/^\//, ""))}" alt="${esc(volledigeNaam(b))}" fetchpriority="high" decoding="async" width="900" height="600">
      ${b.afbeelding_bron ? `<span class="foto-bron">${esc(b.afbeelding_bron)}</span>` : ""}
    </div>`
      : typeIllustratie(b.type)}
  </div>

  <div class="info-kader">
    ${beste ? `<div class="info-prijs">${eur(Prijs.vergelijkPrijs(beste))} <span class="info-prijs-bron">incl. btw ${beste.is_richtprijs ? "(richtprijs; op dit moment geen winkel met deze batterij)" : `bij ${esc(Kaart.winkelNaam(beste))}`}${perKwh ? ` · ${eur(perKwh)} per kWh opslag` : ""}</span></div>${ouderdomHtml(b)}${Prijs.prijsToelichting(beste) ? `<div class="prijs-let-op">${esc(Prijs.prijsToelichting(beste))}</div>` : ""}` : "<div><b>Prijs op aanvraag</b></div>"}
    ${b.prijs_omvat ? `<div class="info-dekking">Deze prijs dekt: ${esc(b.prijs_omvat)}</div>` : ""}
    <div class="info-totaal" title="${esc(b.totaalprijs_toelichting || "")}">Compleet gebruiksklaar (indicatie): <b>${totaal || "op aanvraag"}</b></div>
    <p class="info-acties">
      ${beste && beste.url ? `<a class="knop" href="${esc(beste.affiliate_url || beste.url)}" target="_blank" rel="${Kaart.koopRel(beste)}">Bekijk aanbieding ${Iconen.svg("pijl-rechts")}</a>` : ""}
      <a class="knop knop-secundair" href="/rekenmodule.html?batterij=${encodeURIComponent(b.id)}">Bereken terugverdientijd</a>
    </p>
    <div class="info-dekking">Heb je een export van je slimme meter? <a href="/meterdata.html?batterij=${encodeURIComponent(b.id)}">Reken deze batterij door op je eigen meterdata</a>.</div>
  </div>

  ${delenHtml({
    url: `${SITE}/batterij/${b.id}.html`,
    bericht: `Kijk, de ${kortenaam}: thuisbatterij van ${capaciteitInTekst(b)}${beste ? `, nu vanaf ${eur(Prijs.vergelijkPrijs(beste))}` : ""}. Prijzen per winkel en of hij bij je zonnepanelen past:`,
  })}

  ${(() => {
    const g = PrijsGrafiek.grafiekHtml(b.id, { naam: `${b.merk} ${b.model}` });
    const t = metAffiliateRel(PrijsGrafiek.winkelTabel(b.id, winkelRijen(b)));
    if (!g && !t) return "";
    return `<h2>${g ? "Prijsverloop" : "Prijzen per winkel"}</h2>
  ${g ? PrijsGrafiek.dealHtml(b.id) : ""}
  ${g}${g && t ? `\n  <h3>Prijzen per winkel</h3>` : ""}
  ${t}${t ? `\n  <p class="datum-stempel">De prijs op de website van de winkel is altijd leidend.</p>${teKoop(b).some((a) => a.affiliate_url) ? `\n  <p class="datum-stempel disclosure">${esc(Kaart.DISCLOSURE)} <a href="/over-ons.html#commissie">Uitleg</a></p>` : ""}` : ""}`;
  })()}

  ${prijsalarmHtml(b)}

  <h2>Specificaties</h2>
  <div class="tabel-blok">
  <table class="data-tabel spec-tabel">
    ${specRij("Capaciteit", `${nl(b.capaciteit_kwh)} kWh${Prijs.capaciteitLabelHtml(b)}${b.capaciteit_nominaal_kwh && Math.abs(b.capaciteit_nominaal_kwh - b.capaciteit_kwh) >= 0.005 ? ` <small>(${nl(b.capaciteit_nominaal_kwh)} kWh bruto)</small>` : ""}${Kaart.matenTekst(b) ? ` <small>(maten: ${esc(Kaart.matenTekst(b))}; zie <a href="#maten">Verkrijgbare maten</a>)</small>` : b.uitbreidbaar_tot_kwh ? ` (uitbreidbaar tot ${nl(b.uitbreidbaar_tot_kwh)} kWh)` : ""}`)}
    ${specRij("Vermogen", b.vermogen_kw ? `${nl(b.vermogen_kw)} kW${Prijs.vermogenLabelHtml(b)}` : null)}
    ${specRij("Type", `<a class="term-link" href="/woordenlijst.html#${esc(b.type)}" title="Wat betekent dit? Lees de uitleg in de woordenlijst">${esc(typeLabel)}</a>`)}
    ${specRij("Aansluiting", esc(Kaart.faseTekst(b)))}
    ${specRij("Installatie", b.installatie === "zelf" ? "Zelf aan te sluiten (stopcontact)" : "Door installateur")}
    ${specRij("Beschermingsgraad", b.ip_klasse ? `<a class="term-link" href="/woordenlijst.html#ip-waarde" title="Wat zegt de IP-waarde? Lees de uitleg in de woordenlijst">${esc(b.ip_klasse)}</a>${b.buiten_toelichting ? ` <small>(${esc(b.buiten_toelichting)})</small>` : ""}` : null)}
    ${specRij("Garantie", b.garantie_jaar ? `${b.garantie_jaar} jaar` : null)}
    ${specRij("Laadcycli", b.cycli ? esc(Kaart.cycliTekst(b)) : null)}
    ${specRij("Slijtage per kWh", Kaart.perOpgeslagenKwhTekst(b) ? `${esc(Kaart.perOpgeslagenKwhTekst(b).replace(" slijtage per kWh", ""))} <small>(wat de batterij zelf kost voor elke kWh die je erin opslaat; ${eur(Prijs.vergelijkPrijs(bestePrijs(b)))} gedeeld door ${Number(b.cycli).toLocaleString("nl-NL")} cycli maal ${nl(b.capaciteit_kwh)} kWh, <a class="term-link" href="/woordenlijst.html#slijtage" title="Wat betekent slijtage per kWh? Lees de uitleg">uitleg</a>)</small>` : null)}
    ${specRij("Rendement heen en terug", Kaart.rendementHtml(b) || `geen opgave gevonden <small>(<a class="term-link" href="/woordenlijst.html#rendement" title="Wat is het rendement van een thuisbatterij? Lees de uitleg">wat betekent dat?</a>)</small>`)}
    ${specRij("App", b.app ? `${esc(b.app)} <small>(<a class="term-link" href="/woordenlijst.html#fabrikant-app" title="Wat kan de app van de fabrikant? Lees de uitleg">wat kan zo'n app?</a>)</small>` : "")}
  </table>
  </div>
  <p class="datum-stempel">Onbekende term (zoals kWh of hybride)? Alle woorden staan uitgelegd in de <a href="/woordenlijst.html">woordenlijst</a>.</p>
  ${meldFoutHtml(b)}

  ${matenTabelHtml(b)}
  ${uitbreidingenHtml(b)}
  <h2>Past hij op een gemiddelde dag?</h2>
  ${Kaart.dagmaatUitlegHtml(b)}

  <h2>Koppeling met zonnepanelen</h2>
  <p>${waardering(b.koppeling_gemak, 5)} <span class="waardering-uitleg">aansluitgemak op je bestaande zonnepanelen</span></p>
  <p>${esc(b.zonnepanelen_koppeling || "")}</p>
  ${zonLink(b)}

  <h2>Smart home en slim aansturen</h2>
  <p class="badge-rij">${koppelScoreBadge(b)} ${badge("Homey", homey)} ${badge("Home Assistant", ha)} ${badge("Dynamisch contract", dyn)}</p>
  ${Kaart.koppelUitsplitsingHtml(b)}
  <ul>
    ${onbalansHtml(b)}
  </ul>

  <h2>Noodstroom en zelfvoorzienendheid</h2>
  <p><b><a class="term-link" href="/woordenlijst.html#noodstroom" title="Wat is noodstroom? Lees de uitleg">Noodstroom</a> bij stroomuitval:</b> ${nood.status === "ja" ? "Ja. " : nood.status === "nee" ? "Nee. " : nood.status === "onbekend" ? "Onbekend. " : ""}${esc(b.noodstroom_uitleg || nood.tekst)}</p>
  <!-- Deze alinea stond op alle 42 productpagina's en droeg geen enkel getal.
       Erger: de staart ervan ("veel plug-in batterijen vallen dan juist uit")
       werd door de eigen gegevens niet gedragen. Van de 23 batterijen die je
       zelf in het stopcontact steekt staan er 11 op "ja" voor noodstroom en
       maar 2 op "nee". Een vuistregel die klopt voor de techniek in het
       algemeen, maar niet voor deze lijst - en dan hoort hij hier niet te
       staan. Nu telt de alinea wat er werkelijk in de gegevens staat, zodat
       hij niet stil kan verouderen. -->
  <p class="datum-stempel">Volledig zelfvoorzienend (van het net af) is in Nederland vrijwel nooit haalbaar, want zonnepanelen leveren in de winter te weinig. Noodstroom is iets anders, want daarbij blijft een deel van je huis werken tijdens een storing. Van de ${noodstroomTelling.totaal} batterijen hier kunnen er ${noodstroomTelling.ja} dat uit zichzelf, ${noodstroomTelling.deels} alleen met extra hardware erbij en ${noodstroomTelling.nee} helemaal niet; bij ${noodstroomTelling.onbekend} heb ik het niet kunnen vaststellen.</p>

  ${b.opmerkingen ? `<h2>Goed om te weten</h2><p>${esc(b.opmerkingen)}</p>` : ""}${actiesHtml(b)}

  ${VERGELIJKINGEN.filter((v) => v.a === b.id || v.b === b.id).length ? `<h2>Vergelijk met alternatieven</h2>
  <ul>
    ${VERGELIJKINGEN.filter((v) => v.a === b.id || v.b === b.id).map((v) => {
      const ander = batterijById[v.a === b.id ? v.b : v.a];
      return `<li><a href="/vergelijk/${esc(v.slug)}.html">${esc(volledigeNaam(b))} vs ${esc(volledigeNaam(ander))}</a></li>`;
    }).join("\n    ")}
  </ul>` : ""}

  ${(() => {
    const merkPad = `merk/${slugVan(b.merk)}.html`;
    const faseP = AANSLUITING_PAGINAS.filter((a) => (b.fase === a.fase || b.fase === "beide") && GEMAAKT.has(a.pad));
    const links = [
      GEMAAKT.has(merkPad) && `<a href="/${merkPad}">alle ${esc(b.merk)}-modellen</a>`,
      ...faseP.map((a) => `<a href="/${a.pad}">alle batterijen voor ${a.naam}</a>`),
      b.installatie === "zelf" ? `<a href="/${STEKKER_BESTAND}">alle batterijen met stekker</a>` : `<a href="/${VAST_BESTAND}">alle batterijen met installateur</a>`,
      homey.status === "ja" && `<a href="/beste-thuisbatterij-homey.html">de beste batterijen voor Homey</a>`,
      ha.status === "ja" && `<a href="/beste-thuisbatterij-home-assistant.html">de beste batterijen voor Home Assistant</a>`,
      dyn.status === "ja" && (b.type === "hybride" ? `<a href="/${DYNAMISCH_BESTAND}">thuisbatterijen met een dynamisch contract</a>` : `<a href="/${ZONDER_PV_BESTAND}">wat batterijen zonder zonnepanelen opleveren</a>`),
    ].filter(Boolean);
    return links.length ? `<p>Bekijk ook ${opsomming(links)}.</p>\n\n  ` : "";
  })()}<p>Twijfel je of deze batterij bij je past? Doe de <a href="/advies.html">keuzehulp</a> voor een maatadvies, of <a href="/">vergelijk alle thuisbatterijen</a> op prijs, capaciteit en aansluitgemak.</p>

  ${b.product_url ? `<p>Meer informatie staat op de <a href="${esc(b.product_url)}" target="_blank" rel="noopener">${esc(Kaart.productpaginaTekst(b))}</a>.</p>` : ""}

</main>

${VOET_HTML}

<!-- dagmaat.js hertekent het blok "Past hij op een gemiddelde dag?" met het
     jaarverbruik dat de bezoeker eerder invulde, en laat het veld daarin
     werken. Het heeft geen ander bestand nodig. -->
<script src="/assets/dagmaat.js?v=${ASSET_VERSIE}" defer></script>
<script src="/assets/delen.js?v=${ASSET_VERSIE}" defer></script>
<script src="/assets/prijsgrafiek.js?v=${ASSET_VERSIE}" defer></script>
<script src="/assets/prijsalarm.js?v=${ASSET_VERSIE}" defer></script>
<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   Overzichtspagina's per smart-home-platform (SEO-landingspagina's).
   Worden dagelijks mee-gegenereerd, zodat prijzen en de lijst met
   ondersteunde batterijen automatisch actueel blijven.
   ------------------------------------------------------------------ */

const OVERZICHTEN = [
  {
    bestand: "beste-thuisbatterij-home-assistant.html",
    veld: "home_assistant",
    naam: "Home Assistant",
    anker: "home-assistant",
    intro: "Home Assistant is het populairste gratis smart-home-platform voor wie zijn huis zelf wil automatiseren. Een thuisbatterij die je in Home Assistant kunt uitlezen en aansturen, kun je laten samenwerken met je zonnepanelen, dynamische stroomprijzen en de rest van je slimme huis. De ondersteuning verschilt enorm per merk.",
    jaUitleg: "Hier zit de koppeling in Home Assistant zelf, of maakt de fabrikant hem. Die tweede soort installeer je via HACS, een extra downloadwinkel.",
    telling: (n) => `Van de ${n.alle} batterijen hier hebben er ${n.ja} een officiële integratie, werken er ${n.deels} via een omweg en doen er ${n.neeEcht} helemaal niets${n.onbekend ? `; van ${n.onbekend} heb ik het niet kunnen nagaan` : ""}.`,
    deelsUitleg: "Bij deze batterijen loopt de koppeling via een omweg, zoals een community-integratie (HACS), een lokale API of Modbus. Dat werkt vaak prima, maar vraagt wat meer handigheid en kan na een firmware-update van de fabrikant haperen.",
  },
  {
    bestand: "beste-thuisbatterij-homey.html",
    veld: "homey",
    naam: "Homey",
    anker: "homey",
    intro: "Homey is het laagdrempelige smart-home-kastje waarmee je apparaten in huis laat samenwerken zonder te programmeren. Een thuisbatterij met een goede Homey-app kun je automatisch laten laden op goedkope uren en meenemen in je energie-overzicht. De ondersteuning verschilt per merk.",
    jaUitleg: "Deze batterijen hebben een officiële Homey-app. Installeren, koppelen en klaar.",
    telling: (n) => `Van de ${n.alle} batterijen hier hebben er ${n.ja} een officiële Homey-app, werken er ${n.deels} via een community-app of de Homey Energy Dongle, en doen er ${n.neeEcht} niets${n.onbekend ? `; van ${n.onbekend} heb ik het niet kunnen nagaan` : ""}.`,
    deelsUitleg: "Bij deze batterijen loopt de koppeling via een community-app, een extra kastje (zoals de Homey Energy Dongle) of een beperkte integratie. Vaak goed werkbaar, maar zonder officiële ondersteuning van de fabrikant.",
  },
];

function overzichtRij(b) {
  const beste = bestePrijs(b);
  const perKwh = perKwhInclBtw(b);
  return { b, beste, perKwh };
}

function overzichtTabel(lijst, veld) {
  const rijen = lijst.map(overzichtRij).sort((a, x) => (a.perKwh || Infinity) - (x.perKwh || Infinity));
  return `<div class="tabel-blok los">
  <table class="data-tabel brede-tabel overzicht-tabel kolom-vast">
    <thead><tr>
      <th>Batterij</th>
      <th>Capaciteit</th>
      <th>Beste prijs</th>
      <th>Per kWh</th>
      <th>Koppel-score</th>
      <th>Hoe werkt de koppeling?</th>
    </tr></thead>
    <tbody>${rijen.map(({ b, beste, perKwh }) => {
      const d = driewaardig(b[veld]);
      return `
      <tr>
        <td>${merkLogoHtml(b.merk)}<a href="/batterij/${esc(b.id)}.html"><b>${esc(volledigeNaam(b))}</b></a></td>
        <td class="niet-afbreken"${Prijs.capaciteitToelichting(b) ? ` title="${esc(Prijs.capaciteitToelichting(b))}"` : ""}>${nl(b.capaciteit_kwh)} kWh</td>
        <td class="niet-afbreken">${beste ? `<b>${eur(Prijs.vergelijkPrijs(beste))}</b><br><small>bij ${esc(Kaart.winkelNaam(beste))}</small>` : "op aanvraag"}</td>
        <td class="niet-afbreken">${perKwh ? eur(perKwh) : "n.b."}</td>
        <td class="niet-afbreken"><b>${koppelScore(b)}/6</b></td>
        <td>${d.tekst && d.tekst !== "Ja" ? esc(d.tekst) : "Officiële ondersteuning"}</td>
      </tr>`;
    }).join("")}</tbody>
  </table>
  </div>`;
}

function overzichtsPagina(cfg) {
  const ja = data.batterijen.filter((b) => driewaardig(b[cfg.veld]).status === "ja");
  const deels = data.batterijen.filter((b) => driewaardig(b[cfg.veld]).status === "deels");
  const nee = data.batterijen.filter((b) => driewaardig(b[cfg.veld]).status === "nee" || driewaardig(b[cfg.veld]).status === "onbekend"); // "geen koppeling bekend"
  const titel = `Beste thuisbatterij voor ${cfg.naam} (${JAAR}): ${ja.length + deels.length} modellen vergeleken`;
  const paginaTitel = titelMetMerk(`Beste thuisbatterij voor ${cfg.naam} (${JAAR})`);
  const metaDesc = kortOmschrijving(`Welke thuisbatterij werkt met ${cfg.naam}? ${ja.length} met volledige en ${deels.length} met gedeeltelijke ondersteuning, met dagelijks gecontroleerde prijzen en Koppel-score.`);
  const alleGetoond = [...ja, ...deels];

  const itemList = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": titel,
    "itemListElement": alleGetoond.map((b, i) => ({
      "@type": "ListItem",
      "position": i + 1,
      "name": `${volledigeNaam(b)}`,
      "url": `${SITE}/batterij/${b.id}.html`,
    })),
  }, null, 2);

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(paginaTitel)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/${cfg.bestand}">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${cfg.bestand}">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">
${itemList}
  </script>
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/">${Iconen.svg("pijl-links")} Alle thuisbatterijen vergelijken</a></p>
  <h1>Beste thuisbatterij voor ${esc(cfg.naam)} (${JAAR})</h1>
  <p class="datum-stempel">Dagelijks automatisch bijgewerkt · laatst gecontroleerd op ${datumNL(data.laatst_bijgewerkt || VANDAAG)}</p>
  <p>${esc(cfg.intro)} ${esc(cfg.telling({ alle: data.batterijen.length, ja: ja.length, deels: deels.length, nee: nee.length, neeEcht: nee.filter((b) => driewaardig(b[cfg.veld]).status === "nee").length, onbekend: nee.filter((b) => driewaardig(b[cfg.veld]).status === "onbekend").length }))}</p>
  <p>Hieronder zie je alle ${data.batterijen.length} thuisbatterijen uit mijn vergelijker, ingedeeld naar ${esc(cfg.naam)}-ondersteuning. De prijzen worden dagelijks automatisch gecontroleerd bij de winkels. Lukt dat ergens niet, dan zie je op de productpagina van welke dag de prijs is. De <a href="/woordenlijst.html#koppel-score">Koppel-score</a> (0 tot 6 punten) telt daarnaast ook de ondersteuning voor ${cfg.veld === "homey" ? "Home Assistant" : "Homey"} en een dynamisch energiecontract mee.</p>

  <h2>${Iconen.svg("ja")} Volledige ${esc(cfg.naam)}-ondersteuning (${ja.length})</h2>
  <p>${cfg.jaUitleg}</p>
  ${overzichtTabel(ja, cfg.veld)}

  <h2>~ Gedeeltelijke ondersteuning (${deels.length})</h2>
  <p>${esc(cfg.deelsUitleg.replace("Bij deze batterijen", `Bij deze ${deels.length} batterijen`))}</p>
  ${overzichtTabel(deels, cfg.veld)}

  <h2>${Iconen.svg("nee")} Geen ${esc(cfg.naam)}-ondersteuning bekend (${nee.length})</h2>
  <p>${nee.length ? `Van deze batterijen is geen bruikbare ${esc(cfg.naam)}-koppeling bekend: ${nee.map((b) => `<a href="/batterij/${esc(b.id)}.html">${esc(volledigeNaam(b))}</a>`).join(", ")}.` : `Alle batterijen in mijn vergelijker hebben een vorm van ${esc(cfg.naam)}-ondersteuning.`}</p>

  <h2>Zo kies je</h2>
  <ul>
    <li><b>Wil je zekerheid?</b> Kies een batterij uit de eerste tabel, want daar heb je geen extra kastje of zelf geïnstalleerde koppeling bij nodig.</li>
    <li><b>Ben je handig?</b> De tweede tabel biedt vaak meer batterij voor je geld; community-integraties werken meestal goed, maar zonder garantie.</li>
    <li><b>Twijfel je over de maat?</b> Doe de <a href="/advies.html">keuzehulp</a>: die rekent uit welke capaciteit bij je verbruik past.</li>
    <li><b>Wat is ${esc(cfg.naam)} eigenlijk?</b> Lees de eenvoudige uitleg in mijn <a href="/woordenlijst.html#${cfg.anker}">woordenlijst</a>.</li>
  </ul>

  <h2>Geen ${esc(cfg.naam)}? Er zijn meer manieren om slim aan te sturen</h2>
  <ul>
    <li><b><a class="term-link" href="/woordenlijst.html#fabrikant-app">De app van de fabrikant</a>.</b> Elke batterij heeft een eigen app; veel apps kunnen zelf al slim laden op dynamische uurprijzen. Je hebt dus geen apart smart-home-systeem nodig om een batterij te gebruiken.</li>
    <li><b><a class="term-link" href="/woordenlijst.html#leverancier-sturing">Aansturing door je energieleverancier</a>.</b> Leveranciers met dynamische contracten zoals Tibber, Frank Energie en Zonneplan kunnen bepaalde batterijen volledig automatisch aansturen, soms inclusief handel op de onbalansmarkt. Controleer vóór aanschaf of jouw batterij wordt ondersteund.</li>
    <li><b><a class="term-link" href="/woordenlijst.html#matter">Matter</a>.</b> De universele smart-home-standaard van onder meer Apple, Google en Samsung ondersteunt <a href="https://csa-iot.org/newsroom/matter-1-4-enables-more-capable-smart-homes/" target="_blank" rel="noopener">sinds versie 1.4</a> ook thuisbatterijen. In de praktijk kunnen nog maar weinig batterijen dit; de verwachting is dat dit de komende jaren groeit.</li>
  </ul>

  <div class="noot">Prijzen en integraties veranderen regelmatig. Deze pagina wordt dagelijks automatisch bijgewerkt vanuit mijn <a href="/">vergelijker</a>; de prijs en specificaties op de website van de winkel zijn altijd leidend.</div>
</main>

${VOET_HTML}

<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   Stekkerbatterijen: één pagina voor vier namen.

   "Stekkerbatterij", "plug-and-play thuisbatterij", "balkonbatterij" en
   "thuisbatterij met stekker" zijn vier ingeburgerde namen voor hetzelfde
   apparaat, en ze worden alle vier gezocht. Wie op een van die woorden
   binnenkomt hoort dezelfde pagina te krijgen, dus staan ze er alle vier op -
   niet als opsomming om de zoekmachine te plezieren, maar omdat een bezoeker
   die "balkonbatterij" typt moet kunnen zien dat hij goed zit.

   De selectie kost geen nieuw gegeven: type "plug-in" staat al in de data.
   ------------------------------------------------------------------ */

const STEKKER_BESTAND = "thuisbatterij-met-stekker.html";

/* type "plug-in" en installatie "zelf" horen hetzelfde te betekenen. Nu is dat
   zo, en de pagina leunt erop ("zonder installateur"). Loopt het ooit uiteen,
   dan is dat een fout in de data en niet iets om hier stilletjes met een tweede
   filter te omzeilen. */
function controleerStekkerData(lijst) {
  const scheef = data.batterijen.filter((b) => (b.type === "plug-in") !== (b.installatie === "zelf"));
  if (scheef.length) {
    throw new Error(
      `type "plug-in" en installatie "zelf" lopen uiteen bij: ${scheef.map((b) => b.id).join(", ")}.\n` +
      `De stekkerpagina zegt dat je deze batterijen zonder installateur aansluit; dat moet uit beide velden blijken.`,
    );
  }
  if (!lijst.length) throw new Error("Geen enkele batterij heeft type \"plug-in\"; de stekkerpagina zou leeg zijn.");
}

function stekkerTabel(lijst) {
  return `<div class="tabel-blok los">
  <table class="data-tabel brede-tabel overzicht-tabel kolom-vast">
    <thead><tr>
      <th>Batterij</th>
      <th>Capaciteit</th>
      <th>Beste prijs</th>
      <th>Per kWh</th>
      <th>Vermogen</th>
      <th>Noodstroom</th>
      <th>Buiten</th>
    </tr></thead>
    <tbody>${lijst.map((b) => {
      const beste = bestePrijs(b);
      const perKwh = perKwhInclBtw(b);
      const nood = vierwaardig(b.noodstroom);
      return `
      <tr>
        <td>${merkLogoHtml(b.merk)}<a href="/batterij/${esc(b.id)}.html"><b>${esc(volledigeNaam(b))}</b></a></td>
        <td class="niet-afbreken"${Prijs.capaciteitToelichting(b) ? ` title="${esc(Prijs.capaciteitToelichting(b))}"` : ""}>${nl(b.capaciteit_kwh)} kWh</td>
        <td class="niet-afbreken">${beste ? `<b>${eur(Prijs.vergelijkPrijs(beste))}</b><br><small>bij ${esc(Kaart.winkelNaam(beste))}</small>` : "op aanvraag"}</td>
        <td class="niet-afbreken">${perKwh ? eur(perKwh) : "n.b."}</td>
        <td class="niet-afbreken">${b.vermogen_kw ? `${nl(b.vermogen_kw)} kW` : "n.b."}</td>
        <td>${nood.status === "ja" ? `${Iconen.svg("ja")} Ja` : nood.status === "nee" ? `${Iconen.svg("nee")} Nee` : `~ ${esc(kortOmschrijving(nood.tekst, 90))}`}</td>
        <td class="niet-afbreken">${buitenGeschikt(b) ? `${Iconen.svg("ja")} ${esc(b.ip_klasse)}` : b.ip_klasse ? esc(b.ip_klasse) : "n.b."}</td>
      </tr>`;
    }).join("")}</tbody>
  </table>
  </div>`;
}

function stekkerPagina() {
  const stekker = data.batterijen
    .filter((b) => b.type === "plug-in")
    .sort((a, b) => (perKwhInclBtw(a) || Infinity) - (perKwhInclBtw(b) || Infinity));
  controleerStekkerData(stekker);

  const rest = data.batterijen.filter((b) => b.type !== "plug-in");
  const caps = stekker.map((b) => b.capaciteit_kwh).filter(Boolean);
  const vermogens = stekker.map((b) => b.vermogen_kw).filter(Boolean);
  const prijzen = stekker.map((b) => bestePrijs(b)).filter(Boolean).map((a) => Prijs.vergelijkPrijs(a));
  const restPrijzen = rest.map((b) => bestePrijs(b)).filter(Boolean).map((a) => Prijs.vergelijkPrijs(a));
  const restCaps = rest.map((b) => b.capaciteit_kwh).filter(Boolean);
  const metNoodstroom = stekker.filter((b) => vierwaardig(b.noodstroom).status === "ja").length;
  const buiten = stekker.filter(buitenGeschikt).length;

  const titel = `Thuisbatterij met stekker: ${stekker.length} stekkerbatterijen vergeleken`;
  const paginaTitel = besteTitel([
    `Stekkerbatterij vergelijken: ${stekker.length} modellen (${JAAR})`,
    `Stekkerbatterij vergelijken (${JAAR})`,
  ]);
  const metaDesc = kortOmschrijving(
    `Stekkerbatterij, plug-and-play thuisbatterij of balkonbatterij: ${stekker.length} modellen die je zelf in het stopcontact steekt, vergeleken op prijs per kWh.`,
  );

  const itemList = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": titel,
    "itemListElement": stekker.map((b, i) => ({
      "@type": "ListItem",
      "position": i + 1,
      "name": volledigeNaam(b),
      "url": `${SITE}/batterij/${b.id}.html`,
    })),
  }, null, 2);

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(paginaTitel)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/${STEKKER_BESTAND}">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${STEKKER_BESTAND}">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">
${itemList}
  </script>
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/">${Iconen.svg("pijl-links")} Alle thuisbatterijen vergelijken</a></p>
  <h1>${esc(titel)}</h1>
  <p class="datum-stempel">Dagelijks automatisch bijgewerkt · laatst gecontroleerd op ${datumNL(data.laatst_bijgewerkt || VANDAAG)}</p>

  <p>Een stekkerbatterij steek je zelf in een gewoon stopcontact. Geen wachtlijst, en tot 800 W ook geen ingreep in de meterkast. Van de ${data.batterijen.length} batterijen op deze site zijn er ${stekker.length} zo aan te sluiten. Je komt hem ook tegen als <b>plug-and-play thuisbatterij</b>, als <b>balkonbatterij</b> of gewoon als <b>thuisbatterij met stekker</b>. Vier namen voor hetzelfde apparaat.</p>

  <p>Hieronder staan alle ${stekker.length} modellen uit mijn vergelijker die je zonder monteur aansluit, gesorteerd op prijs per kilowattuur. De prijzen worden dagelijks automatisch bij de winkels gecontroleerd. Lukt dat ergens niet, dan zie je op de productpagina van welke dag de prijs is.</p>

  ${stekkerTabel(stekker)}

  <h2>Wat je ervoor terugkrijgt</h2>
  <p>Deze ${stekker.length} batterijen lopen van ${nl(Math.min(...caps))} tot ${nl(Math.max(...caps))} kWh, met een laad- en ontlaadvermogen van ${nl(Math.min(...vermogens))} tot ${nl(Math.max(...vermogens))} kW. Ze zijn alle ${stekker.length} eenfasig, dus ze werken op één groep van je meterkast en kunnen dus niet je hele huis in één keer voeden.</p>
  <ul>
    <li><b>Noodstroom is iets anders dan je denkt.</b> ${metNoodstroom} van de ${stekker.length} hebben een noodstroomfunctie, maar dat is bij vrijwel alle modellen een stopcontact op het apparaat zelf. Bij een stroomstoring blijft wat je daarin steekt werken; de rest van je huis niet. Een automatische overschakeling van de hele woning vraagt een batterij die een installateur plaatst.</li>
    <li><b>Buiten hangen mag niet zomaar.</b> ${buiten} van de ${stekker.length} hebben een IP65-behuizing of beter en kunnen daarmee tegen regen. De rest hoort binnen te staan.</li>
    <li><b>Boven 800 W een eigen groep.</b> Tot 800 W kan een stekkerbatterij op een gewone groep. Levert hij meer, dan hoort hij op een eigen groep in de meterkast, en die legt een installateur aan. Bij ${stekker.filter((b) => b.vermogen_kw > 0.8).length} van de ${stekker.length} modellen hier kan dat nodig zijn, als je het hogere vermogen wilt gebruiken.</li>
    <li><b>Je kunt hem meenemen.</b> Verhuis je, dan gaat hij mee. Dat scheelt bij een huurwoning of een huis dat je over een paar jaar verkoopt.</li>
  </ul>

  <h2>Stekker of installateur?</h2>
  <p>De keuze gaat over het instapbedrag en over wat je ermee kunt. Een stekkerbatterij begint hier bij ${eur(Math.min(...prijzen))}${restPrijzen.length ? `, een systeem met installateur bij ${eur(Math.min(...restPrijzen))}` : ""}. Op prijs per kilowattuur ontlopen de twee groepen elkaar minder dan je zou denken.</p>
  <ul>
    <li><b>Instappen is goedkoper.</b> De goedkoopste stekkerbatterij in mijn vergelijker kost ${eur(Math.min(...prijzen))}${restPrijzen.length ? `, tegenover ${eur(Math.min(...restPrijzen))} voor de goedkoopste batterij die een installateur plaatst` : ""}. Daar komt bij dat de installatie meestal niets kost, behalve als je voor een zwaarder model een eigen groep laat aanleggen.</li>
    <li><b>Groot worden ze niet.</b> De stekkermodellen gaan tot ${nl(Math.max(...caps))} kWh${restCaps.length ? `; de vaste batterijen lopen door tot ${nl(Math.max(...restCaps))} kWh` : ""}. Heb je een groot verbruik, een warmtepomp of een elektrische auto, dan loop je tegen die grens aan.</li>
    <li><b>Uitbreiden kan vaak wel.</b> Veel merken verkopen losse uitbreidingsmodules die je aan dezelfde stekkerbatterij hangt. Kijk op de modelpagina wat de maximale capaciteit is voordat je de kleinste koopt.</li>
    <li><b>Zonnepanelen aansluiten verschilt.</b> Sommige stekkerbatterijen nemen zelf zonnepanelen aan, andere laden alleen uit het stopcontact en werken samen met je bestaande omvormer. Dat staat per model in de tabel op de <a href="/">vergelijker</a>.</li>
  </ul>

  <h2>Zo kies je</h2>
  <ul>
    <li><b>Begin bij de maat.</b> De <a href="/advies.html">keuzehulp</a> rekent uit hoeveel kWh bij jouw verbruik past. Te groot kopen kost geld dat je niet terugverdient.</li>
    <li><b>Reken het na.</b> De <a href="/rekenmodule.html">rekenmodule</a> laat zien wat een batterij per jaar oplevert bij een vast of een dynamisch contract, met of zonder zonnepanelen.</li>
    <li><b>Let op de aansturing.</b> Wil je hem laten meebewegen met de uurprijzen, kijk dan naar de <a href="/woordenlijst.html#koppel-score">Koppel-score</a>: die telt Homey, Home Assistant en dynamisch contract mee.</li>
    <li><b>Nieuw hier?</b> De <a href="/uitleg.html">uitleg</a> legt in gewone taal uit wat kWh, salderen en een dynamisch contract betekenen.</li>
  </ul>

  <div class="noot">Prijzen en specificaties veranderen regelmatig. Deze pagina wordt dagelijks automatisch bijgewerkt vanuit mijn <a href="/">vergelijker</a>; de prijs en specificaties op de website van de winkel zijn altijd leidend.</div>
</main>

${VOET_HTML}

<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   Vaste thuisbatterijen: de tegenhanger van de stekkerpagina.

   Op Reddit schreef iemand in november 2026 dat er nergens een overzicht van
   vaste installaties te vinden is, en dat deze site "alleen stekkerbatterijen"
   heeft. Ze stonden er wel, maar wie op de meterdata-pagina begon zag de
   eerste pas op plek 31, en er was geen pagina die ze bij elkaar zette.

   De vergelijkprijs is hier de prijs mét installatie (totaalprijs_van_eur).
   Een losse batterijmodule voor een hybride omvormer heeft een winkelprijs
   zonder die omvormer; die zou er naast een compleet systeem veel te
   goedkoop uitzien. Die modellen staan er wel, onderaan, met hun losse prijs
   en de vermelding dat omvormer en installatie erbij komen.
   ------------------------------------------------------------------ */

const VAST_BESTAND = "thuisbatterij-met-installateur.html";

const perKwhGeinstalleerd = (b) => (b.totaalprijs_van_eur && b.capaciteit_kwh ? b.totaalprijs_van_eur / b.capaciteit_kwh : null);
const FASE_TEKST = { "1-fase": "1-fase", "3-fase": "3-fase", beide: "1- of 3-fase" };
const TYPE_TEKST = { hybride: "hybride", "ac-gekoppeld": "AC-gekoppeld" };

function vastTabel(lijst) {
  return `<div class="tabel-blok los">
  <table class="data-tabel brede-tabel overzicht-tabel kolom-vast">
    <thead><tr>
      <th>Batterij</th>
      <th>Soort</th>
      <th>Capaciteit</th>
      <th>Geïnstalleerd vanaf</th>
      <th>Per kWh</th>
      <th>Fase</th>
      <th>Noodstroom</th>
    </tr></thead>
    <tbody>${lijst.map((b) => {
      const totaal = totaalprijsTekst(b);
      const los = bestePrijs(b);
      const perKwh = perKwhGeinstalleerd(b);
      const nood = vierwaardig(b.noodstroom);
      const prijsCel = totaal
        ? `<b>${totaal}</b>`
        : los
          ? `${eur(Prijs.vergelijkPrijs(los))}<br><small>alleen de batterij; omvormer en installatie komen erbij</small>`
          : "op aanvraag";
      return `
      <tr>
        <td>${merkLogoHtml(b.merk)}<a href="/batterij/${esc(b.id)}.html"><b>${esc(volledigeNaam(b))}</b></a></td>
        <td class="niet-afbreken">${esc(TYPE_TEKST[b.type] || b.type)}</td>
        <td class="niet-afbreken"${Prijs.capaciteitToelichting(b) ? ` title="${esc(Prijs.capaciteitToelichting(b))}"` : ""}>${nl(b.capaciteit_kwh)} kWh</td>
        <td>${prijsCel}</td>
        <td class="niet-afbreken">${perKwh ? eur(perKwh) : "n.b."}</td>
        <td class="niet-afbreken">${esc(FASE_TEKST[b.fase] || "n.b.")}</td>
        <td>${nood.status === "ja" ? `${Iconen.svg("ja")} Ja` : nood.status === "nee" ? `${Iconen.svg("nee")} Nee` : `~ ${esc(kortOmschrijving(nood.tekst, 90))}`}</td>
      </tr>`;
    }).join("")}</tbody>
  </table>
  </div>`;
}

function vastePagina() {
  const vast = data.batterijen
    .filter((b) => b.installatie === "installateur")
    .sort((a, b) => (perKwhGeinstalleerd(a) || Infinity) - (perKwhGeinstalleerd(b) || Infinity)
      || (perKwhInclBtw(a) || Infinity) - (perKwhInclBtw(b) || Infinity));
  if (!vast.length) throw new Error("Geen enkele batterij heeft installatie \"installateur\"; de pagina met vaste batterijen zou leeg zijn.");

  const metTotaal = vast.filter((b) => b.totaalprijs_van_eur);
  const zonderTotaal = vast.length - metTotaal.length;
  const stekker = data.batterijen.filter((b) => b.installatie === "zelf");
  const hybride = vast.filter((b) => b.type === "hybride").length;
  const ac = vast.filter((b) => b.type === "ac-gekoppeld").length;
  const caps = vast.map((b) => b.capaciteit_kwh).filter(Boolean);
  const vermogens = vast.map((b) => b.vermogen_kw).filter(Boolean);
  const stekkerCaps = stekker.map((b) => b.capaciteit_kwh).filter(Boolean);
  const totalen = metTotaal.map((b) => b.totaalprijs_van_eur);
  const totalenTot = metTotaal.map((b) => b.totaalprijs_tot_eur || b.totaalprijs_van_eur);
  const perKwhVast = mediaan(metTotaal.map(perKwhGeinstalleerd));
  const perKwhStekker = mediaan(stekker.map((b) => perKwhInclBtw(b)));
  const drieFase = vast.filter((b) => b.fase === "3-fase" || b.fase === "beide").length;
  const metNoodstroom = vast.filter((b) => vierwaardig(b.noodstroom).status !== "nee" && vierwaardig(b.noodstroom).status !== "onbekend").length;

  const titel = `Thuisbatterij met installateur: ${vast.length} vaste thuisbatterijen vergeleken`;
  const paginaTitel = besteTitel([
    `Vaste thuisbatterij vergelijken: ${vast.length} modellen (${JAAR})`,
    `Vaste thuisbatterij vergelijken (${JAAR})`,
  ]);
  const metaDesc = kortOmschrijving(
    `Hybride en AC-gekoppelde thuisbatterijen die een installateur plaatst: ${vast.length} modellen vergeleken op prijs inclusief installatie, fase en noodstroom.`,
  );

  const itemList = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": titel,
    "itemListElement": vast.map((b, i) => ({
      "@type": "ListItem",
      "position": i + 1,
      "name": volledigeNaam(b),
      "url": `${SITE}/batterij/${b.id}.html`,
    })),
  }, null, 2);

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(paginaTitel)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/${VAST_BESTAND}">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${VAST_BESTAND}">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">
${itemList}
  </script>
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/?installatie=installateur">${Iconen.svg("pijl-links")} Alle vaste thuisbatterijen in de vergelijker</a></p>
  <h1>${esc(titel)}</h1>
  <p class="datum-stempel">Dagelijks automatisch bijgewerkt · laatst gecontroleerd op ${datumNL(data.laatst_bijgewerkt || VANDAAG)}</p>

  <p>Een vaste thuisbatterij hangt in de meterkast of ernaast en wordt aangesloten door een installateur. Van de ${data.batterijen.length} batterijen op deze site zijn er ${vast.length} zo. Daarvan zijn er ${hybride} hybride, die samen met een hybride omvormer je zonnepanelen en de batterij aansturen, en ${ac} AC-gekoppeld, die met een eigen omvormer naast je bestaande installatie komen. Je ziet ze ook als <b>thuisaccu met installatie</b> of gewoon als <b>vaste thuisbatterij</b>.</p>

  <p>Hieronder staan ze alle ${vast.length}, gesorteerd op prijs per kWh inclusief installatie. Van ${metTotaal.length} ken ik een prijs voor een compleet geïnstalleerd systeem. ${zonderTotaal ? `Bij de andere ${zonderTotaal} staat alleen de prijs van de batterij; daar komen een omvormer en de installateur bij, dus vraag voor die modellen een offerte.` : ""}</p>

  ${vastTabel(vast)}

  <h2>Wat je ervoor terugkrijgt</h2>
  <p>Deze ${vast.length} batterijen lopen van ${nl(Math.min(...caps))} tot ${nl(Math.max(...caps))} kWh. ${drieFase} van de ${vast.length} zijn er in een driefasige uitvoering, die op alle drie de fasen van je meterkast levert. Dat telt bij een warmtepomp of laadpaal op drie fasen.</p>
  <ul>
    <li><b>Noodstroom is vaak mogelijk.</b> Bij ${metNoodstroom} van de ${vast.length} kan het, soms voor de hele woning en soms alleen voor één stopcontact. Meestal is er een aparte back-upkast of gateway voor nodig die de installateur erbij plaatst. Wat die kast kost en of hij in de prijs zit, staat per model op de productpagina.</li>
    <li><b>Groter dan een stekkerbatterij.</b> De stekkermodellen hier gaan tot ${nl(Math.max(...stekkerCaps))} kWh, de vaste tot ${nl(Math.max(...caps))} kWh. Met een warmtepomp of een elektrische auto is dat verschil merkbaar.</li>
    <li><b>Een eigen groep, geen 800 W-grens.</b> Een stekkerbatterij blijft op een gewone groep tot 800 W. Een vaste batterij heeft een eigen aansluiting in de meterkast en laadt en ontlaadt hier met ${nl(Math.min(...vermogens))} tot ${nl(Math.max(...vermogens))} kW.</li>
  </ul>

  <h2>Wat het kost</h2>
  <p>Een compleet geïnstalleerd systeem kost in mijn vergelijker van ${eur(Math.min(...totalen))} tot ${eur(Math.max(...totalenTot))}. Per kWh ligt de mediaan op ${eur(perKwhVast)}, tegenover ${eur(perKwhStekker)} per kWh voor een stekkerbatterij. Wat ik onder "geïnstalleerd" versta verschilt per bron: bij sommige modellen zit de omvormer erin, bij andere een back-upkast niet. Dat staat per model op de productpagina.</p>
  <p>Hoe die prijzen per maat uiteenlopen, staat op <a href="/${KOSTEN_BESTAND}">wat kost een thuisbatterij</a>.</p>

  <h2>Wanneer verdient hij zich terug?</h2>
  <p>Met alleen je eigen zonnestroom opslaan verdient een vaste batterij zich langzaam terug, omdat hij geïnstalleerd per kWh zo'n ${nl(Math.round((perKwhVast / perKwhStekker) * 10) / 10)} keer zo duur is als een stekkerbatterij. Met een dynamisch contract komt daar handel op uurprijzen bij, met goedkoop laden 's nachts of midden op de dag, ontladen in de avondpiek. Met ${nl(Math.min(...vermogens))} tot ${nl(Math.max(...vermogens))} kW verschuift een vaste batterij per uur een veelvoud van wat een stekkerbatterij van 800 W kan.</p>
  <ul>
    <li><b>Reken het na.</b> De <a href="/rekenmodule.html">rekenmodule</a> rekent per batterij met een vast of dynamisch contract, inclusief handel op uurprijzen.</li>
    <li><b>Met je eigen meterdata.</b> Op <a href="/meterdata.html?installatie=installateur">de meterdata-pagina</a> draaien alle vaste batterijen mee op je eigen afname en teruglevering. Handel op uurprijzen zit daar niet in, dus de uitkomst is daar de ondergrens.</li>
    <li><b>Dynamisch contract.</b> Hoe dat werkt en welke batterijen erop aangestuurd kunnen worden, staat op <a href="/${DYNAMISCH_BESTAND}">thuisbatterij met een dynamisch contract</a>.</li>
  </ul>

  <h2>Hybride of AC-gekoppeld?</h2>
  <ul>
    <li><b>Hybride</b> past als je zonnepanelen nog geen omvormer hebben, of als je omvormer aan vervanging toe is. Eén hybride omvormer stuurt dan de panelen en de batterij aan. Een batterij werkt alleen met een hybride omvormer van hetzelfde merk, of van een merk dat de fabrikant goedkeurt.</li>
    <li><b>AC-gekoppeld</b> past als je een goed werkende omvormer hebt. De batterij krijgt een eigen omvormer en hangt ernaast, zonder dat je bestaande installatie verandert.</li>
    <li><b>Twijfel je over de maat?</b> De <a href="/advies.html">keuzehulp</a> rekent uit hoeveel kWh bij je verbruik past. Liever zelf aansluiten? Dan staan de stekkermodellen op <a href="/${STEKKER_BESTAND}">thuisbatterij met stekker</a>.</li>
  </ul>

  <div class="noot">Prijzen en specificaties veranderen regelmatig. Een prijs inclusief installatie is een indicatie: de offerte van je installateur hangt af van je meterkast, de kabellengte en wat er al hangt. Deze pagina wordt dagelijks bijgewerkt vanuit mijn <a href="/">vergelijker</a>.</div>
</main>

${VOET_HTML}

<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   "Wat kost een thuisbatterij?"

   Een van de meest gestelde vragen, en overal wordt hij beantwoord met een
   tabel van capaciteit naar bedrag: 5 kWh is zoveel, 10 kWh is zoveel. Onze
   eigen gegevens zeggen dat dat niet klopt. De prijs per kilowattuur daalt
   hier niet met de maat; hij volgt de soort. Een stekkerbatterij zit rond de
   350 euro per kWh en een batterij die een installateur plaatst rond de 460,
   en juist de grootste modellen zijn het duurst per kWh.

   Die uitkomst is het waard om de pagina omheen te bouwen, want ze verandert
   wat iemand moet doen: eerst kiezen hoe je hem aansluit, dan pas hoe groot.
   Alle bedragen komen uit de vergelijker, dus ze bewegen mee met de dagelijkse
   prijscontrole in plaats van te bevriezen op de dag dat dit geschreven is.
   ------------------------------------------------------------------ */

const KOSTEN_BESTAND = "wat-kost-een-thuisbatterij.html";

const KLASSEN = [
  { naam: "tot 3 kWh", van: 0, tot: 3, waarvoor: "een enkele avondpiek, of een klein verbruik" },
  { naam: "3 tot 6 kWh", van: 3, tot: 6, waarvoor: "de meestgekozen maat voor een gezin zonder warmtepomp" },
  { naam: "6 tot 10 kWh", van: 6, tot: 10, waarvoor: "een huis met zonnepanelen en een hoger verbruik" },
  { naam: "10 kWh en meer", van: 10, tot: Infinity, waarvoor: "warmtepomp, elektrische auto of drie fasen" },
];

const mediaan = (getallen) => {
  const g = getallen.filter((n) => typeof n === "number").sort((a, b) => a - b);
  return g.length ? g[Math.floor(g.length / 2)] : null;
};

function kostenGroep(lijst) {
  const prijzen = lijst.map((b) => bestePrijs(b)).filter(Boolean).map((a) => Prijs.vergelijkPrijs(a));
  return {
    aantal: lijst.length,
    laagste: prijzen.length ? Math.min(...prijzen) : null,
    hoogste: prijzen.length ? Math.max(...prijzen) : null,
    perKwh: mediaan(lijst.map((b) => perKwhInclBtw(b))),
    stekker: lijst.filter((b) => b.type === "plug-in").length,
  };
}

function kostenTabel(rijen) {
  return `<div class="tabel-blok los">
  <table class="data-tabel brede-tabel overzicht-tabel kolom-vast">
    <thead><tr>
      <th>Capaciteit</th>
      <th>Modellen</th>
      <th>Prijs van &ndash; tot</th>
      <th>Mediaan per kWh</th>
      <th>Waarvoor</th>
    </tr></thead>
    <tbody>${rijen.map(({ klasse, cijfers }) => `
      <tr>
        <td><b>${esc(klasse.naam)}</b></td>
        <td class="niet-afbreken">${cijfers.aantal}<br><small>${cijfers.stekker === 0 ? "geen met stekker" : cijfers.stekker === cijfers.aantal ? "alle met stekker" : `${cijfers.stekker} met stekker`}</small></td>
        <td class="niet-afbreken">${cijfers.laagste ? `${eur(cijfers.laagste)} &ndash; ${eur(cijfers.hoogste)}` : "n.b."}</td>
        <td class="niet-afbreken">${cijfers.perKwh ? eur(cijfers.perKwh) : "n.b."}</td>
        <td>${esc(klasse.waarvoor)}</td>
      </tr>`).join("")}</tbody>
  </table>
  </div>`;
}

function kostenPagina() {
  const rijen = KLASSEN
    .map((klasse) => ({ klasse, lijst: data.batterijen.filter((b) => b.capaciteit_kwh >= klasse.van && b.capaciteit_kwh < klasse.tot) }))
    .filter((r) => r.lijst.length)
    .map((r) => ({ ...r, cijfers: kostenGroep(r.lijst) }));

  const stekker = data.batterijen.filter((b) => b.type === "plug-in");
  const vast = data.batterijen.filter((b) => b.type !== "plug-in");
  const perKwhStekker = mediaan(stekker.map((b) => perKwhInclBtw(b)));
  const perKwhVast = mediaan(vast.map((b) => perKwhInclBtw(b)));

  const compleet = (lijst) => {
    const van = lijst.filter((b) => b.totaalprijs_van_eur).map((b) => b.totaalprijs_van_eur);
    const tot = lijst.filter((b) => b.totaalprijs_van_eur).map((b) => b.totaalprijs_tot_eur || b.totaalprijs_van_eur);
    return van.length ? { van: Math.min(...van), tot: Math.max(...tot), aantal: van.length } : null;
  };
  const compleetStekker = compleet(stekker);
  const compleetVast = compleet(vast);
  const zonderCompleet = data.batterijen.filter((b) => !b.totaalprijs_van_eur).length;

  const alle = data.batterijen.map((b) => bestePrijs(b)).filter(Boolean).map((a) => Prijs.vergelijkPrijs(a));

  const titel = `Wat kost een thuisbatterij in ${JAAR}?`;
  const metaDesc = kortOmschrijving(
    `Van ${eur(Math.min(...alle))} tot ${eur(Math.max(...alle))} voor het apparaat, met de prijs per kWh per capaciteitsklasse. Dagelijks bijgewerkt uit ${data.batterijen.length} modellen.`,
  );

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(besteTitel([titel, "Wat kost een thuisbatterij?"]))}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/${KOSTEN_BESTAND}">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${KOSTEN_BESTAND}">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/">${Iconen.svg("pijl-links")} Alle thuisbatterijen vergelijken</a></p>
  <h1>${esc(titel)}</h1>
  <p class="datum-stempel">Dagelijks automatisch bijgewerkt · laatst gecontroleerd op ${datumNL(data.laatst_bijgewerkt || VANDAAG)}</p>

  <p class="intro">Voor het apparaat zelf: <b>${eur(Math.min(...alle))} tot ${eur(Math.max(...alle))}</b>, gerekend over de ${data.batterijen.length} modellen in mijn vergelijker. Dat is een groot bereik, en de capaciteit verklaart er minder van dan je zou denken.</p>

  <h2>Per capaciteit</h2>
  ${kostenTabel(rijen)}
  <p class="datum-stempel">Prijs van het apparaat, incl. btw, bij de goedkoopste winkel die ik vind. Waar geen winkel is, staat de richtprijs van de fabrikant. De mediaan is het middelste model van die groep. Dat is bewust niet het gemiddelde, want één uitschieter trekt een gemiddelde scheef, en die staat er in elke groep; over alle ${data.batterijen.length} modellen loopt de prijs per kWh van ${(() => { const pk = data.batterijen.map((b) => perKwhInclBtw(b)).filter((v) => typeof v === "number" && v > 0); return `${eur(Math.min(...pk))} tot ${eur(Math.max(...pk))}`; })()}.</p>

  ${CAPACITEIT_PAGINAS.some((k) => GEMAAKT.has(k.pad)) ? `<p>Alle modellen per maat, met prijs per kWh, Koppel-score en noodstroom, staan op een eigen pagina voor ${opsomming(CAPACITEIT_PAGINAS.filter((k) => GEMAAKT.has(k.pad)).map((k) => `<a href="/${k.pad}">${esc(k.naam)}</a>`))}.</p>\n\n  ` : ""}<h2>Groter is niet goedkoper per kilowattuur</h2>
  <p>Dat is de aanname achter bijna elk prijsoverzicht, en in mijn gegevens klopt hij niet. De mediaan per kWh ligt bij <b>${eur(perKwhStekker)}</b> voor een stekkerbatterij en bij <b>${eur(perKwhVast)}</b> voor een batterij die een installateur plaatst, terwijl de grootste modellen juist van die tweede soort zijn.</p>
  <p>De prijs per kilowattuur volgt dus niet de maat maar de <b>soort</b>. Dat draait de volgorde van je keuze om, want je bepaalt eerst hoe hij wordt aangesloten en dan pas hoe groot. Wat die twee soorten zijn, staat op <a href="/${STEKKER_BESTAND}">thuisbatterij met stekker</a>.</p>

  <h2>Wat er nog bij komt</h2>
  <p>De bedragen hierboven zijn het apparaat. Gebruiksklaar is iets anders, en dat verschilt sterk per soort:</p>
  <ul>
    ${compleetStekker ? `<li><b>Met stekker: ${eur(compleetStekker.van)} tot ${eur(compleetStekker.tot)} compleet.</b> Vaak is de winkelprijs al alles; soms komt er een P1-meter van een paar tientjes bij. Je sluit hem zelf aan; alleen een model boven 800 W vraagt een eigen groep, en dat is werk voor een installateur.</li>` : ""}
    ${compleetVast ? `<li><b>Met installateur: ${eur(compleetVast.van)} tot ${eur(compleetVast.tot)} compleet.</b> Hier zit het verschil met de kale apparaatprijs in montage, bekabeling, een omvormer als je die nog niet hebt, en werk in de meterkast.</li>` : ""}
    <li><b>Btw.</b> Alle bedragen op deze site zijn incl. btw. Ook als je de batterij samen met zonnepanelen koopt, betaal je over de batterij 21 procent btw; het nultarief geldt alleen voor de panelen. Wat er precies geldt staat op <a href="/regelgeving.html">regels en subsidies</a>.</li>
    ${zonderCompleet ? `<li><b>Van ${zonderCompleet} modellen weet ik de complete prijs niet.</b> Dat zijn er die alleen via een installateur gaan, waar het bedrag van je woning afhangt. Die staan in de tabel met de apparaatprijs; de offerte is leidend.</li>` : ""}
  </ul>

  <h2>Wat het je oplevert is een andere vraag</h2>
  <p>Een goedkope batterij die niet bij je verbruik past, verdient zichzelf niet terug. De <a href="/rekenmodule.html">rekenmodule</a> rekent uit wat een batterij per jaar oplevert bij jouw verbruik en contract, en de <a href="/advies.html">keuzehulp</a> zoekt de maat erbij. Reken met beide voordat je op de prijs afgaat, want het verschil tussen een vast en een dynamisch contract is voor de opbrengst groter dan het verschil tussen twee modellen.</p>

  <div class="noot">Prijzen veranderen dagelijks. Deze pagina wordt automatisch bijgewerkt vanuit mijn <a href="/">vergelijker</a>; de prijs op de website van de winkel is altijd leidend.</div>
  ${bronnenHtml(["btw"])}
</main>

${VOET_HTML}

<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   "Nu kopen of wachten?"

   De vraag van iemand die al besloten heeft dat hij er een wil - de duurste
   bezoeker die er is, en er stond geen woord over op de site.

   Waar deze pagina zich verre van houdt: voorspellen dat batterijen goedkoper
   worden. Dat is de standaardzin in dit hoekje van het internet, en wij kunnen
   hem niet waarmaken: het prijsverloop per winkel loopt pas sinds augustus
   2026, te kort voor een trend. Een bewering over een dalende lijn zou hier dus verzonnen
   zijn. Dat schrijven we ook op, want het is een van de twee argumenten die
   mensen tegenkomen en het is nergens op gebaseerd.

   Wat we wel kunnen: de dingen benoemen die aantoonbaar veranderen (de datum
   van de saldering, de btw, de wachtlijst bij de netbeheerder) en
   de bezoeker naar de rekenmodule sturen, want het antwoord hangt af van zijn
   contract en zijn verbruik en niet van het jaartal.
   ------------------------------------------------------------------ */

/* Bronnen onder de uitlegpagina's. Prijzen en specificaties komen uit de
   eigen vergelijker; regels en bedragen van buiten staan hier met de
   primaire bron, dezelfde als op regelgeving.html. Een pagina noemt alleen
   de bronnen van wat er op die pagina staat. */
const BRONNEN = {
  saldering: `<a href="https://www.eerstekamer.nl/wetsvoorstel/36611_wet_beeindiging" target="_blank" rel="noopener">Eerste Kamer, Wet beëindiging salderingsregeling (36.611)</a>, aangenomen 17 december 2024, en <a href="https://zoek.officielebekendmakingen.nl/stb-2025-17.html" target="_blank" rel="noopener">Staatsblad 2025, 17</a>`,
  terugleverkosten: `<a href="https://www.acm.nl/nl/publicaties/acm-terugleverkosten-zonnestroom-niet-onredelijk-contracten-wel-moeilijk-te-vergelijken" target="_blank" rel="noopener">ACM over terugleverkosten</a>, december 2025`,
  btw: `<a href="https://www.belastingdienst.nl/wps/wcm/connect/nl/btw/content/thuisbatterij-btw" target="_blank" rel="noopener">Belastingdienst, btw en thuisbatterij</a>`,
  belastingplan: `<a href="https://salderingcheck.nl/btw-thuisbatterij-blijft-21-procent-2027/" target="_blank" rel="noopener">Salderingcheck over het Belastingplan 2027</a>`,
  subsidie: `<a href="https://www.rvo.nl/subsidies-financiering/isde/isde-wat-wijzigt-er-2026" target="_blank" rel="noopener">RVO, wat wijzigt er in de ISDE in 2026</a>`,
  nettarieven: `<a href="https://www.acm.nl/system/files/documents/uitleg-over-volume-en-tijdsafhankelijke-nettarieven-voor-kleine-aansluitingen-acm.pdf" target="_blank" rel="noopener">ACM, uitleg bij het ontwerpbesluit over nieuwe nettarieven</a> (pdf), 8 oktober 2026`,
  energiebelasting: `<a href="https://solarmagazine.nl/nieuws-zonne-energie/i44213/kabinet-zoekt-nog-altijd-oplossing-voor-dubbele-energiebelasting-thuisbatterij" target="_blank" rel="noopener">Solar Magazine over dubbele energiebelasting bij een thuisbatterij</a>, 2026`,
};
function bronnenHtml(sleutels) {
  return `<h2>Bronnen</h2>
  <ul class="bron-lijst">
    <li>Prijzen en specificaties komen uit mijn eigen <a href="/">vergelijker</a>, met de winkelprijzen van ${datumNL(data.laatst_bijgewerkt || VANDAAG)}. Per model staat op de productpagina wanneer de prijs voor het laatst bevestigd is.</li>
${sleutels.map((k) => `    <li>${BRONNEN[k]}</li>`).join("\n")}
  </ul>
`;
}

const WACHTEN_BESTAND = "nu-kopen-of-wachten.html";

function wachtenPagina() {
  const korting = data.batterijen.filter((b) => Prijs.heeftKorting(b));
  const dynamisch = data.batterijen.filter((b) => ["ja", "deels"].includes(driewaardig(b.dynamisch_contract).status));
  const alle = data.batterijen.map((b) => bestePrijs(b)).filter(Boolean).map((a) => Prijs.vergelijkPrijs(a));

  const titel = "Thuisbatterij nu kopen of wachten?";
  const metaDesc = kortOmschrijving(
    "Wat er wel en niet verandert voor 2027: saldering, btw en de wachtlijst bij de netbeheerder. Met de redenen om te wachten, en de redenen die geen reden zijn.",
  );

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(besteTitel([`${titel} (${JAAR})`, titel]))}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/${WACHTEN_BESTAND}">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${WACHTEN_BESTAND}">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/">${Iconen.svg("pijl-links")} Alle thuisbatterijen vergelijken</a></p>
  <h1>${esc(titel)}</h1>
  <p class="datum-stempel">Dagelijks automatisch bijgewerkt · laatst gecontroleerd op ${datumNL(data.laatst_bijgewerkt || VANDAAG)}</p>

  <p class="intro">Het eerlijke antwoord is dat het niet aan het jaartal ligt. Een thuisbatterij verdient zichzelf terug uit het <i>verschil</i> tussen goedkope en dure uren, en dat verschil hangt af van je contract en je verbruik. Wie daar nu al genoeg van heeft, wint met wachten niets. Wie dat pas na 2027 krijgt, koopt nu iets dat een jaar stilligt.</p>

  <h2>Wat er echt verandert op 1 januari 2027</h2>
  <p>${VANDAAG < OVERGANG
    ? "De salderingsregeling stopt. Tot en met 31 december 2026 streep je teruggeleverde stroom nog weg tegen je verbruik; daarna krijg je er een terugleververgoeding voor die een stuk lager ligt dan wat je voor stroom betaalt."
    : "De salderingsregeling is op 1 januari 2027 gestopt. Voor teruggeleverde stroom krijg je nu een terugleververgoeding die een stuk lager ligt dan wat je voor stroom betaalt."} Daarmee wordt elke kilowattuur die je zélf gebruikt ineens veel meer waard, en dat is wat een batterij doet.</p>
  <p><b>Een batterij wordt na 2027 dus nuttiger, niet goedkoper.</b> Dat is het hele punt, en het wordt vaak omgedraaid tot "koop nu het nog kan". Er verdwijnt niets wat je nu nog moet grijpen. De volledige uitleg staat op <a href="/regelgeving.html">regels en subsidies</a>.</p>

  <h2>Redenen om niet te wachten</h2>
  <ul>
    <li><b>Je hebt al een dynamisch contract.</b> Dan levert een batterij nu al op, los van de saldering: laden als de prijs laag is, gebruiken als hij hoog is. ${dynamisch.length} van de ${data.batterijen.length} modellen in mijn vergelijker kunnen op wisselende stroomprijzen sturen, een deel daarvan via Home Assistant of de leverancier.</li>
    <li><b>Je levert veel terug en betaalt terugleverkosten.</b> Die kosten lopen nu al, niet pas in 2027. Elke maand wachten is een maand betalen om je eigen stroom kwijt te raken.</li>
    <li><b>Je wilt een zwaardere aansluiting.</b> Bij netcongestie kun je als kleinverbruiker op een wachtlijst komen. Een batterij vangt juist de piek af, dus die aanvraag wordt er niet makkelijker op door te wachten.</li>
    <li><b>Er staat nu een aanbieding op.</b> ${korting.length ? `Op dit moment ${korting.length === 1 ? "is dat bij één model het geval" : `zijn dat er ${korting.length}`}; ik markeer ze in de <a href="/">vergelijker</a>.` : "Op dit moment staat er bij geen enkel model een korting, maar dat wisselt per week."} Of een korting echt is, zie je op de productpagina: ik vergelijk de prijs elke ochtend met de laagste prijs van de 30 dagen ervoor.</li>
  </ul>

  <h2>Redenen om wel te wachten</h2>
  <ul>
    <li><b>Je hebt nog een vast contract dat pas later afloopt.</b> Zonder prijsverschil per uur en zonder terugleverkosten valt er weinig te verdienen. Laat de batterij samenvallen met een nieuw contract.</li>
    <li><b>Je weet nog niet hoe groot.</b> Te groot kopen kost geld dat je niet terugverdient, en dat is een duurdere vergissing dan een paar maanden later beslissen. Doe eerst de <a href="/advies.html">keuzehulp</a>.</li>
    <li><b>Je huis verandert nog.</b> Komt er een warmtepomp of een laadpaal, dan verandert je verbruikspatroon en daarmee de maat die past.</li>
    <li><b>Je weet al welk model je wilt.</b> Dan kun je een paar weken op de prijs letten. Zet een prijsalarm op de pagina van die batterij, of kijk bij de <a href="/prijsdalingen.html">prijsdalingen van deze week</a> welke modellen goedkoper werden.</li>
  </ul>

  <h2>Wat géén reden is</h2>
  <ul>
    <li><b>"Batterijen worden elk jaar goedkoper."</b> Dat kan ik niet hardmaken en ik doe het daarom niet. Mijn vergelijker houdt pas sinds augustus 2026 het prijsverloop per winkel bij, en dat is te kort voor een trend; een dalende lijn zou hier een aanname zijn en geen meting. Wat ik wel zie: het bereik loopt vandaag van ${eur(Math.min(...alle))} tot ${eur(Math.max(...alle))}, en dat verschil is groter dan wat een jaar wachten aan welke kant dan ook zou opleveren. Kiezen wat bij je past levert meer op dan timen.</li>
    <li><b>"De btw gaat eraf."</b> Het Belastingplan 2027 van Prinsjesdag 2026 laat de btw op thuisbatterijen op 21 procent staan, ook als je ze samen met zonnepanelen koopt. Zie <a href="/regelgeving.html#btw">regels en subsidies</a>.</li>
    <li><b>"Straks is er subsidie."</b> Er is in ${JAAR} geen landelijke aankoopsubsidie voor thuisbatterijen, en er ligt geen aangekondigde regeling klaar. Wachten op iets wat niet is aangekondigd is geen plan.</li>
    ${VANDAAG < OVERGANG
      ? `<li><b>"Ik moet erbij zijn voordat de saldering stopt."</b> Andersom: daarna is hij nuttiger. De datum is geen deadline voor de koper van een batterij.</li>`
      : `<li><b>"De saldering is gestopt, dus ik moet er nu snel bij zijn."</b> Een batterij levert sinds 1 januari 2027 meer op, maar dat voordeel loopt niet af. Neem de tijd om te vergelijken.</li>`}
    <li><b>"Ik wacht af wat de nieuwe nettarieven doen."</b> Het ontwerp van de ACM van 8 oktober 2026 maakt stroom van het net op winteravonden het duurst, en dat is juist de stroom die een batterij vervangt. Het gaat in op 1 januari 2029, en tot die tijd verandert er aan de opbrengst van een batterij niets. Zie <a href="/regelgeving.html#nettarieven">de regels voor 2029</a>.</li>
  </ul>

  <h2>Reken het na in plaats van te gokken</h2>
  <p>De <a href="/rekenmodule.html">rekenmodule</a> laat zien wat een batterij in jouw situatie per jaar oplevert, met of zonder zonnepanelen en bij een vast of dynamisch contract. Zet dezelfde som eens met en eens zonder saldering, want het verschil tussen die twee uitkomsten is precies wat wachten je kost of oplevert. Dat is een concreter antwoord dan welk artikel dan ook kan geven, inclusief dit.</p>
  <p>En wat het apparaat op dit moment kost, staat op <a href="/${KOSTEN_BESTAND}">wat kost een thuisbatterij</a>.</p>

  <div class="noot">Deze pagina beschrijft de regels zoals ze nu vastliggen, met de bronnen op <a href="/regelgeving.html">regels en subsidies</a>. Het is geen financieel advies en geen voorspelling.</div>
  ${bronnenHtml(["saldering", "terugleverkosten", "btw", "belastingplan", "subsidie", "nettarieven"])}
</main>

${VOET_HTML}

<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   Thuisbatterij zonder zonnepanelen

   Een vraag waar de site een FAQ-antwoord op had maar geen pagina (zie
   docs/zoekwoorden.md). Het antwoord is een som, dus deze pagina rekent hem
   met dezelfde rekenkern als de rekenmodule, op de middenaannames daarvan,
   voor elke batterij die zonder panelen kan werken en op uurprijzen kan
   sturen. Hybrides vallen af: die hebben een hybride omvormer nodig en zijn
   gebouwd om panelen op aan te sluiten. Zo blijft de tabel bij de dagelijkse
   prijsrun vanzelf kloppen met de prijzen op de rest van de site.
   ------------------------------------------------------------------ */

const ZONDER_PV_BESTAND = "thuisbatterij-zonder-zonnepanelen.html";

function zonderPvPagina() {
  const S = Rekenkern.STANDAARD;
  const verbruik = S.jaarVerbruik;
  const geschikt = data.batterijen.filter((b) => b.type !== "hybride" && ["ja", "deels"].includes(driewaardig(b.dynamisch_contract).status));
  const hybrides = data.batterijen.filter((b) => b.type === "hybride").length;
  const som = (b, contract) => {
    const prijs = Prijs.vergelijkPrijs(bestePrijs(b));
    if (!prijs || !b.capaciteit_kwh) return null;
    return {
      b, prijs,
      r: Rekenkern.bereken({ heeftPv: false, contract, investering: prijs, capaciteit: b.capaciteit_kwh, vermogenKw: b.vermogen_kw ?? null }),
    };
  };
  const rijen = geschikt.map((b) => som(b, "dynamisch")).filter(Boolean)
    .sort((x, y) => (x.r.terugverdientijd ?? 99) - (y.r.terugverdientijd ?? 99));
  const top = rijen.slice(0, 8);
  const binnenTien = rijen.filter((x) => x.r.terugverdientijd != null && x.r.terugverdientijd <= 10).length;
  const vastVerlies = Math.round(Rekenkern.bereken({ heeftPv: false, contract: "vast" }).kostenStandby);
  const perDagBuitenZon = verbruik * Rekenkern.AANDEEL_BUITEN_ZON / 365;
  const capTop = top.slice(0, 5).map((x) => x.b.capaciteit_kwh);
  const stilPct = Math.round((1 - perDagBuitenZon / 10) * 100);
  const jr = (n) => n == null ? "niet binnen 40 jaar" : `${nl(n.toFixed(1))} jaar`;

  const titel = "Thuisbatterij zonder zonnepanelen: wanneer verdien je hem terug?";
  const metaDesc = kortOmschrijving(
    `Zonder zonnepanelen verdient een thuisbatterij alleen met een dynamisch contract. Per model uitgerekend: wat hij per jaar oplevert en na hoeveel jaar hij is terugverdiend.`,
  );
  const vragen = [
    {
      vraag: "Heeft een thuisbatterij zin zonder zonnepanelen?",
      antwoord: `Alleen met een dynamisch energiecontract. Dan laadt de batterij op goedkope uren en gebruik je die stroom op dure uren. Met een vast contract is elke kWh even duur, dus valt er niets te verdienen; de batterij kost dan alleen stroom, met ${S.standbyWatt} watt sluipverbruik zo'n ${eur(vastVerlies)} per jaar.`,
    },
    {
      vraag: "Welke thuisbatterij werkt zonder zonnepanelen?",
      antwoord: `Een stekkerbatterij of een AC-gekoppelde batterij. Die laden uit het stopcontact of de meterkast. Van de ${data.batterijen.length} modellen in mijn vergelijker zijn er ${geschikt.length} die dat kunnen en ook op uurprijzen sturen. De ${hybrides} hybride batterijen vallen af, want die werken via een hybride omvormer die voor zonnepanelen bedoeld is.`,
    },
  ];
  const faq = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": vragen.map((v) => ({ "@type": "Question", "name": v.vraag, "acceptedAnswer": { "@type": "Answer", "text": v.antwoord } })),
  }, null, 2);

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(besteTitel(["Thuisbatterij zonder zonnepanelen: heeft het zin?", "Thuisbatterij zonder zonnepanelen"]))}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/${ZONDER_PV_BESTAND}">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${ZONDER_PV_BESTAND}">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">
${faq}
  </script>
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/">${Iconen.svg("pijl-links")} Alle thuisbatterijen vergelijken</a></p>
  <h1>Thuisbatterij zonder zonnepanelen</h1>
  <p class="datum-stempel">Dagelijks automatisch bijgewerkt · laatst gecontroleerd op ${datumNL(data.laatst_bijgewerkt || VANDAAG)}</p>

  <p class="intro">Het kan, maar alleen met een dynamisch contract, en alleen met het goede soort batterij. Zonder panelen is er geen zonnestroom om op te slaan. Wat overblijft is het prijsverschil tussen goedkope en dure uren, en met de middenaannames van mijn rekenmodule verdienen ${binnenTien} van de ${rijen.length} geschikte batterijen zich daarmee binnen tien jaar terug.</p>

${vragen.map((v) => `  <h2>${esc(v.vraag)}</h2>
  <p>${v.antwoord}</p>`).join("\n\n")}

  <h2>Wat hij per model oplevert</h2>
  <p>Gerekend met dezelfde som als de <a href="/rekenmodule.html">rekenmodule</a>: ${verbruik.toLocaleString("nl-NL")} kWh jaarverbruik, laden voor ${eur2(S.laadprijs)} en ontladen tegen ${eur2(S.ontlaadwaarde)} per kWh, ${S.rendement}% rendement, ${S.standbyWatt} watt sluipverbruik en ${S.degradatiePct}% capaciteitsverlies per jaar. Prijs is de laagste winkelprijs van vandaag, incl. btw.</p>
  <div class="tabel-wrap">
  <table class="vergelijk-tabel compact">
    <thead><tr><th>Batterij</th><th>Opslag</th><th>Prijs</th><th>Per jaar</th><th>Terug in</th></tr></thead>
    <tbody>${top.map(({ b, prijs, r }) => `
      <tr>
        <td><a href="/batterij/${esc(b.id)}.html"><b>${esc(volledigeNaam(b))}</b></a></td>
        <td class="niet-afbreken">${nl(b.capaciteit_kwh)} kWh</td>
        <td class="niet-afbreken">${eur(prijs)}</td>
        <td class="niet-afbreken">${eur(r.totaal)}</td>
        <td class="niet-afbreken"><b>${jr(r.terugverdientijd)}</b></td>
      </tr>`).join("")}</tbody>
  </table>
  </div>
  <p class="datum-stempel">De ${top.length} snelst terugverdiende van ${rijen.length} batterijen die zonder panelen werken en op uurprijzen sturen. Een prijsverschil van ${eur2(S.ontlaadwaarde - S.laadprijs)} per kWh, elke dag, is de bovenkant van wat een gemiddelde dag geeft; in de rekenmodule zie je ook de ongunstige kant.</p>

  <h2>Groter is hier niet beter</h2>
  <p>Zonder panelen vult een batterij alleen het verbruik buiten de zonuren. Bij ${verbruik.toLocaleString("nl-NL")} kWh per jaar is dat ongeveer ${nl(perDagBuitenZon.toFixed(1))} kWh per dag. Van een batterij van 10 kWh blijft dan elke dag zo'n ${stilPct}% ongebruikt, en dat deel heb je wel betaald. De vijf bovenaan in de tabel zijn daarom allemaal ${nl(Math.max(...capTop))} kWh of kleiner. Verbruik je meer, bijvoorbeeld met een warmtepomp of een elektrische auto, dan schuift de goede maat mee omhoog.</p>

  <h2>Wat de som de komende jaren verandert</h2>
  <ul>
    <li><b>Het einde van de saldering op 1 januari 2027</b> verandert voor jou niets. Je levert niets terug, dus je verliest ook niets.</li>
    <li><b>De nieuwe nettarieven vanaf 1 januari 2029</b> maken volgens het ACM-ontwerp van 8 oktober 2026 stroom van het net op winteravonden duurder. Precies die uren vervangt een batterij, dus zonder panelen wordt hij daarna eerder nuttiger. Zie <a href="/regelgeving.html#nettarieven">de regels voor 2029</a>.</li>
    <li><b>Btw terugvragen</b> kan als je als btw-ondernemer aantoonbaar handelt op uurprijzen; dat scheelt 21% op de aankoop. Zie <a href="/regelgeving.html#btw">regels en subsidies</a>.</li>
  </ul>

  <h2>Reken je eigen situatie</h2>
  <p>Vul in de <a href="/rekenmodule.html">rekenmodule</a> "geen zonnepanelen" en je eigen contract in. Twijfel je over de maat, doe dan eerst de <a href="/advies.html">keuzehulp</a>. Wat de modellen kosten per kWh staat op <a href="/${KOSTEN_BESTAND}">wat kost een thuisbatterij</a>, en de stekkermodellen samen op <a href="/${STEKKER_BESTAND}">thuisbatterij met stekker</a>.</p>

  <div class="noot">De opbrengsten op deze pagina zijn uitkomsten van een rekenmodel met vaste aannames, geen meting en geen voorspelling. Hoeveel prijsverschil er per dag echt is, wisselt per seizoen en per leverancier.</div>
  ${bronnenHtml(["saldering", "nettarieven", "btw"])}
</main>

${VOET_HTML}

<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   Thuisbatterij met een dynamisch contract

   "thuisbatterij dynamisch contract" werd op veel pagina's genoemd maar had
   geen eigen pagina (zie docs/zoekwoorden.md). Twee dingen die de bezoeker
   wil weten staan hier uitgerekend in plaats van beweerd: wat het contract
   aan de opbrengst verandert (vier keer dezelfde som uit de rekenkern, met en
   zonder panelen, vast en dynamisch) en welke batterijen zelf op uurprijzen
   sturen. Welke batterij met welke leverancier werkt staat er bewust niet in
   als tabel: de producttekst noemt een leverancier te onregelmatig om daar
   een volledige lijst van te maken, en een halve lijst leest als een hele.
   ------------------------------------------------------------------ */

const DYNAMISCH_BESTAND = "thuisbatterij-dynamisch-contract.html";

function dynamischPagina() {
  const S = Rekenkern.STANDAARD;
  const status = (b) => driewaardig(b.dynamisch_contract).status;
  const zelf = data.batterijen.filter((b) => status(b) === "ja");
  const omweg = data.batterijen.filter((b) => status(b) === "deels").length;
  const niet = data.batterijen.filter((b) => status(b) === "nee").length;
  const onbekend = data.batterijen.filter((b) => status(b) === "onbekend").length;
  const leveranciers = vereis("../data/leveranciers.json").leveranciers
    .filter((l) => l.contract === "dynamisch").map((l) => l.naam.replace(/\s*\(dynamisch\)$/, ""));

  // Hybrides rekenen niet mee: hun prijs dekt per model iets anders (alleen
  // een module, of een compleet systeem met omvormer en installatie), en een
  // terugverdientijd naast die van een stekkerbatterij zou appels met peren
  // zijn. Zie REDACTIE.md, "prijsomvang".
  const zelfHybride = zelf.filter((b) => b.type === "hybride");
  const metPrijs = zelf.filter((b) => b.type !== "hybride")
    .map((b) => ({ b, prijs: Prijs.vergelijkPrijs(bestePrijs(b)) })).filter((x) => x.prijs && x.b.capaciteit_kwh);
  const rekenen = (x, pv, contract) => Rekenkern.bereken({ heeftPv: pv, contract, investering: x.prijs, capaciteit: x.b.capaciteit_kwh, vermogenKw: x.b.vermogen_kw ?? null });
  const rijen = metPrijs.map((x) => ({ ...x, r: rekenen(x, true, "dynamisch") }))
    .sort((a, b) => (a.r.terugverdientijd ?? 99) - (b.r.terugverdientijd ?? 99));
  // Het voorbeeld: de goedkoopste per kWh van de stekker- en AC-batterijen die zelf sturen.
  const vb = [...metPrijs].sort((a, b) => a.prijs / a.b.capaciteit_kwh - b.prijs / b.b.capaciteit_kwh)[0];
  const scenario = [
    ["Met zonnepanelen, vast contract", true, "vast"],
    ["Met zonnepanelen, dynamisch contract", true, "dynamisch"],
    ["Zonder zonnepanelen, vast contract", false, "vast"],
    ["Zonder zonnepanelen, dynamisch contract", false, "dynamisch"],
  ].map(([naam, pv, c]) => ({ naam, r: rekenen(vb, pv, c) }));
  const jr = (n) => n == null ? "nooit" : `${nl(n.toFixed(1))} jaar`;
  const [pvVast, pvDyn] = scenario;

  const titel = "Thuisbatterij met een dynamisch contract: wat levert het op?";
  const metaDesc = kortOmschrijving(
    `Wat een dynamisch energiecontract aan de opbrengst van een thuisbatterij verandert, uitgerekend met en zonder zonnepanelen, en welke ${zelf.length} batterijen zelf op uurprijzen sturen.`,
  );
  const vragen = [
    {
      vraag: "Heb je een dynamisch contract nodig voor een thuisbatterij?",
      antwoord: `Met zonnepanelen niet, maar het helpt. In mijn rekenvoorbeeld met de ${esc(volledigeNaam(vb.b))} levert de batterij met panelen ${eur(pvVast.r.totaal)} per jaar op bij een vast contract en ${eur(pvDyn.r.totaal)} bij een dynamisch contract. Zonder zonnepanelen is een dynamisch contract de enige manier om iets te verdienen.`,
    },
    {
      vraag: "Welke thuisbatterijen sturen zelf op uurprijzen?",
      antwoord: `Van de ${data.batterijen.length} batterijen in mijn vergelijker sturen er ${zelf.length} zelf op de prijzen van een dynamisch contract. Bij ${omweg} kan het via een omweg, zoals een leverancier die de batterij aanstuurt of Home Assistant. Bij ${niet} kan het niet${onbekend ? `, en van ${onbekend} heb ik het niet kunnen nagaan` : ""}.`,
    },
  ];
  const faq = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": vragen.map((v) => ({ "@type": "Question", "name": v.vraag, "acceptedAnswer": { "@type": "Answer", "text": v.antwoord } })),
  }, null, 2);

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(besteTitel(["Thuisbatterij met dynamisch contract: wat levert het op?", "Thuisbatterij met dynamisch contract"]))}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/${DYNAMISCH_BESTAND}">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${DYNAMISCH_BESTAND}">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">
${faq}
  </script>
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/">${Iconen.svg("pijl-links")} Alle thuisbatterijen vergelijken</a></p>
  <h1>Thuisbatterij met een dynamisch contract</h1>
  <p class="datum-stempel">Dagelijks automatisch bijgewerkt · laatst gecontroleerd op ${datumNL(data.laatst_bijgewerkt || VANDAAG)}</p>

  <p class="intro">Bij een dynamisch contract betaal je per kwartier de prijs van de stroombeurs. Een batterij verdient dan op twee manieren, met zonnestroom die je 's avonds gebruikt en met stroom die hij inkoopt als die goedkoop is. In mijn rekenvoorbeeld levert de batterij daardoor ${eur(pvDyn.r.totaal - pvVast.r.totaal)} per jaar meer op dan met een vast contract.</p>

${vragen.map((v) => `  <h2>${esc(v.vraag)}</h2>
  <p>${v.antwoord}</p>`).join("\n\n")}

  <h2>Het rekenvoorbeeld</h2>
  <p>De ${esc(volledigeNaam(vb.b))} (${eur(vb.prijs)}) is van de stekker- en AC-batterijen die zelf op uurprijzen sturen vandaag de goedkoopste per kWh. Dezelfde som als de <a href="/rekenmodule.html">rekenmodule</a>, situatie vanaf 2027 zonder saldering: ${S.opwek.toLocaleString("nl-NL")} kWh zonnestroom per jaar, ${S.jaarVerbruik.toLocaleString("nl-NL")} kWh verbruik, laden voor ${eur2(S.laadprijs)} en ontladen tegen ${eur2(S.ontlaadwaarde)} per kWh.</p>
  <div class="tabel-wrap">
  <table class="vergelijk-tabel compact">
    <thead><tr><th>Situatie</th><th>Per jaar</th><th>Terug in</th></tr></thead>
    <tbody>${scenario.map(({ naam, r }) => `
      <tr><td>${naam}</td><td class="niet-afbreken">${r.totaal < 0 ? `&minus;${eur(-r.totaal)}` : eur(r.totaal)}</td><td class="niet-afbreken"><b>${jr(r.terugverdientijd)}</b></td></tr>`).join("")}</tbody>
  </table>
  </div>
  <p>Met panelen komt het meeste uit zonnestroom die je niet meer voor ${eur2(Rekenkern.TERUGLEVERING.vast.terugleverVergoeding)} per kWh teruglevert. Het dynamische contract voegt daar de dagen zonder zon aan toe, als de batterij anders leeg zou staan. Met een vast contract en zonder panelen kost de batterij alleen sluipstroom, ${S.standbyWatt} watt de klok rond.</p>

  <h2>Batterijen die zelf op uurprijzen sturen</h2>
  <p>${zelf.length} batterijen laden en ontladen op de beursprijzen zonder dat je een leverancier of Home Assistant nodig hebt. Hieronder de ${rijen.length} stekker- en AC-batterijen daarvan, met de terugverdientijd bij zonnepanelen en een dynamisch contract, op dezelfde aannames als hierboven.</p>
  <div class="tabel-wrap">
  <table class="vergelijk-tabel compact">
    <thead><tr><th>Batterij</th><th>Soort</th><th>Opslag</th><th>Prijs</th><th>Terug in</th></tr></thead>
    <tbody>${rijen.map(({ b, prijs, r }) => `
      <tr>
        <td><a href="/batterij/${esc(b.id)}.html"><b>${esc(volledigeNaam(b))}</b></a></td>
        <td>${b.type === "plug-in" ? "stekker" : esc(b.type)}</td>
        <td class="niet-afbreken">${nl(b.capaciteit_kwh)} kWh</td>
        <td class="niet-afbreken">${eur(prijs)}</td>
        <td class="niet-afbreken"><b>${jr(r.terugverdientijd)}</b></td>
      </tr>`).join("")}</tbody>
  </table>
  </div>
${zelfHybride.length ? `  <p>Ook deze ${zelfHybride.length} hybride batterijen sturen zelf: ${zelfHybride.map((b) => `<a href="/batterij/${esc(b.id)}.html">${esc(volledigeNaam(b))}</a>`).join(", ")}. Een terugverdientijd zet ik er niet bij, want wat hun prijs omvat verschilt per model, van alleen een batterijmodule tot een compleet systeem met omvormer en installatie. Dat staat per model op de productpagina.</p>` : ""}

  <h2>Via de leverancier of Home Assistant</h2>
  <p>Bij ${omweg} andere batterijen loopt de sturing via een omweg. Sommige leveranciers met een dynamisch contract sturen een batterij voor je aan, andere batterijen stuur je zelf met Home Assistant of Homey. Welke leverancier welke batterij ondersteunt, verandert regelmatig; controleer het bij de leverancier vóór je koopt. De ${leveranciers.length} dynamische leveranciers in mijn overzicht van terugleverkosten zijn ${leveranciers.slice(0, -1).join(", ")} en ${leveranciers[leveranciers.length - 1]}. De Koppel-score op elke productpagina zegt hoe goed een batterij op deze drie manieren te sturen is.</p>

  <h2>Waar je op let</h2>
  <ul>
    <li><b>Een dynamisch contract werkt twee kanten op.</b> Op een koude, windstille winteravond betaal je de hoge beursprijs voor wat de batterij niet dekt.</li>
    <li><b>Over geladen stroom betaal je energiebelasting.</b> In de som zit die in de laad- en de ontlaadprijs; het verlies van ${100 - S.rendement}% bij laden en ontladen betaal je dus ook.</li>
    <li><b>Een groter prijsverschil dan ${eur2(Rekenkern.SPREAD_GRENS)} per kWh, elke dag, is optimistisch.</b> Rekent een verkoper met meer, vraag dan waar dat getal vandaan komt.</li>
    <li><b>De onbalansmarkt is een extraatje, geen basis.</b> Zie de <a href="/thuisbatterij-slim-laden.html#day-ahead-en-onbalans">uitleg over day-ahead en onbalans</a>.</li>
  </ul>

  <h2>Verder lezen</h2>
  <ul>
    <li><a href="/${ZONDER_PV_BESTAND}">Thuisbatterij zonder zonnepanelen</a>: dezelfde som per model, als je geen panelen hebt.</li>
    <li><a href="/${CONTRACTEN_BESTAND}">Dynamische energiecontracten vergelijken</a>: vaste kosten, opslag en terugleververgoeding per leverancier.</li>
    <li><a href="/thuisbatterij-slim-laden.html#vast-of-dynamisch">Vast of dynamisch contract</a>: het verschil met grafiek.</li>
    <li><a href="/rekenmodule.html">Rekenmodule</a>: reken met je eigen verbruik en contract.</li>
    <li><a href="/${WACHTEN_BESTAND}">Nu kopen of wachten?</a></li>
  </ul>

  <div class="noot">De bedragen op deze pagina zijn uitkomsten van een rekenmodel met vaste aannames, geen meting en geen voorspelling. Dat een batterij "zelf stuurt" is per model nagekeken in de documentatie van de fabrikant; de toelichting staat op de productpagina.</div>
  ${bronnenHtml(["energiebelasting"])}
</main>

${VOET_HTML}

<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   Dynamische energiecontracten vergelijken

   Batterij en contract bepalen samen de opbrengst, en over het contract stond
   er alleen een rijtje namen. De som telt alleen op wat per leverancier
   verschilt (assets/contracten.js). Wat een leverancier niet zelf publiceert
   blijft leeg en krijgt geen bedrag: een getal van een andere site ernaast
   zetten zou de rangorde bepalen met iets dat ik niet kan nakijken.

   Commissie: krijgt een leverancier later een affiliate_url, dan volgt de link
   die met rel="sponsored" en verschijnt de melding. De volgorde kijkt er niet
   naar; contracten.test.mjs bewaakt dat.
   ------------------------------------------------------------------ */

const CONTRACTEN_BESTAND = "dynamisch-energiecontract-vergelijken.html";

function contractenPagina() {
  const bron = vereis("../data/leveranciers.json").leveranciers.filter((l) => l.dynamisch);
  const lijst = bron.map((l) => ({ id: l.id, naam: l.naam.replace(/\s*\(dynamisch\)$/, ""), dynamisch: l.dynamisch }));
  const A = Contracten.AFNAME_STANDAARD;
  const T = Contracten.TERUG_STANDAARD;
  const rijen = Contracten.rangschik(lijst, A, T);
  const metBedrag = rijen.filter((r) => r.kosten != null);
  const eerste = metBedrag[0];
  const laatste = metBedrag[metBedrag.length - 1];
  const kwh = (n) => n.toLocaleString("nl-NL");
  const ct = (n) => `€ ${n.toLocaleString("nl-NL", { minimumFractionDigits: 3, maximumFractionDigits: 5 })}`;
  const peil = lijst.map((l) => l.dynamisch.peildatum).sort()[0];
  const peilTekst = new Date(`${peil}-15T12:00:00Z`).toLocaleDateString("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" });
  const metCommissie = lijst.filter((l) => l.dynamisch.affiliate_url).map((l) => l.naam);
  const commissie = new Intl.ListFormat("nl", { type: "disjunction" }).format(metCommissie);
  // Voorbeelden om mee te beginnen; wie zijn jaarnota erbij heeft vult zelf in.
  const snel = [["Zonder zonnepanelen", 2500, 0], ["Met zonnepanelen", A, T], ["Panelen en een batterij", 1500, 1000, true]];
  const groot = (z) => z.charAt(0).toUpperCase() + z.slice(1);
  const ofOnbekend = (n, f) => (n == null ? "onbekend" : f(n));
  const kaart = ({ l, kosten }, i) => {
    const d = l.dynamisch;
    const plus = d.teruglever_plus_per_kwh ? `beursprijs + ${Contracten.tarief(d.teruglever_plus_per_kwh)}${d.teruglever_plus_excl_btw ? " (excl. btw)" : ""}` : "beursprijs";
    return `
    <li class="contract-kaart${i === 0 ? " is-laagste" : ""}" data-id="${esc(l.id)}">
      <div class="contract-kop">
        <h3>${esc(l.naam)}</h3>
        <p class="contract-prijs"><b data-kosten>${Contracten.bedrag(kosten)}</b> per jaar</p>
        <p class="contract-verschil" data-verschil>${Contracten.verschil(kosten, rijen)}</p>
      </div>
      <dl class="contract-feiten">
        <div><dt>Vast per maand</dt><dd>${ofOnbekend(d.vaste_kosten_maand, eur2)}</dd></div>
        <div><dt>Opslag per kWh</dt><dd data-opslag>${Contracten.tarief(Contracten.opslagBij(d, T))}</dd></div>
        <div><dt>Terugleveren</dt><dd>${plus}</dd></div>
        <div><dt>Opzeggen</dt><dd>${d.opzeggen ? esc(d.opzeggen) : "niet gevonden"}</dd></div>
      </dl>
      <a class="knop${kosten == null ? " knop-secundair" : ""}" href="${esc(d.affiliate_url || d.afsluit_url)}" target="_blank" rel="${d.affiliate_url ? "sponsored nofollow noopener" : "nofollow noopener"}">Bekijk bij ${esc(l.naam)}</a>
      <div class="contract-meer">${d.bonus_kort ? `
        <p><b data-bonus>Bonus, niet meegeteld.</b> ${esc(groot(d.bonus_kort))}.</p>` : ""}
        <p><b>Met een thuisbatterij.</b> ${esc(groot(d.batterij))}. ${d.dubbele_belasting ? `Dubbele energiebelasting ${esc(d.dubbele_belasting)}` : "Ik vond geen toezegging over dubbele energiebelasting"}.</p>
        <details><summary>Voorwaarden en bron</summary>
          <p>${esc(d.kanttekening)} <a href="${esc(d.bron)}" target="_blank" rel="nofollow noopener">Bron</a></p>
        </details>
      </div>
    </li>`;
  };

  const titel = "Dynamische energiecontracten vergelijken voor je thuisbatterij";
  const metaDesc = kortOmschrijving(`Vaste kosten, opslag en terugleververgoeding vanaf 2027 van ${lijst.length} dynamische energiecontracten, met jouw verbruik en met wat ze voor je thuisbatterij doen.`);
  const vragen = [
    {
      vraag: "Welk dynamisch energiecontract is het goedkoopst?",
      antwoord: `Bij ${kwh(A)} kWh afname en ${kwh(T)} kWh teruglevering per jaar is dat ${esc(eerste.l.naam)}, met ${eur(eerste.kosten)} per jaar aan vaste kosten en opslag. De hoogste van de ${metBedrag.length} is ${esc(laatste.l.naam)}, met ${eur(laatste.kosten)}. Het verschil is ${eur(Math.round(laatste.kosten) - Math.round(eerste.kosten))} per jaar. Bonussen in procenten tellen niet mee. Heb je geen thuisbatterij, dan kan de zonnebonus van NextEnergy daar nog hooguit € 75 per jaar afhalen.`,
    },
    {
      vraag: "Krijg je een zonnebonus als je een thuisbatterij hebt?",
      antwoord: "Niet altijd. Volgens de NextSolar-pagina van NextEnergy vervalt de bonus van 50% met een thuisbatterij. Zonneplan betaalt de bonus van 10% niet over stroom uit de eigen Zonneplan-batterij. Vraag het na voordat je overstapt om een bonus.",
    },
  ];
  const faq = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": vragen.map((v) => ({ "@type": "Question", "name": v.vraag, "acceptedAnswer": { "@type": "Answer", "text": v.antwoord } })),
  }, null, 2);

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(besteTitel(["Dynamische energiecontracten vergelijken", "Dynamisch energiecontract vergelijken"]))}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/${CONTRACTEN_BESTAND}">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${CONTRACTEN_BESTAND}">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">
${faq}
  </script>
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/">${Iconen.svg("pijl-links")} Alle thuisbatterijen vergelijken</a></p>
  <h1>Dynamische energiecontracten vergelijken</h1>
  <p class="datum-stempel">Tarieven met de hand nagekeken in ${peilTekst}, bij de leverancier zelf</p>

  <p class="intro">Alle ${lijst.length} leveranciers rekenen met dezelfde stroombeurs. Het verschil zit in wat ze daar bovenop vragen. Vul je verbruik in en je ziet dat bedrag per jaar, voor alleen stroom en met de tarieven die voor 2027 bekend zijn.</p>

  <section class="contract-invoer" aria-label="Je verbruik">
    <div class="contract-snel" role="group" aria-label="Voorbeelden">${snel.map(([naam, a, t, batterij]) => `
      <button type="button" class="aansluit-knop" data-contract-afname="${a}" data-contract-terug="${t}"${batterij ? " data-contract-batterij" : ""} aria-pressed="${a === A && t === T}">${naam}</button>`).join("")}
      <label class="aansluit-knop contract-bestand">Mijn meterbestand (CSV)<input class="visueel-verborgen" id="contractBestand" type="file" accept=".csv,.txt,text/csv"></label>
    </div>
    <div class="contract-velden">
      <label>Afname (kWh/jaar) <input id="contractAfname" type="text" inputmode="numeric" autocomplete="off" value="${A}"></label>
      <label>Teruglevering (kWh/jaar) <input id="contractTerug" type="text" inputmode="numeric" autocomplete="off" value="${T}"></label>
    </div>
    <p id="contractBestandStatus" class="contract-melding" role="status"></p>
    <p class="datum-stempel">De eerste drie zijn voorbeelden. Je eigen getallen staan op je jaarnota, of kies de export van je P1-meter of energieapp. Met zo'n bestand reken ik elk uur door tegen de echte beursprijs. Het blijft in je browser.</p>
  </section>

  <section class="contract-invoer contract-meting" id="contractMeting" aria-label="Vergelijk met je vaste contract" hidden>
    <h2>Dynamisch of vast?</h2>
    <p id="contractVast" class="contract-uitkomst" role="status"></p>
    <div class="contract-velden">
      <label>Vast, per kWh (€) <input id="contractVastPrijs" type="text" inputmode="decimal" autocomplete="off" value="0,30"></label>
      <label>Vast, per maand (€) <input id="contractVastMaand" type="text" inputmode="decimal" autocomplete="off" value="7,00"></label>
      <label>Je krijgt per kWh terug (€) <input id="contractVastTerug" type="text" inputmode="decimal" autocomplete="off" value="0,01"></label>
    </div>
    <label class="contract-vink"><input id="contractHeeftBatterij" type="checkbox"> Ik heb een thuisbatterij</label>
    <p class="datum-stempel">Voorbeeldbedragen, inclusief belasting. Vul in wat in je contract staat, en trek terugleverkosten af van wat je terugkrijgt.</p>
    <p class="contract-door"><a href="/meterdata.html?contract=dynamisch" id="contractNaarBatterij">Wat verdient een thuisbatterij bij jou op goedkope uren?</a></p>
  </section>

  <h2>Van goedkoop naar duur</h2>
  <p id="contractStatus" role="status">Bij ${kwh(A)} kWh afname en ${kwh(T)} kWh teruglevering is ${esc(eerste.l.naam)} de laagste, met ${Contracten.bedrag(eerste.kosten)} per jaar.</p>
  <div class="waarschuwing-kader" id="contractBatterij" hidden>Laadt je batterij ook uit het net en lever je die stroom later terug? Dan betaal je daar vanaf 2027 energiebelasting over, tenzij je leverancier dat corrigeert. Bij veel handelen kan dat zwaarder tellen dan het verschil in deze lijst. De toeslag van Zonneplan geldt niet voor stroom uit de Zonneplan-batterij, dus daar komt het jaarbedrag dan hoger uit.</div>
  <p class="datum-stempel">Afsluiten doe je op de site van de leverancier. ${commissie ? `Word je via de knop klant bij ${esc(commissie)}, dan ontvang ik een vergoeding, zonder extra kosten voor jou. ${metCommissie.length < lijst.length ? "Voor de andere links krijg ik niets. " : ""}De volgorde is niet te koop. <a href="/over-ons.html#commissie">Uitleg</a>` : "De volgorde is niet te koop en ik krijg nu niets voor deze links."}</p>
  <ol class="contract-lijst" id="contractLijst">${rijen.map(kaart).join("")}
  </ol>

  <h2>Zo reken ik</h2>
  <p>De kosten per jaar zijn 12 keer het vaste bedrag plus de opslag, min de vaste toeslag die je bij terugleveren krijgt. De beursprijs, de energiebelasting op je verbruik en de netbeheerkosten zitten er niet in. Bonussen van 10 tot 50% tellen niet mee, omdat die afhangen van de beursprijs op dat moment. Voor zonnepanelen zonder batterij kan een bonus de volgorde veranderen.</p>
  <p>Kies je een meterbestand, dan telt elk uur mee tegen de beursprijs van dat uur, met 21% btw, de opslag en € ${String(Contracten.ENERGIEBELASTING).replace(".", ",")} energiebelasting per kWh. Voor teruglevering reken ik de beursprijs zonder btw, plus de toeslag en de bonus van de leverancier. Uit een langer bestand telt het laatste jaar. De beursprijzen zijn die van toen en worden dagelijks aangevuld, de tarieven zijn die van 2027. Salderen telt dus niet meer mee.</p>
  <p class="datum-stempel">Uurprijzen van <a href="https://www.smard.de/en/datennutzung" target="_blank" rel="noopener">Bundesnetzagentur | SMARD.de</a> via <a href="https://api.energy-charts.info/" target="_blank" rel="noopener">Energy-Charts</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.nl" target="_blank" rel="noopener">CC BY 4.0</a>, afgerond en per uur gemiddeld.</p>
  <p>Sommige leveranciers rekenen per uur af, andere per kwartier. Dat maakt vooral uit als je batterij op de goedkoopste momenten stuurt.</p>

  <h2>Voor je overstapt</h2>
  <ul>
    <li><b>Je prijs wisselt.</b> Op een koude, windstille avond betaal je veel meer dan gemiddeld. Wie geen verbruik kan verschuiven, slaapt rustiger met een vast contract.</li>
    <li><b>Terugleveren kan geld kosten.</b> Is de beursprijs negatief, dan betaal je om stroom terug te leveren.</li>
    <li><b>Je hebt een slimme meter nodig</b> die op afstand uitgelezen mag worden.</li>
    <li><b>Kijk naar je oude contract.</b> Stop je een vast contract te vroeg, dan kan je huidige leverancier een opzegvergoeding vragen.</li>
    <li><b>Je hebt 14 dagen bedenktijd</b> als je online of via de telefoon afsluit.</li>
  </ul>

  <h2>Heb je een thuisbatterij?</h2>
  <p>Stuurt je batterij zelf op uurprijzen, dan heb je de aansturing van een leverancier niet nodig. Dat kunnen <a href="/${DYNAMISCH_BESTAND}">deze thuisbatterijen</a>.</p>

${vragen.map((v) => `  <h2>${esc(v.vraag)}</h2>
  <p>${v.antwoord}</p>`).join("\n\n")}

  <h2>Verder rekenen</h2>
  <ul>
    <li><a href="/rekenmodule.html">Rekenmodule</a>: wat levert een batterij op met een vast of dynamisch contract?</li>
    <li><a href="/meterdata.html">Meterdata-check</a>: laat een batterij uur voor uur meedraaien op je eigen verbruik.</li>
  </ul>

  <div class="noot">Dit is geen volledig overzicht van alle dynamische contracten in Nederland. Bedragen zijn incl. btw, behalve de toeslag bij terugleveren. Tarieven veranderen; het aanbod van de leverancier is leidend.</div>
</main>

${VOET_HTML}

<script type="application/json" id="contractData">${JSON.stringify(lijst).replace(/</g, "\\u003c")}</script>
<script src="/assets/meterdata.js?v=${ASSET_VERSIE}" defer></script>
<script src="/assets/contracten.js?v=${ASSET_VERSIE}" defer></script>
<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   Vergelijkingspagina's "X vs Y" (SEO-landingspagina's voor veel
   gezochte duels). Volledig uit de data gegenereerd en dagelijks
   herbouwd, zodat prijzen en scores actueel blijven.
   ------------------------------------------------------------------ */

const HANDMATIG = [
  { a: "sessy-5kwh", b: "homewizard-plug-in-battery" },
  { a: "marstek-venus-e-3", b: "sessy-5kwh" },
  { a: "marstek-venus-e-3", b: "homewizard-plug-in-battery" },
  { a: "marstek-venus-e-3", b: "marstek-venus-c-768" },
  { a: "tesla-powerwall-3", b: "sigenergy-sigenstor-8kwh" },
  { a: "ecoflow-stream-ac-pro", b: "anker-solix-solarbank-3-pro" },
  { a: "huawei-luna2000-10", b: "byd-battery-box-hvm-11" },
  { a: "zendure-solarflow-4000-mix-ac", b: "zendure-solarflow-3000-mix-ac" },
  // Eigen titel: gezocht wordt op "solaredge thuisbatterij (prijs)" en
  // "1 fase" of "3 fase", niet op de twee modelnamen.
  {
    a: "solaredge-home-battery-48v", b: "solaredge-home-battery-400v",
    titel: "SolarEdge thuisbatterij: 48V (3-fase) of 400V (1-fase)?",
    omschrijving: "Welke SolarEdge thuisbatterij past bij jouw omvormer? De 48V hoort bij een 3-fase Home Hub, de 400V bij 1-fase. Prijs per kWh en noodstroom naast elkaar.",
  },
];

/* De paren die de generator zelf kiest; zie scripts/paren.mjs. Eenmaal
   gekozen blijven ze in data/vergelijk-paren.json staan, zodat een adres niet
   verdwijnt als een prijs verschuift. */
const PAREN_BESTAND = resolve(ROOT, "data/vergelijk-paren.json");
const parenOpslag = existsSync(PAREN_BESTAND)
  ? JSON.parse(readFileSync(PAREN_BESTAND, "utf8"))
  : { toelichting: "Vergelijkingspagina's die de generator zelf koos (scripts/paren.mjs). Alleen aanvullen, niet weghalen: elk paar is een adres.", paren: [] };
{
  const hulp = {
    perKwh: perKwhInclBtw,
    koppelScore,
    koppelBekend: (b) => [b.homey, b.home_assistant, b.dynamisch_contract].every((w) => w != null),
    nood: (b) => vierwaardig(b.noodstroom).status,
  };
  const nieuw = kiesParen(data.batterijen, [...HANDMATIG, ...parenOpslag.paren], hulp)
    .filter((p) => !VOORBEELDEN || VOORBEELDEN.has(`vergelijk/${p.a}-vs-${p.b}.html`));
  if (nieuw.length) {
    parenOpslag.paren.push(...nieuw.map((p) => ({ ...p, sinds: VANDAAG })));
    writeFileSync(PAREN_BESTAND, JSON.stringify(parenOpslag, null, 2) + "\n", "utf8");
    console.log(`${nieuw.length} nieuwe vergelijking(en) gekozen: ${nieuw.map((p) => `${p.a} vs ${p.b}`).join(", ")}`);
  }
}

const VERGELIJKINGEN_ALLE = [
  ...HANDMATIG,
  ...parenOpslag.paren.map(({ a, b }) => ({ a, b, auto: true })),
].map((v) => ({ ...v, slug: `${v.a}-vs-${v.b}` }));

const batterijById = Object.fromEntries(data.batterijen.map((b) => [b.id, b]));
const verborgenById = Object.fromEntries(VERBORGEN.map(({ product }) => [product.id, product]));
// Een vergelijking met een batterij die er nu niet op staat, verdwijnt mee.
const VERGELIJKINGEN_WEG = VERGELIJKINGEN_ALLE.filter((v) => !batterijById[v.a] || !batterijById[v.b]);
const VERGELIJKINGEN = VERGELIJKINGEN_ALLE.filter((v) => batterijById[v.a] && batterijById[v.b]);
// "Sessy" + "Sessy 5 kWh" wordt anders "Sessy Sessy 5 kWh"
const volledigeNaam = (b) => b.model.toLowerCase().startsWith(b.merk.toLowerCase()) ? b.model : `${b.merk} ${b.model}`;
const perKwhVan = perKwhInclBtw;
const buitenGeschikt = (b) => /IP6[5-7]/.test(b.ip_klasse || "");

// Feitelijke pluspunten van x ten opzichte van y, alleen op basis van de data.
function pluspunten(x, y) {
  const p = [];
  const px = perKwhVan(x), py = perKwhVan(y);
  if (px && py && px < py) p.push(`is per kWh opslag goedkoper (${eur(px)} tegenover ${eur(py)} per kWh)`);
  // Een onbekend veld telt als 0 in de score; dan is een hogere score geen voordeel.
  const kentKoppeling = (b) => [b.homey, b.home_assistant, b.dynamisch_contract].every((w) => w != null);
  if (kentKoppeling(x) && kentKoppeling(y) && koppelScore(x) > koppelScore(y)) p.push(`is beter slim aan te sturen (Koppel-score ${koppelScore(x)}/6 tegenover ${koppelScore(y)}/6)`);
  if (vierwaardig(x.noodstroom).status === "ja" && vierwaardig(y.noodstroom).status !== "ja") p.push("heeft noodstroom bij een stroomstoring");
  if (x.installatie === "zelf" && y.installatie !== "zelf") p.push("sluit je zelf aan op een stopcontact, zonder installateur");
  if (buitenGeschikt(x) && y.ip_klasse && !buitenGeschikt(y)) p.push(`kan ook buiten worden geplaatst (${esc(x.ip_klasse)})`);
  if (x.garantie_jaar && y.garantie_jaar && x.garantie_jaar > y.garantie_jaar) p.push(`heeft langere garantie (${x.garantie_jaar} tegenover ${y.garantie_jaar} jaar)`);
  if (x.capaciteit_kwh && y.capaciteit_kwh && x.capaciteit_kwh > y.capaciteit_kwh * 1.25) p.push(`biedt meer opslag (${nl(x.capaciteit_kwh)} tegenover ${nl(y.capaciteit_kwh)} kWh)`);
  if (x.vermogen_kw && y.vermogen_kw && x.vermogen_kw > y.vermogen_kw * 1.25) p.push(`levert meer vermogen (${nl(x.vermogen_kw)} tegenover ${nl(y.vermogen_kw)} kW)`);
  return p;
}

function vergelijkingsPagina(v) {
  const A = batterijById[v.a], B = batterijById[v.b];
  const naam = volledigeNaam;
  const besteA = bestePrijs(A), besteB = bestePrijs(B);
  const badgeIcoon = { ja: Iconen.svg("ja"), deels: Iconen.svg("deels"), nee: Iconen.svg("nee"), onbekend: Iconen.svg("onbekend") };
  const d3kort = (w) => { const d = driewaardig(w); return `${badgeIcoon[d.status]} ${d.status === "ja" ? "Ja" : d.status === "nee" ? "Nee" : esc(d.tekst)}`; };

  const rij = (label, wa, wb, winnaar = -1) =>
    `<tr><th>${esc(label)}</th>` +
    `<td>${winnaar === 0 ? `<b>${wa}</b>` : wa}</td>` +
    `<td>${winnaar === 1 ? `<b>${wb}</b>` : wb}</td></tr>`;

  const laagWint = (x, y) => (x == null || y == null || x === y) ? -1 : (x < y ? 0 : 1);
  const hoogWint = (x, y) => (x == null || y == null || x === y) ? -1 : (x > y ? 0 : 1);
  const perA = perKwhVan(A), perB = perKwhVan(B);
  const typeLabelVan = (b) => ({ "plug-in": "Plug-in (stopcontact)", "ac-gekoppeld": "AC-gekoppeld", "hybride": "Hybride omvormer" }[b.type] || b.type);
  const noodA = vierwaardig(A.noodstroom), noodB = vierwaardig(B.noodstroom);

  const plusA = pluspunten(A, B), plusB = pluspunten(B, A);
  const titel = v.titel || `${naam(A)} vs ${naam(B)}: welke thuisbatterij?`;
  // Bij een lange modelnaam ("SigenStor 8 kWh + 8 kW omvormer") past zelfs de
  // kale vergelijking niet meer; dan volstaat merk plus capaciteit.
  //
  // Behalve bij twee modellen van hetzelfde merk met dezelfde maat: dan levert
  // die afkorting "Zendure 8 kWh vs Zendure 8 kWh" op, een titel waaruit de
  // bezoeker niet kan opmaken wat er vergeleken wordt. Staat de merknaam al
  // vooraan, dan is het model het onderscheid en de merknaam de ruimtevreter.
  const zelfdeMerk = A.merk === B.merk;
  const modelKort = (b) => b.model.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const kortAf = (b) => (zelfdeMerk ? modelKort(b) : `${b.merk} ${nl(b.capaciteit_kwh)} kWh`);
  const paginaTitel = besteTitel([
    ...(v.titel ? [v.titel] : []),
    `${naamZonderHaakjes(A)} vs ${naamZonderHaakjes(B)}`,
    ...(zelfdeMerk ? [`${naamZonderHaakjes(A)} vs ${modelKort(B)}`] : []),
    `${kortAf(A)} vs ${kortAf(B)}`,
  ]);
  const metaDesc = kortOmschrijving(v.omschrijving || `${naamZonderHaakjes(A)} of ${naamZonderHaakjes(B)}? Vergelijk prijs per kWh, capaciteit, noodstroom en slimme aansturing. Prijzen dagelijks gecontroleerd.`);

  const itemList = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": titel,
    "itemListElement": [A, B].map((b, i) => ({
      "@type": "ListItem", "position": i + 1, "name": naam(b), "url": `${SITE}/batterij/${b.id}.html`,
    })),
  }, null, 2);

  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(paginaTitel)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${SITE}/vergelijk/${esc(v.slug)}.html">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/vergelijk/${esc(v.slug)}.html">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">
${itemList}
  </script>
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/">${Iconen.svg("pijl-links")} Alle thuisbatterijen vergelijken</a></p>
  <h1>${v.titel ? esc(v.titel) : `${esc(naam(A))} vs ${esc(naam(B))}`}</h1>
  <p class="datum-stempel">Prijzen dagelijks automatisch gecontroleerd · laatst op ${datumNL(data.laatst_bijgewerkt || VANDAAG)}</p>
  <p>${v.auto
    ? `Twee thuisbatterijen van hetzelfde type en met een vergelijkbare capaciteit (${nl(A.capaciteit_kwh)} en ${nl(B.capaciteit_kwh)} kWh) naast elkaar, op basis van dezelfde feiten als in mijn <a href="/">vergelijker</a>.`
    : `Twee veelvergeleken thuisbatterijen naast elkaar, op basis van dezelfde feiten als in mijn <a href="/">vergelijker</a>.`} Onder de tabel staan de belangrijkste verschillen op een rij. Vetgedrukt is het model dat op dat punt objectief in het voordeel is.</p>

  <div class="tabel-blok los">
  <table class="data-tabel brede-tabel duel-tabel kolom-vast">
    <thead><tr>
      <th></th>
      <th><a href="/batterij/${esc(A.id)}.html">${esc(naam(A))}</a></th>
      <th><a href="/batterij/${esc(B.id)}.html">${esc(naam(B))}</a></th>
    </tr></thead>
    <tbody>
      ${rij("Beste prijs incl. btw", besteA ? `${eur(Prijs.vergelijkPrijs(besteA))}<br><small>bij ${esc(Kaart.winkelNaam(besteA))}</small>` : "op aanvraag", besteB ? `${eur(Prijs.vergelijkPrijs(besteB))}<br><small>bij ${esc(Kaart.winkelNaam(besteB))}</small>` : "op aanvraag")}
      ${rij("Compleet gebruiksklaar (indicatie)", totaalprijsTekst(A) || "op aanvraag", totaalprijsTekst(B) || "op aanvraag")}
      ${rij("Prijs per kWh opslag", perA ? eur(perA) : "n.b.", perB ? eur(perB) : "n.b.", laagWint(perA, perB))}
      ${rij("Capaciteit", `${nl(A.capaciteit_kwh)} kWh${Prijs.capaciteitLabelHtml(A)}${A.uitbreidbaar_tot_kwh ? ` <small>(tot ${nl(A.uitbreidbaar_tot_kwh)})</small>` : ""}`, `${nl(B.capaciteit_kwh)} kWh${Prijs.capaciteitLabelHtml(B)}${B.uitbreidbaar_tot_kwh ? ` <small>(tot ${nl(B.uitbreidbaar_tot_kwh)})</small>` : ""}`)}
      ${rij("Vermogen", A.vermogen_kw ? `${nl(A.vermogen_kw)} kW` : "n.b.", B.vermogen_kw ? `${nl(B.vermogen_kw)} kW` : "n.b.", hoogWint(A.vermogen_kw, B.vermogen_kw))}
      ${rij("Type en installatie", `${esc(typeLabelVan(A))}<br><small>${A.installatie === "zelf" ? "zelf aan te sluiten" : "door installateur"}</small>`, `${esc(typeLabelVan(B))}<br><small>${B.installatie === "zelf" ? "zelf aan te sluiten" : "door installateur"}</small>`)}
      ${rij("Koppel-score", `${koppelScore(A)}/6`, `${koppelScore(B)}/6`, hoogWint(koppelScore(A), koppelScore(B)))}
      ${rij("Homey", d3kort(A.homey), d3kort(B.homey))}
      ${rij("Home Assistant", d3kort(A.home_assistant), d3kort(B.home_assistant))}
      ${rij("Dynamisch contract", d3kort(A.dynamisch_contract), d3kort(B.dynamisch_contract))}
      ${rij("Noodstroom", `${badgeIcoon[noodA.status]} ${esc(noodA.status === "deels" ? noodA.tekst : noodA.status.charAt(0).toUpperCase() + noodA.status.slice(1))}`, `${badgeIcoon[noodB.status]} ${esc(noodB.status === "deels" ? noodB.tekst : noodB.status.charAt(0).toUpperCase() + noodB.status.slice(1))}`)}
      ${rij("Beschermingsgraad (IP)", A.ip_klasse ? `${esc(A.ip_klasse)}${A.buiten_toelichting ? `<br><small>${esc(A.buiten_toelichting)}</small>` : ""}` : "onbekend", B.ip_klasse ? `${esc(B.ip_klasse)}${B.buiten_toelichting ? `<br><small>${esc(B.buiten_toelichting)}</small>` : ""}` : "onbekend")}
      ${rij("Garantie", A.garantie_jaar ? `${A.garantie_jaar} jaar` : "n.b.", B.garantie_jaar ? `${B.garantie_jaar} jaar` : "n.b.", hoogWint(A.garantie_jaar, B.garantie_jaar))}
      ${rij("Laadcycli", A.cycli ? esc(Kaart.cycliTekst(A)) : "n.b.", B.cycli ? esc(Kaart.cycliTekst(B)) : "n.b.")}
      ${rij("Rendement heen en terug", Kaart.rendementHtml(A) || "geen opgave gevonden", Kaart.rendementHtml(B) || "geen opgave gevonden")}
      ${rij("App", esc(A.app || "n.b."), esc(B.app || "n.b."))}
    </tbody>
  </table>
  </div>

  <h2>De belangrijkste verschillen</h2>
  <ul>
    ${plusA.length ? `<li><b>De ${esc(naam(A))}</b> ${plusA.join(", ")}.</li>` : ""}
    ${plusB.length ? `<li><b>De ${esc(naam(B))}</b> ${plusB.join(", ")}.</li>` : ""}
    ${!plusA.length && !plusB.length ? "<li>Op de vergeleken punten ontlopen deze batterijen elkaar weinig; kijk vooral naar prijs en beschikbaarheid.</li>" : ""}
  </ul>
  <p class="datum-stempel">Deze verschillen worden automatisch afgeleid uit de specificaties hierboven en veranderen mee met de dagelijkse prijscontrole.</p>

  <h2>Verder kijken</h2>
  <ul>
    <li>Alle details, actuele aanbiedingen en winkels: <a href="/batterij/${esc(A.id)}.html">${esc(naam(A))}</a> · <a href="/batterij/${esc(B.id)}.html">${esc(naam(B))}</a></li>
    <li>Wat leveren ze op in jouw situatie? Reken de terugverdientijd uit voor de <a href="/rekenmodule.html?batterij=${encodeURIComponent(A.id)}">${esc(naam(A))}</a> of de <a href="/rekenmodule.html?batterij=${encodeURIComponent(B.id)}">${esc(naam(B))}</a>.</li>
    <li>Twijfel je over de juiste maat? Doe de <a href="/advies.html">keuzehulp</a>.</li>
  </ul>

  <div class="noot">Prijzen en specificaties veranderen regelmatig; deze pagina wordt dagelijks automatisch herbouwd. De prijs en voorwaarden op de website van de winkel zijn altijd leidend.</div>
</main>

${VOET_HTML}

<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------
   Pagina's schrijven
   ------------------------------------------------------------------ */

/* ------------------------------------------------------------------
   Merk-, capaciteits- en aansluitingspagina's

   Elke pagina is een doorsnede van dezelfde gegevens als de vergelijker, met
   tekst die uit die doorsnede volgt: aantallen, prijs per kWh, Koppel-score,
   noodstroom en aansluiting. Een doorsnede met te weinig modellen met een
   prijs krijgt geen pagina, want dan valt er niets te vergelijken.

   De tabel staat op prijs per kWh, en dat staat er ook bij. De volgorde van
   de vergelijker zelf en de Koppel-score blijven zoals ze zijn.

   Een pagina die er eenmaal is, verdwijnt niet stil: zakt een merk of klasse
   onder de grens, dan wordt het een korte pagina met noindex (data/
   doorsneden.json houdt bij welke er ooit waren).
   ------------------------------------------------------------------ */

const MIN_MERK = 2;
const MIN_DOORSNEDE = 3;
const slugVan = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const noodStatus = (b) => vierwaardig(b.noodstroom).status;
const NOOD_KORT = { ja: "Ja", deels: "Met extra hardware", nee: "Nee", onbekend: "Onbekend" };
const TYPE_KORT = { "plug-in": "Stekker", "hybride": "Hybride", "ac-gekoppeld": "AC-gekoppeld" };
const faseTekst = (b) => (b.fase === "beide" ? "1- en 3-fase" : b.fase || "onbekend");
const opsomming = (delen) => (delen.length > 1 ? `${delen.slice(0, -1).join(", ")} en ${delen.at(-1)}` : delen[0] || "");

/* Een echte winkelprijs, geen richtprijs. */
const heeftWinkelprijs = (b) => { const a = bestePrijs(b); return !!a && !a.is_richtprijs; };

/** De cijfers van een doorsnede, in één keer uitgerekend. */
function doorsnede(lijst) {
  const metPrijs = lijst.filter((b) => perKwhInclBtw(b));
  const prijzen = metPrijs.map((b) => Prijs.vergelijkPrijs(bestePrijs(b)));
  const perKwh = metPrijs.map((b) => ({ b, p: perKwhInclBtw(b) })).sort((x, y) => x.p - y.p);
  /* Wat tegen de markt afgezet wordt, telt alleen winkelprijzen, net als de markt
     zelf. Anders vergelijkt de zin twee verschillende soorten prijzen. */
  const winkel = perKwh.filter((x) => heeftWinkelprijs(x.b));
  const caps = lijst.map((b) => b.capaciteit_kwh).filter(Boolean);
  return {
    lijst, metPrijs, perKwh, winkel,
    aantal: lijst.length,
    prijsMin: prijzen.length ? Math.min(...prijzen) : null,
    prijsMax: prijzen.length ? Math.max(...prijzen) : null,
    capMin: caps.length ? Math.min(...caps) : null,
    capMax: caps.length ? Math.max(...caps) : null,
    mediaanPerKwh: winkel.length ? mediaan(winkel.map((x) => x.p)) : null,
    goedkoopst: perKwh[0] || null,
    koppelHoog: lijst.filter((b) => koppelScore(b) >= 5).length,
    nood: { ja: lijst.filter((b) => noodStatus(b) === "ja").length, deels: lijst.filter((b) => noodStatus(b) === "deels").length, nee: lijst.filter((b) => noodStatus(b) === "nee").length, onbekend: lijst.filter((b) => noodStatus(b) === "onbekend").length },
    stekker: lijst.filter((b) => b.installatie === "zelf").length,
    vast: lijst.filter((b) => b.installatie !== "zelf").length,
    bruto: lijst.filter((b) => b.capaciteit_soort !== "bruikbaar").length,
  };
}
const ALLES = doorsnede(data.batterijen);

/* De markt: alleen modellen met een echte winkelprijs, geen richtprijzen. Elke
   zin die een groep of merk tegen "alle batterijen" afzet gebruikt deze, en
   de cijfers op uitleg.html ook. Eerst telden de merkpagina's 57 batterijen
   "met een actuele prijs" (mediaan € 365) en de uitleg 46 (mediaan € 367):
   elf daarvan hadden alleen een richtprijs. */
const MARKT = ALLES.perKwh.filter((x) => heeftWinkelprijs(x.b));
const MARKT_MEDIAAN = mediaan(MARKT.map((x) => x.p));

/** Plek van een prijs per kWh op de markt (1 = goedkoopst). */
const plekPerKwh = (p) => MARKT.filter((x) => x.p < p).length + 1;

function noodZin(d) {
  const delen = [
    `${d.nood.ja} van de ${d.aantal} ${d.nood.ja === 1 ? "levert" : "leveren"} noodstroom bij een stroomstoring`,
    d.nood.deels && `${d.nood.deels} alleen met extra hardware`,
    d.nood.nee && `${d.nood.nee} niet`,
  ].filter(Boolean);
  return `${opsomming(delen)}.${d.nood.onbekend ? ` Van ${d.nood.onbekend} heb ik het niet kunnen vaststellen.` : ""}`;
}
const alleN = (n) => (n === 2 ? "beide" : `alle ${n}`);
const koppelZin = (d) => (d.koppelHoog
  ? `${d.koppelHoog} van de ${d.aantal} ${d.koppelHoog === 1 ? "heeft" : "hebben"} een Koppel-score van 5 of 6 van de 6 punten.`
  : `Geen van de ${d.aantal} haalt een Koppel-score van 5 of 6 van de 6 punten.`);
const installatieZin = (d) => (d.vast === 0 ? `${alleN(d.aantal).replace(/^./, (c) => c.toUpperCase())} sluit je zelf aan met een stekker.`
  : d.stekker === 0 ? `${alleN(d.aantal).replace(/^./, (c) => c.toUpperCase())} laat je plaatsen door een installateur.`
  : `${d.stekker} sluit je zelf aan met een stekker, ${d.vast} laat je plaatsen door een installateur.`);

function doorsnedeTabel(d) {
  const rijen = [...d.lijst].sort((x, y) => (perKwhInclBtw(x) || Infinity) - (perKwhInclBtw(y) || Infinity));
  return `<div class="tabel-blok los">
  <table class="data-tabel brede-tabel overzicht-tabel kolom-vast">
    <thead><tr>
      <th>Batterij</th>
      <th>Capaciteit</th>
      <th>Beste prijs</th>
      <th>Per kWh</th>
      <th>Koppel-score</th>
      <th>Noodstroom</th>
      <th>Aansluiting</th>
    </tr></thead>
    <tbody>${rijen.map((b) => {
      const beste = bestePrijs(b);
      const p = perKwhInclBtw(b);
      return `
      <tr>
        <td>${merkLogoHtml(b.merk)}<a href="/batterij/${esc(b.id)}.html"><b>${esc(volledigeNaam(b))}</b></a></td>
        <td class="niet-afbreken">${nl(b.capaciteit_kwh)} kWh${Prijs.capaciteitLabelHtml(b)}</td>
        <td class="niet-afbreken">${beste ? `<b>${eur(Prijs.vergelijkPrijs(beste))}</b><br><small>bij ${esc(Kaart.winkelNaam(beste))}</small>` : "op aanvraag"}</td>
        <td class="niet-afbreken">${p ? eur(p) : "n.b."}</td>
        <td class="niet-afbreken"><b>${koppelScore(b)}/6</b></td>
        <td>${NOOD_KORT[noodStatus(b)]}</td>
        <td>${esc(TYPE_KORT[b.type] || b.type)}, ${esc(faseTekst(b))}</td>
      </tr>`;
    }).join("")}</tbody>
  </table>
  </div>
  <p class="datum-stempel">Gesorteerd op prijs per kWh opslag, incl. btw. Staat er "bruto" bij de capaciteit, dan geeft de fabrikant alleen de pakketmaat op en ligt de bruikbare maat lager. Prijzen dagelijks gecontroleerd, laatst op ${datumNL(data.laatst_bijgewerkt || VANDAAG)}.</p>`;
}

/** Vergelijkingspagina's waarin een van deze batterijen voorkomt. */
function vergelijkLinks(lijst) {
  const ids = new Set(lijst.map((b) => b.id));
  const v = VERGELIJKINGEN.filter((x) => ids.has(x.a) || ids.has(x.b));
  if (!v.length) return "";
  return `<h2>Twee naast elkaar</h2>
  <ul>
    ${v.map((x) => `<li><a href="/vergelijk/${esc(x.slug)}.html">${esc(volledigeNaam(batterijById[x.a]))} of ${esc(volledigeNaam(batterijById[x.b]))}</a></li>`).join("\n    ")}
  </ul>`;
}

function doorsnedePagina({ pad, titel, paginaTitel, omschrijving, kop, body, lijst, kopExtra = "" }) {
  const itemList = lijst && JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": titel,
    "itemListElement": [...lijst].sort((x, y) => (perKwhInclBtw(x) || Infinity) - (perKwhInclBtw(y) || Infinity)).map((b, i) => ({
      "@type": "ListItem", "position": i + 1, "name": volledigeNaam(b), "url": `${SITE}/batterij/${b.id}.html`,
    })),
  }, null, 2);
  return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(paginaTitel)}</title>
  <meta name="description" content="${esc(omschrijving)}">
  <link rel="canonical" href="${SITE}/${pad}">
  <meta property="og:title" content="${esc(titel)}">
  <meta property="og:description" content="${esc(omschrijving)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${pad}">
  <meta property="og:locale" content="nl_NL">
  <meta property="og:image" content="${SITE}/assets/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Batterijmaatje.nl">
  <meta name="twitter:card" content="summary_large_image">${kopExtra}${itemList ? `
  <script type="application/ld+json">
${itemList}
  </script>` : ""}
  <script>document.documentElement.classList.add("js")</script>
  <link rel="stylesheet" href="/assets/style.css?v=${ASSET_VERSIE}">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">
</head>
<body>

${NAV_HTML}

<main class="container leespagina">
  <p class="datum-stempel"><a href="/">${Iconen.svg("pijl-links")} Alle thuisbatterijen vergelijken</a></p>
  <h1>${esc(kop)}</h1>
${body}

  <h2>Verder rekenen</h2>
  <ul>
    <li>Welke maat past bij jouw verbruik? Doe de <a href="/advies.html">keuzehulp</a>.</li>
    <li>Wat levert een van deze batterijen jou op? Reken het uit in de <a href="/rekenmodule.html">rekenmodule</a> of met je eigen meterdata in de <a href="/meterdata.html">meterdata-check</a>.</li>
  </ul>

  <div class="noot">Deze pagina wordt elke dag opnieuw opgebouwd uit dezelfde gegevens als de vergelijker. Er staat geen betaalde plaatsing op. De prijs en voorwaarden op de website van de winkel zijn altijd leidend.</div>
</main>

${VOET_HTML}

<script src="/assets/nav.js?v=${ASSET_VERSIE}" defer></script>
</body>
</html>
`;
}

/* Merkpagina: alleen voor een merk met minstens MIN_MERK modellen met een prijs. */
function merkPagina(merk, lijst) {
  const d = doorsnede(lijst);
  const g = d.goedkoopst;
  const types = Object.entries(lijst.reduce((t, b) => ({ ...t, [b.type]: (t[b.type] || 0) + 1 }), {}))
    .map(([t, n]) => `${n} ${({ "plug-in": n === 1 ? "stekkerbatterij" : "stekkerbatterijen", "hybride": n === 1 ? "hybride batterij" : "hybride batterijen", "ac-gekoppeld": n === 1 ? "AC-gekoppelde batterij" : "AC-gekoppelde batterijen" })[t] || t}`);
  const scores = lijst.map(koppelScore);
  const garanties = lijst.map((b) => b.garantie_jaar).filter(Boolean);
  const titel = `${merk} thuisbatterij: ${d.aantal} modellen vergeleken`;
  const body = `  <p class="intro">Van ${esc(merk)} staan er ${d.aantal} thuisbatterijen in mijn vergelijker, van ${nl(d.capMin)} tot ${nl(d.capMax)} kWh en van ${eur(d.prijsMin)} tot ${eur(d.prijsMax)} incl. btw. Het zijn ${opsomming(types)}.</p>

  <h2>Wat de cijfers zeggen</h2>
  <ul>
    <li>Per kWh opslag is de <a href="/batterij/${esc(g.b.id)}.html">${esc(volledigeNaam(g.b))}</a> de voordeligste van ${esc(merk)}, met ${eur(g.p)} per kWh. ${heeftWinkelprijs(g.b) ? `Dat is plek ${plekPerKwh(g.p)} van de ${MARKT.length} batterijen met een winkelprijs; de mediaan daarvan is ${eur(MARKT_MEDIAAN)}.` : `Dat is een richtprijs. De mediaan van de ${MARKT.length} batterijen met een winkelprijs is ${eur(MARKT_MEDIAAN)}.`}</li>
    <li>De Koppel-score loopt ${Math.min(...scores) === Math.max(...scores) ? `niet uiteen, ${alleN(d.aantal)} scoren ${scores[0]}/6` : `van ${Math.min(...scores)} tot ${Math.max(...scores)} van de 6 punten`}. Die score telt Homey, Home Assistant en sturen op een dynamisch contract.</li>
    <li>${noodZin(d)}</li>
    ${garanties.length ? `<li>Garantie ${Math.min(...garanties) === Math.max(...garanties) ? `${garanties[0]} jaar` : `${Math.min(...garanties)} tot ${Math.max(...garanties)} jaar`}${garanties.length < d.aantal ? `, bij ${d.aantal - garanties.length} niet opgegeven` : ""}.</li>` : ""}
  </ul>

  <h2>Alle ${esc(merk)}-modellen</h2>
  ${doorsnedeTabel(d)}

  ${vergelijkLinks(lijst)}`;
  return doorsnedePagina({
    pad: `merk/${slugVan(merk)}.html`, titel, kop: `${merk} thuisbatterijen vergelijken`,
    paginaTitel: titelMetMerk(`${merk} thuisbatterij vergelijken (${JAAR})`),
    omschrijving: kortOmschrijving(`Alle ${d.aantal} ${merk}-thuisbatterijen naast elkaar: van ${nl(d.capMin)} tot ${nl(d.capMax)} kWh, prijs per kWh, Koppel-score en noodstroom. Prijzen dagelijks gecontroleerd.`),
    body, lijst,
  });
}

/* Capaciteitsklassen: dezelfde indeling als "Wat kost een thuisbatterij?". */
const CAPACITEIT_PAGINAS = KLASSEN.map((k) => ({
  ...k,
  pad: `capaciteit/${slugVan(k.naam)}.html`,
  // "tot 3 kWh", "van 3 tot 6 kWh", "van 10 kWh of meer": leest in een zin.
  inZin: k.van === 0 ? `tot ${k.tot} kWh` : k.tot === Infinity ? `van ${k.van} kWh of meer` : `van ${k.van} tot ${k.tot} kWh`,
}));
/* Aansluiting: welke batterij past op een 1-fase of een 3-fase meteraansluiting. */
const AANSLUITING_PAGINAS = [
  { fase: "1-fase", pad: "aansluiting/1-fase.html", naam: "1-fase" },
  { fase: "3-fase", pad: "aansluiting/3-fase.html", naam: "3-fase" },
];

/* De prijszin op de maat- en aansluitpagina's: groep en markt tellen allebei
   alleen winkelprijzen. Is een richtprijs lager, dan staat dat erbij, want die
   batterij staat wel bovenaan in de tabel eronder. */
function winkelprijsZin(d) {
  if (!d.winkel.length) return "";
  const g = d.winkel[0], laagst = d.goedkoopst;
  const verschil = Math.round((d.mediaanPerKwh / MARKT_MEDIAAN - 1) * 100);
  const naam = (x) => `<a href="/batterij/${esc(x.b.id)}.html">${esc(volledigeNaam(x.b))}</a>`;
  return `<li>Van ${d.winkel.length} van deze batterijen heb ik een winkelprijs. De mediaan daarvan is ${eur(d.mediaanPerKwh)} per kWh opslag, ${verschil === 0 ? "gelijk aan" : `${Math.abs(verschil)} procent ${verschil < 0 ? "lager" : "hoger"} dan`} de mediaan van alle ${MARKT.length} batterijen met een winkelprijs (${eur(MARKT_MEDIAAN)}). De voordeligste is de ${naam(g)} met ${eur(g.p)} per kWh.${laagst.b !== g.b ? ` De ${naam(laagst)} komt lager uit met ${eur(laagst.p)}, maar dat is een richtprijs.` : ""}</li>`;
}

function capaciteitPagina(k, lijst) {
  const d = doorsnede(lijst);
  const andere = CAPACITEIT_PAGINAS.filter((x) => x.pad !== k.pad && GEMAAKT.has(x.pad));
  const body = `  <p class="intro">${d.aantal} thuisbatterijen in mijn vergelijker hebben een capaciteit ${esc(k.inZin)}. Ze kosten ${eur(d.prijsMin)} tot ${eur(d.prijsMax)} incl. btw.</p>

  <h2>Wat de cijfers zeggen</h2>
  <ul>
    ${winkelprijsZin(d)}
    <li>${installatieZin(d)}</li>
    <li>${koppelZin(d)}</li>
    <li>${noodZin(d)}</li>
    ${d.bruto ? `<li>Bij ${d.bruto} van de ${d.aantal} geeft de fabrikant geen bruikbare maat op. Die kunnen in werkelijkheid in een kleinere klasse vallen.</li>` : ""}
  </ul>

  <h2>Alle batterijen ${esc(k.inZin)}</h2>
  ${doorsnedeTabel(d)}

  ${andere.length ? `<p>Andere maten vind je bij ${opsomming(andere.map((x) => `<a href="/${x.pad}">${esc(x.naam)}</a>`))}. Wat een batterij per maat gemiddeld kost, staat op <a href="/${KOSTEN_BESTAND}">wat kost een thuisbatterij?</a>.</p>` : ""}

  ${vergelijkLinks(lijst)}`;
  return doorsnedePagina({
    pad: k.pad, titel: `Thuisbatterij ${k.inZin}: ${d.aantal} modellen vergeleken`, kop: `Thuisbatterij ${k.inZin} vergelijken`,
    paginaTitel: titelMetMerk(`Thuisbatterij ${k.naam} vergelijken (${JAAR})`),
    omschrijving: kortOmschrijving(`${d.aantal} thuisbatterijen ${k.inZin} naast elkaar, van ${eur(d.prijsMin)} tot ${eur(d.prijsMax)}. Prijs per kWh, Koppel-score, noodstroom en aansluiting, dagelijks bijgewerkt.`),
    body, lijst,
  });
}

function aansluitingPagina(a, lijst) {
  const d = doorsnede(lijst);
  const alleenDeze = lijst.filter((b) => b.fase === a.fase).length;
  const beide = lijst.filter((b) => b.fase === "beide").length;
  const ander = AANSLUITING_PAGINAS.find((x) => x.pad !== a.pad && GEMAAKT.has(x.pad));
  const body = `  <p class="intro">Op een ${a.naam} aansluiting passen ${d.aantal} thuisbatterijen uit mijn vergelijker. Daarvan ${alleenDeze === 1 ? "is er 1" : `zijn er ${alleenDeze}`} alleen voor ${a.naam} en ${beide} voor 1- en 3-fase. Ze kosten ${eur(d.prijsMin)} tot ${eur(d.prijsMax)} incl. btw, van ${nl(d.capMin)} tot ${nl(d.capMax)} kWh.</p>

  <h2>Wat de cijfers zeggen</h2>
  <ul>
    ${winkelprijsZin(d)}
    <li>${installatieZin(d)}</li>
    <li>${koppelZin(d)}</li>
    <li>${noodZin(d)}</li>
  </ul>

  <h2>Alle batterijen voor ${a.naam}</h2>
  ${doorsnedeTabel(d)}

  ${ander ? `<p>Heb je een andere aansluiting? Bekijk dan de batterijen voor <a href="/${ander.pad}">${esc(ander.naam)}</a>.</p>` : ""}`;
  return doorsnedePagina({
    pad: a.pad, titel: `Thuisbatterij voor ${a.naam}: ${d.aantal} modellen vergeleken`, kop: `Thuisbatterij voor een ${a.naam} aansluiting`,
    paginaTitel: titelMetMerk(`Thuisbatterij ${a.naam} vergelijken (${JAAR})`),
    omschrijving: kortOmschrijving(`${d.aantal} thuisbatterijen die op een ${a.naam} aansluiting passen, van ${nl(d.capMin)} tot ${nl(d.capMax)} kWh. Prijs per kWh, Koppel-score en noodstroom, dagelijks bijgewerkt.`),
    body, lijst,
  });
}

/* Welke doorsneden er nu een pagina krijgen. */
const DOORSNEDEN = [];
{
  const perMerk = new Map();
  for (const b of data.batterijen) perMerk.set(b.merk, [...(perMerk.get(b.merk) || []), b]);
  for (const [merk, lijst] of perMerk) {
    DOORSNEDEN.push({ pad: `merk/${slugVan(merk)}.html`, genoeg: lijst.filter((b) => perKwhInclBtw(b)).length >= MIN_MERK, maak: () => merkPagina(merk, lijst), naam: `${merk} thuisbatterijen` });
  }
  for (const k of CAPACITEIT_PAGINAS) {
    const lijst = data.batterijen.filter((b) => b.capaciteit_kwh >= k.van && b.capaciteit_kwh < k.tot);
    DOORSNEDEN.push({ pad: k.pad, genoeg: lijst.filter((b) => perKwhInclBtw(b)).length >= MIN_DOORSNEDE, maak: () => capaciteitPagina(k, lijst), naam: `Thuisbatterij ${k.inZin}` });
  }
  for (const a of AANSLUITING_PAGINAS) {
    const lijst = data.batterijen.filter((b) => b.fase === a.fase || b.fase === "beide");
    DOORSNEDEN.push({ pad: a.pad, genoeg: lijst.filter((b) => perKwhInclBtw(b)).length >= MIN_DOORSNEDE, maak: () => aansluitingPagina(a, lijst), naam: `Thuisbatterij voor ${a.naam}` });
  }
}
const GEMAAKT = new Set(DOORSNEDEN.filter((x) => x.genoeg && (!VOORBEELDEN || VOORBEELDEN.has(x.pad))).map((x) => x.pad));

for (const b of data.batterijen) {
  writeFileSync(resolve(ROOT, "batterij", `${b.id}.html`), pagina(b), "utf8");
}
console.log(`${data.batterijen.length} batterijpagina's gegenereerd in /batterij/`);

/* De pagina's van wat er nu niet op staat. Het adres blijft bestaan, want er
   kan elders naar gelinkt zijn, maar het is een korte pagina met noindex. */
const HTML_404 = readFileSync(resolve(ROOT, "404.html"), "utf8");
/* Wie via Google op zo'n pagina komt, zocht dit type batterij. Drie modellen
   die wel op de site staan, van hetzelfde type en zo dicht mogelijk bij de
   capaciteit, zijn dan een beter vervolg dan alleen de knop naar de lijst. */
function alternatieven(b) {
  const prijs = (x) => { const a = bestePrijs(x); return a ? Prijs.vergelijkPrijs(a) : null; };
  const afstand = (x) => Math.abs((x.capaciteit_kwh || 0) - (b.capaciteit_kwh || 0));
  return ZICHTBAAR
    .filter((x) => x.type === b.type && x.capaciteit_kwh && prijs(x))
    .sort((x, y) => afstand(x) - afstand(y) || prijs(x) - prijs(y))
    .slice(0, 3)
    .map((x) => {
      const naam = volledigeNaam(x);
      const kwh = /kWh/.test(naam) ? "" : ` (${String(x.capaciteit_kwh).replace(".", ",")} kWh)`;
      return `de <a href="/batterij/${esc(x.id)}.html">${esc(naam)}</a>${kwh} voor ${eur(prijs(x))}`;
    });
}
for (const { product: b } of VERBORGEN) {
  const naam = volledigeNaam(b);
  const anders = alternatieven(b);
  writeFileSync(resolve(ROOT, "batterij", `${b.id}.html`), verborgenPagina(HTML_404, {
    titel: `${naam} | Batterijmaatje.nl`,
    kop: `De ${naam} staat er nu niet op`,
    alineas: [
      `In mijn vergelijker staan alleen thuisbatterijen waarvan een winkel de prijs in de afgelopen 14 weken heeft bevestigd. Voor de ${esc(naam)} heb ik zo'n prijs nu niet, en zonder actuele prijs kun je hem niet eerlijk naast de andere ${ZICHTBAAR.length} leggen.`,
      "Duikt er weer een winkel met een bevestigde prijs op, dan staat hij er de dag daarna vanzelf weer bij.",
      ...(anders.length ? [`Van hetzelfde type en het dichtst bij ${String(b.capaciteit_kwh).replace(".", ",")} kWh staan wel in de vergelijker ${anders.length > 1 ? `${anders.slice(0, -1).join(", ")} en ${anders.at(-1)}` : anders[0]}.`] : []),
    ],
    terug: { href: "/", tekst: "Naar de vergelijker" },
  }), "utf8");
}
if (VERBORGEN.length) console.log(`${VERBORGEN.length} batterijpagina's zonder actuele prijs als korte pagina geschreven`);

// De browser leest dezelfde lijst als deze generator.
mkdirSync(resolve(ROOT, "data/site"), { recursive: true });
writeFileSync(resolve(ROOT, "data/site/batterijen.json"), JSON.stringify(data, null, 2) + "\n", "utf8");

for (const cfg of OVERZICHTEN) {
  writeFileSync(resolve(ROOT, cfg.bestand), overzichtsPagina(cfg), "utf8");
}
console.log(`${OVERZICHTEN.length} overzichtspagina's gegenereerd (Home Assistant, Homey)`);

writeFileSync(resolve(ROOT, STEKKER_BESTAND), stekkerPagina(), "utf8");
console.log(`${STEKKER_BESTAND} gegenereerd (${data.batterijen.filter((b) => b.type === "plug-in").length} stekkerbatterijen)`);

writeFileSync(resolve(ROOT, VAST_BESTAND), vastePagina(), "utf8");
console.log(`${VAST_BESTAND} gegenereerd (${data.batterijen.filter((b) => b.installatie === "installateur").length} vaste batterijen)`);

writeFileSync(resolve(ROOT, KOSTEN_BESTAND), kostenPagina(), "utf8");
writeFileSync(resolve(ROOT, WACHTEN_BESTAND), wachtenPagina(), "utf8");
console.log(`${KOSTEN_BESTAND} en ${WACHTEN_BESTAND} gegenereerd`);
writeFileSync(resolve(ROOT, ZONDER_PV_BESTAND), zonderPvPagina(), "utf8");
console.log(`${ZONDER_PV_BESTAND} gegenereerd`);
writeFileSync(resolve(ROOT, DYNAMISCH_BESTAND), dynamischPagina(), "utf8");
console.log(`${DYNAMISCH_BESTAND} gegenereerd`);
writeFileSync(resolve(ROOT, CONTRACTEN_BESTAND), contractenPagina(), "utf8");
console.log(`${CONTRACTEN_BESTAND} gegenereerd`);

/* ------------------------------------------------------------------
   Prijsdalingen: de afgelopen 7 dagen, de weken ervoor, en een RSS-feed
   met één bericht per afgesloten week. De rekensom staat in
   scripts/prijsdalingen.mjs; hier alleen de tekst.
   ------------------------------------------------------------------ */
const DALINGEN_BESTAND = "prijsdalingen.html";
const DALINGEN_FEED = "prijsdalingen.xml";
{
  const verloop = JSON.parse(readFileSync(resolve(ROOT, "data/prijsverloop.json"), "utf8"));
  const tot = verloop.bijgewerkt;
  const ids = data.batterijen.map((b) => b.id);
  const procentNL = (n) => `${n.toLocaleString("nl-NL", { maximumFractionDigits: 1 })}%`;
  const deze = prijsdalingen(verloop, { van: dagenTerug(tot, 7), tot, ids });
  const weken = afgeslotenWeken(tot, 8)
    .map((w) => ({ ...w, ...prijsdalingen(verloop, { van: w.van, tot: w.tot, ids }) }))
    .filter((w) => w.gemeten > 0);
  const weekNaam = (w) => `week ${Number(w.week.slice(6))}`;
  const periode = (w) => `${datumNL(w.maandag).replace(/ \d{4}$/, "")} tot en met ${datumNL(w.tot)}`;
  const werden = (n) => (n === 1 ? "werd er 1" : `werden er ${n}`);
  const regel = (d, absoluut) => {
    const b = batterijById[d.id];
    return `<a href="${absoluut ? SITE : ""}/batterij/${esc(b.id)}.html">${esc(volledigeNaam(b))}</a> van ${eur(d.toen)} naar ${eur(d.nu)} (${procentNL(d.procent)} lager) bij ${esc(d.winkel)}`;
  };
  const lijstHtml = (w, absoluut) => (w.dalingen.length
    ? `<ul>\n${w.dalingen.map((d) => `    <li>${regel(d, absoluut)}</li>`).join("\n")}\n  </ul>`
    : `<p>Geen enkele prijs zakte met ${DALING_DREMPEL}% of meer.</p>`);
  const tabel = deze.dalingen.length ? `<div class="tabel-blok">
  <table class="data-tabel">
    <thead><tr><th>Batterij</th><th class="getal">Was</th><th class="getal">Nu</th><th class="getal">Daling</th><th>Bij</th></tr></thead>
    <tbody>
${deze.dalingen.map((d) => {
    const b = batterijById[d.id];
    return `      <tr><td><a href="/batterij/${esc(b.id)}.html">${esc(volledigeNaam(b))}</a></td><td class="getal">${eur(d.toen)}</td><td class="getal"><b>${eur(d.nu)}</b></td><td class="getal">${procentNL(d.procent)}</td><td>${esc(d.winkel)}</td></tr>`;
  }).join("\n")}
    </tbody>
  </table>
  </div>` : `<p>In deze 7 dagen zakte geen enkele prijs met ${DALING_DREMPEL}% of meer.</p>`;
  const body = `  <p class="datum-stempel">Dagelijks automatisch bijgewerkt · prijzen tot en met ${datumNL(tot)}</p>
  <p class="intro">Welke thuisbatterijen werden goedkoper tussen ${datumNL(dagenTerug(tot, 7)).replace(tot.slice(0, 4) === dagenTerug(tot, 7).slice(0, 4) ? / \d{4}$/ : /$^/, "")} en ${datumNL(tot)}? Van de ${deze.gemeten} modellen die ik in die dagen bij dezelfde winkels kon volgen, ${werden(deze.goedkoper)} goedkoper en ${deze.duurder} duurder.${deze.goedkoper > deze.dalingen.length ? ` Hieronder ${deze.dalingen.length === 1 ? "staat de daling" : "staan de dalingen"} van ${DALING_DREMPEL}% of meer.` : ""}</p>

  ${tabel}
  <p class="datum-stempel">Een daling telt vanaf ${DALING_DREMPEL}%. Ik vergelijk alleen winkels die aan het begin en aan het eind van de periode een prijs hadden, zodat een nieuwe winkel of een correctie in mijn gegevens niet als daling meetelt. De prijs bij de winkel zelf is altijd leidend.</p>

  <h2>Eerdere weken</h2>
${weken.map((w) => `  <h3 id="week-${w.week}">${weekNaam(w)[0].toUpperCase() + weekNaam(w).slice(1)}, ${periode(w)}</h3>
  ${lijstHtml(w, false)}`).join("\n")}

  <h2>Op de hoogte blijven</h2>
  <p>Volg dit overzicht met de <a href="/${DALINGEN_FEED}">RSS-feed</a>. Daarin staat elke maandag één bericht over de week ervoor. Wacht je op één bepaald model, zet dan een prijsalarm op de pagina van die batterij. Je krijgt dan een mail zodra hij op of onder jouw bedrag komt.</p>`;
  writeFileSync(resolve(ROOT, DALINGEN_BESTAND), doorsnedePagina({
    pad: DALINGEN_BESTAND,
    titel: "Prijsdalingen thuisbatterijen deze week",
    paginaTitel: "Prijsdalingen thuisbatterijen deze week | Batterijmaatje",
    omschrijving: kortOmschrijving("Welke thuisbatterijen werden de afgelopen 7 dagen goedkoper? Dagelijks bijgewerkt uit de prijzen bij de winkels, met een RSS-feed per week."),
    kop: "Prijsdalingen deze week",
    body,
    lijst: null,
    kopExtra: `\n  <link rel="alternate" type="application/rss+xml" title="Prijsdalingen thuisbatterijen" href="${SITE}/${DALINGEN_FEED}">`,
  }), "utf8");
  writeFileSync(resolve(ROOT, DALINGEN_FEED), rss({
    titel: "Prijsdalingen thuisbatterijen | Batterijmaatje",
    link: `${SITE}/${DALINGEN_BESTAND}`,
    omschrijving: `Elke maandag de thuisbatterijen die de week ervoor ${DALING_DREMPEL}% of meer goedkoper werden, uit de dagelijkse prijscontrole van Batterijmaatje.`,
    zelf: `${SITE}/${DALINGEN_FEED}`,
    berichten: weken.map((w) => ({
      guid: `batterijmaatje-prijsdalingen-${w.week}`,
      titel: `${w.dalingen.length === 0 ? "Geen prijsdalingen" : w.dalingen.length === 1 ? "1 thuisbatterij goedkoper" : `${w.dalingen.length} thuisbatterijen goedkoper`} in ${weekNaam(w)} (${periode(w)})`,
      link: `${SITE}/${DALINGEN_BESTAND}#week-${w.week}`,
      datum: dagenTerug(w.tot, -1),
      html: `${lijstHtml(w, true)}\n<p>Van de ${w.gemeten} gevolgde modellen ${werden(w.goedkoper)} goedkoper en ${w.duurder} duurder.</p>`,
    })),
  }), "utf8");
  console.log(`${DALINGEN_BESTAND} en ${DALINGEN_FEED} gegenereerd (${deze.dalingen.length} dalingen deze week, ${weken.length} weken in de feed)`);
}

mkdirSync(resolve(ROOT, "vergelijk"), { recursive: true });
for (const v of VERGELIJKINGEN) {
  writeFileSync(resolve(ROOT, "vergelijk", `${v.slug}.html`), vergelijkingsPagina(v), "utf8");
}
console.log(`${VERGELIJKINGEN.length} vergelijkingspagina's gegenereerd in /vergelijk/`);
for (const v of VERGELIJKINGEN_WEG) {
  writeFileSync(resolve(ROOT, "vergelijk", `${v.slug}.html`), verborgenPagina(HTML_404, {
    titel: `${[v.a, v.b].map((id) => (verborgenById[id] ? volledigeNaam(verborgenById[id]) : id)).join(" vs ")} | Batterijmaatje.nl`,
    kop: "Deze vergelijking staat er nu niet op",
    alineas: ["Een van de twee batterijen heeft op dit moment geen prijs die in de afgelopen 14 weken bij een winkel is bevestigd, en dan valt er niets eerlijks te vergelijken."],
    terug: { href: "/", tekst: "Naar de vergelijker" },
  }), "utf8");
}

/* De doorsneden: merk, capaciteit en aansluiting. Een pagina die er ooit
   was en nu te weinig gegevens heeft, wordt een korte pagina met noindex. */
{
  const OOIT_BESTAND = resolve(ROOT, "data/doorsneden.json");
  const ooit = existsSync(OOIT_BESTAND)
    ? JSON.parse(readFileSync(OOIT_BESTAND, "utf8"))
    : { toelichting: "Merk-, capaciteits- en aansluitingspagina's die er ooit waren. Alleen aanvullen: elk adres blijft bestaan.", paginas: [] };
  let gemaakt = 0, kort = 0;
  for (const x of DOORSNEDEN) {
    const pad = resolve(ROOT, x.pad);
    if (GEMAAKT.has(x.pad)) {
      mkdirSync(dirname(pad), { recursive: true });
      writeFileSync(pad, x.maak(), "utf8");
      if (!ooit.paginas.includes(x.pad)) ooit.paginas.push(x.pad);
      gemaakt++;
    } else if (ooit.paginas.includes(x.pad)) {
      writeFileSync(pad, verborgenPagina(HTML_404, {
        titel: `${x.naam} | Batterijmaatje.nl`,
        kop: `${x.naam}: nu te weinig om te vergelijken`,
        alineas: ["Op deze pagina stonden batterijen die nu geen prijs hebben die in de afgelopen 14 weken bij een winkel is bevestigd. Zonder actuele prijzen valt er niets eerlijks te vergelijken, en dan laat ik de pagina liever leeg."],
        terug: { href: "/", tekst: "Naar de vergelijker" },
      }), "utf8");
      kort++;
    }
  }
  ooit.paginas.sort();
  writeFileSync(OOIT_BESTAND, JSON.stringify(ooit, null, 2) + "\n", "utf8");
  console.log(`${gemaakt} merk-, capaciteits- en aansluitingspagina's gegenereerd${kort ? `, ${kort} als korte pagina` : ""}`);
}

/* ------------------------------------------------------------------
   Sitemap herbouwen (vaste pagina's + batterijpagina's)
   ------------------------------------------------------------------ */

/* ------------------------------------------------------------------
   De vergelijker voorrenderen in index.html

   De kaarten werden pas in de browser getekend, waardoor de HTML van de
   homepage alleen "Batterijen laden..." bevatte: geen prijzen, geen
   modelnamen en geen enkele link naar de 41 batterijpagina's. Zoekmachines
   voeren JavaScript wel uit, maar later en minder betrouwbaar, en interne
   links bepalen mede hoe goed die pagina's gevonden worden.

   Daarom zet de generator de kaarten hier kant-en-klaar tussen de markeringen
   in index.html. De opmaak komt uit assets/kaart.js, dezelfde module die de
   browser gebruikt, dus er kan geen verschil ontstaan. Zodra de bezoeker gaat
   filteren of sorteren neemt app.js het over.
   ------------------------------------------------------------------ */

const BEGIN = "<!-- kaarten:begin -->";
const EIND = "<!-- kaarten:eind -->";

const gesorteerdeBatterijen = Kaart.standaardVolgorde(data.batterijen);

// De vergelijker opent in lijstweergave, dus dat is ook wat hier in de HTML
// komt te staan. Zet je hier kaarten neer terwijl de browser meteen daarna
// regels tekent, dan ziet de bezoeker het beeld een keer omklappen en krijgt
// een zoekmachine iets anders te zien dan een mens.
const kaarten = Kaart.lijstHtml(gesorteerdeBatterijen, { merkLogos: data.merk_logos });

// ItemList vertelt de zoekmachine dat dit een gerangschikte lijst producten is
// en welke pagina bij elk item hoort.
const itemLijst = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Thuisbatterijen vergeleken",
  description: "Alle vergeleken thuisbatterijen, gerangschikt op prijs per kWh opslag.",
  numberOfItems: gesorteerdeBatterijen.length,
  itemListElement: gesorteerdeBatterijen.map((b, i) => ({
    "@type": "ListItem",
    position: i + 1,
    url: `${SITE}/batterij/${b.id}.html`,
    name: volledigeNaam(b),
  })),
};

let index = readFileSync(resolve(ROOT, "index.html"), "utf8");
const beginPositie = index.indexOf(BEGIN);
const eindPositie = index.indexOf(EIND);
if (beginPositie === -1 || eindPositie === -1) {
  throw new Error(`index.html mist de markeringen ${BEGIN} en ${EIND}; de kaarten kunnen er niet in gezet worden.`);
}

index =
  index.slice(0, beginPositie + BEGIN.length) +
  "\n" + kaarten + "\n    " +
  index.slice(eindPositie);

// De lijst-markup vervangen of toevoegen, zodat er nooit twee in de pagina staan
const LD_BEGIN = '<script type="application/ld+json" data-lijst>';
const LD_EIND = "</script>";
const ldBlok = `${LD_BEGIN}\n${JSON.stringify(itemLijst, null, 2)}\n  ${LD_EIND}`;
if (index.includes(LD_BEGIN)) {
  const a = index.indexOf(LD_BEGIN);
  const b = index.indexOf(LD_EIND, a) + LD_EIND.length;
  index = index.slice(0, a) + ldBlok + index.slice(b);
} else {
  index = index.replace("</head>", `  ${ldBlok}\n</head>`);
}

/* De teller in de hero stond op 36 terwijl er 41 in de lijst staan. Hij wordt
   in de browser door app.js gevuld, dus op het scherm klopte hij altijd - maar
   een zoekmachine leest de HTML zoals die van de server komt, en die zag het
   oude getal. Zo kwam "vergelijkt 28 batterijen" ook op over-ons.html terecht:
   een aantal dat met de hand is opgeschreven verloopt zonder dat iemand het
   merkt. Nu telt de generator hem mee, net als de kaarten eronder. */
index = index.replace(
  /(<b id="tellerBatterijen">)\d+(<\/b>)/,
  `$1${gesorteerdeBatterijen.length}$2`,
);

/* De tellerregel stond in de HTML op "Laden…", boven een lijst die er al
   helemaal stond. Wie javascript traag of niet krijgt, las dus "Laden…" bij
   een compleet gevulde vergelijker. Hier komt het echte aantal in te staan,
   met dezelfde zin die app.js er later van maakt, zodat er niets verspringt. */
{
  const sorteerKeuze = index.match(/<option value="[^"]*" selected>([^<]*)</);
  if (sorteerKeuze) {
    const noot = sorteerKeuze[1].charAt(0).toLowerCase() + sorteerKeuze[1].slice(1);
    index = index.replace(
      /(<span class="resultaten-telling" id="resultatenTelling">)[^<]*(<\/span>)/,
      `$1${gesorteerdeBatterijen.length} van ${gesorteerdeBatterijen.length} thuisbatterijen, gesorteerd op ${noot}$2`,
    );
  }
}

/* De datum achter "gecontroleerd" stond in de HTML als "…" en werd pas in de
   browser door app.js gevuld. Dat is één teken dat verandert in "2 oktober
   2026", en die badge staat in een rij die afbreekt: de rij herverdeelt, wordt
   hoger of lager, en alles eronder schuift mee. Gemeten op de voorpagina een
   verschuiving van 0,23 bij warmtepompmaatje en 0,68 bij zonnestroommaatje,
   waar Google 0,1 als grens voor "goed" aanhoudt.

   Dezelfde reden als bij de teller en de resultatenregel hierboven: wat de
   generator al weet, hoort in de HTML te staan. app.js schrijft er daarna
   precies hetzelfde in - de opmaak is aan beide kanten nagerekend
   (toLocaleDateString met day/month/year tegen Intl met dateStyle "long",
   allebei "2 oktober 2026") - dus er verspringt niets meer. En wie javascript
   traag of niet krijgt, ziet nu een datum in plaats van drie puntjes. */
index = index.replace(
  /(<b id="updateDatum">)[^<]*(<\/b>)/,
  `$1${datumNL(data.laatst_bijgewerkt || VANDAAG)}$2`,
);

// Het jaartal in de titel rolt mee met de kalender, net als op de gemaakte pagina's.
index = index.replace(/(<title>Thuisbatterij vergelijken \()\d{4}(\))/, `$1${JAAR}$2`);

// Wat er niet in de lijst staat, en waarom (zie zichtbaar.mjs).
index = zetZonderPrijs(index, zonderPrijsHtml(VERBORGEN, { meervoud: "modellen", pad: "batterij", naamVan: volledigeNaam }));
writeFileSync(resolve(ROOT, "index.html"), index, "utf8");
console.log(`index.html: ${gesorteerdeBatterijen.length} kaarten voorgerenderd, teller en ItemList bijgewerkt`);

/* ------------------------------------------------------------------
   uitleg.html: de getallen in de lopende tekst, de markt in cijfers, de
   inhoudsopgave en de markup voor zoekmachines. De tekst zelf blijft
   handwerk; zie kern/scripts/uitleg.mjs voor waarom.
   ------------------------------------------------------------------ */
let CIJFERS = null;
{
  const lijst = data.batterijen;
  const nlGetal = (n, d = 1) => Number(n).toLocaleString("nl-NL", { maximumFractionDigits: d });
  const rond = (n, op) => Math.round(n / op) * op;
  const prijsVan = (b) => { const a = bestePrijs(b); return a ? Prijs.vergelijkPrijs(a) : null; };
  const metPrijs = lijst.filter((b) => prijsVan(b));
  const prijzen = metPrijs.map(prijsVan);
  const caps = lijst.map((b) => b.capaciteit_kwh).filter((n) => typeof n === "number");
  const stekker = lijst.filter((b) => b.installatie === "zelf");
  const stekkerPrijzen = stekker.map(prijsVan).filter(Boolean);
  const vastSys = lijst.filter((b) => b.installatie !== "zelf");
  const vastVan = vastSys.map((b) => b.totaalprijs_van_eur).filter(Boolean);
  const vastTot = vastSys.map((b) => b.totaalprijs_tot_eur || b.totaalprijs_van_eur).filter(Boolean);
  const dyn = { ja: 0, deels: 0, nee: 0, onbekend: 0 };
  for (const b of lijst) dyn[Kaart.vierwaardig(b.dynamisch_contract).status] += 1;
  const onb = { ja: 0, nee: 0, open: 0 };
  for (const b of lijst) {
    const st = b.onbalans && b.onbalans.status;
    if (st === "ja") onb.ja += 1; else if (st === "nee") onb.nee += 1; else onb.open += 1;
  }
  const garanties = lijst.map((b) => b.garantie_jaar).filter((n) => typeof n === "number");
  const perKwh = MARKT;
  const goedkoopstePerKwh = perKwh.slice().sort((x, y) => x.p - y.p)[0];
  const verloop = JSON.parse(readFileSync(resolve(ROOT, "data/prijsverloop.json"), "utf8"));
  const beweging = Uitleg.prijsbeweging(verloop, { dagen: 30 });
  const leesUitleg = (bestand) => {
    const html = readFileSync(resolve(ROOT, bestand), "utf8");
    const wissels = WISSELS_PER_PAGINA[bestand];
    return wissels ? salderingVolgensDatum(html, VANDAAG, wissels, bestand) : html;
  };
  const woorden = Uitleg.begrippen(leesUitleg("woordenlijst.html")).length;

  // De rekenhulp krijgt per model alleen wat hij nodig heeft.
  const rekenData = lijst.filter((b) => prijsVan(b) && b.capaciteit_kwh).map((b) => ({
    n: volledigeNaam(b), u: `batterij/${b.id}.html`, k: b.capaciteit_kwh, b: Prijs.capaciteitBevestigd(b) ? 1 : 0, p: prijsVan(b),
  }));
  // Dezelfde zin die assets/uitleg.js schrijft, voor het standaardverbruik,
  // zodat de pagina zonder javascript hetzelfde zegt en niets verspringt.
  const Dagmaat = vereis("../assets/dagmaat.js");
  const aanbodZin = (jaar) => {
    const groot = rekenData.filter((x) => Dagmaat.bereken({ capaciteit: x.k, bevestigd: !!x.b }, jaar).deel >= 1);
    if (!groot.length) return `Geen van de ${rekenData.length} batterijen met een winkel- of richtprijs is zo groot; met twee kom je er wel.`;
    const g = groot.slice().sort((x, y) => x.p - y.p)[0];
    return `${groot.length} van de ${rekenData.length} batterijen met een winkel- of richtprijs zijn groot genoeg. De goedkoopste daarvan is de <a href="${esc(g.u)}">${esc(g.n)}</a> voor ${eur(g.p)}.`;
  };
  const cijfers = {
    "aantal": lijst.length,
    "winkels": aantalWinkels(lijst),
    "woorden": woorden,
    "prijs-min": nlGetal(rond(Math.min(...prijzen), 1), 0),
    "prijs-max": nlGetal(rond(Math.max(...prijzen), 1), 0),
    "cap-min": nlGetal(Math.min(...caps)),
    "cap-max": nlGetal(Math.max(...caps)),
    "cap-mediaan": nlGetal(Uitleg.mediaan(caps)),
    "stekker": stekker.length,
    "stekker-min": eur(Math.min(...stekkerPrijzen)),
    "stekker-max": eur(Math.max(...stekkerPrijzen)),
    "stekker-08": stekker.filter((b) => (b.vermogen_kw || 0) >= 0.8).length,
    "vast-min": eur(rond(Math.min(...vastVan), 100)),
    "vast-max": eur(rond(Math.max(...vastTot), 100)),
    "dyn-ja": dyn.ja,
    "dyn-deels": dyn.deels,
    "onb-uitgezocht": onb.ja + onb.nee,
    "onb-ja": onb.ja,
    "onb-nee": onb.nee,
    "onb-open": onb.open,
    "garantie-min": Math.min(...garanties),
    "garantie-max": Math.max(...garanties),
    "garantie-10": garanties.filter((n) => n >= 10).length,
    "garantie-bekend": garanties.length,
    "vermogen-25": lijst.filter((b) => (b.vermogen_kw || 0) >= 2.5).length,
    "nood-ja": noodstroomTelling.ja,
    "nood-deels": noodstroomTelling.deels,
    "nood-nee": noodstroomTelling.nee,
    "nood-onbekend": noodstroomTelling.onbekend,
    "rh-aanbod": aanbodZin(Dagmaat.VERBRUIK_STANDAARD),
  };

  const marktCijfers = [
    { id: "cijfer-aantal", label: "Thuisbatterijen in de vergelijker", getal: String(lijst.length),
      toelichting: `${metPrijs.filter((b) => !bestePrijs(b).is_richtprijs).length} met een actuele winkelprijs, ${stekker.length} met stekker` },
    { id: "cijfer-per-kwh", label: "Mediaanprijs per kWh opslag", getal: eur(Uitleg.mediaan(perKwh.map((x) => x.p))),
      toelichting: `over ${perKwh.length} modellen met een winkelprijs, incl. btw` },
    goedkoopstePerKwh && { id: "cijfer-goedkoopst-per-kwh", label: "Goedkoopste per kWh", getal: eur(goedkoopstePerKwh.p),
      toelichting: `<a href="batterij/${esc(goedkoopstePerKwh.b.id)}.html">${esc(volledigeNaam(goedkoopstePerKwh.b))}</a>` },
    { id: "cijfer-prijsrange", label: "Van goedkoopst tot duurst", getal: `${eur(Math.min(...prijzen))} tot ${eur(Math.max(...prijzen))}`,
      toelichting: "laagste prijs per model, incl. btw" },
    beweging && beweging.gemeten && { id: "cijfer-prijsbeweging", label: `Prijzen in ${beweging.dagen} dagen`,
      getal: `${beweging.goedkoper} goedkoper, ${beweging.duurder} duurder`,
      toelichting: `van ${beweging.gemeten} modellen die al ${beweging.dagen} dagen gevolgd worden${beweging.grootste ? `; grootste daling ${nlGetal(Math.abs(beweging.grootste.procent), 0)}% bij <a href="batterij/${esc(beweging.grootste.id)}.html">${esc(volledigeNaam(batterijById[beweging.grootste.id] || { merk: "", model: beweging.grootste.id }))}</a>` : ""}` },
    { id: "cijfer-dynamisch", label: "Stuurt zelf op uurprijzen", getal: `${dyn.ja} van ${lijst.length}`,
      toelichting: `bij nog eens ${dyn.deels} kan het via een omweg` },
    { id: "cijfer-noodstroom", label: "Noodstroom bij een storing", getal: `${noodstroomTelling.ja} van ${lijst.length}`,
      toelichting: `${noodstroomTelling.deels} alleen met extra hardware, ${noodstroomTelling.nee} niet` },
  ].filter(Boolean);



  /* De uitleg was één pagina van ruim 6.000 woorden. Sinds december 2026 zijn
     het er drie, met elk een eigen vraag. De verhuisde ankers staan in
     uitleg.html, want oude links van buiten wijzen daar nog naartoe. */
  const UITLEG_PAGINAS = [
    { bestand: "uitleg.html", titel: "Hoe werkt een thuisbatterij? Uitleg met actuele cijfers",
      beschrijving: `Hoe een thuisbatterij werkt, of je zonnepanelen nodig hebt en of je hem moet aanmelden. Met de cijfers van ${lijst.length} batterijen, elke dag bijgewerkt.`,
      blokken: (h, datum) => {
        h = Uitleg.vervangBlok(h, "markt", Uitleg.marktBlok({
          kop: "De thuisbatterij in cijfers", iso: datum, datumTekst: datumNL(datum), cijfers: marktCijfers,
          voet: `Alle bedragen incl. btw, uit de dagelijkse prijscontrole. Elk cijfer heeft een eigen link.`,
        }));
        h = Uitleg.vervangBlok(h, "rekenhulp-data", `  <script type="application/json" id="rekenhulp-batterijen">${JSON.stringify(rekenData).replace(/</g, "\\u003c")}</script>`);
        return Uitleg.zetVerhuisd(h, Uitleg.verhuisdeAnkers(h, { "thuisbatterij-slim-laden.html": leesUitleg("thuisbatterij-slim-laden.html"), "woordenlijst.html": leesUitleg("woordenlijst.html") }));
      } },
    { bestand: "thuisbatterij-slim-laden.html", titel: "Slim laden met een thuisbatterij: zo werkt het",
      beschrijving: "Hoe een thuisbatterij laadt op goedkope uren met een dynamisch contract, met een voorbeelddag, de onbalansmarkt en de nettarieven vanaf 2029." },
    { bestand: "woordenlijst.html", titel: `Woordenlijst thuisbatterij: ${woorden} begrippen uitgelegd`, zonderInhoud: true,
      beschrijving: `Van kWh en P1-meter tot salderen en LFP. ${woorden} woorden uit folders en offertes voor thuisbatterijen, uitgelegd in gewone taal.` },
  ];
  for (const p of UITLEG_PAGINAS) {
    const oud = leesUitleg(p.bestand);
    const uit = Uitleg.bouwMetEerlijkeDatum(oud, VANDAAG, (datum) => {
      let h = Uitleg.vulCijfers(oud, cijfers, p.bestand);
      if (p.blokken) h = p.blokken(h, datum);
      if (!p.zonderInhoud) h = Uitleg.vervangBlok(h, "inhoud", Uitleg.inhoudsopgave(h, { zonder: ["markt-kop", "verder"] }));
      h = Uitleg.zetBijgewerkt(h, datum, datumNL(datum));
      h = h.replace(/<title>[^<]*<\/title>/, `<title>${esc(p.titel)}</title>`)
        .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(p.beschrijving)}$2`)
        .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(p.beschrijving)}$2`);
      return Uitleg.zetSchema(h, Uitleg.uitlegSchema(h, {
        url: `${SITE}/${p.bestand}`, titel: p.titel, beschrijving: p.beschrijving, iso: datum,
        uitgever: { naam: "Batterijmaatje", url: `${SITE}/` },
      }));
    });
    writeFileSync(resolve(ROOT, p.bestand), uit.html, "utf8");
    console.log(`${p.bestand}: ${uit.veranderd ? "bijgewerkt" : "ongewijzigd sinds"} ${uit.iso}`);
  }
  CIJFERS = { ...cijfers, jaar: VANDAAG.slice(0, 4) };
}

/* De met de hand geschreven pagina's met aantallen erin. Die tellen de
   batterijen die er nu op staan, dus ze worden elke dag ingevuld, en de
   FAQ-markup volgt de zichtbare antwoorden. */
for (const bestand of ["index.html", "over-ons.html", "regelgeving.html", "saldering-stopt.html", "steun.html", "rekenmodule.html"]) {
  const pad = resolve(ROOT, bestand);
  const oud = readFileSync(pad, "utf8");
  // Vanaf 1 januari 2027 in de verleden tijd; zie scripts/saldering-na-2027.mjs.
  const wissels = WISSELS_PER_PAGINA[bestand];
  const opDatum = wissels ? salderingVolgensDatum(oud, VANDAAG, wissels, bestand) : oud;
  const nieuw = Uitleg.faqVolgensTekst(Uitleg.vulCijfers(opDatum, CIJFERS, bestand));
  if (nieuw !== oud) writeFileSync(pad, nieuw, "utf8");
}

const vast = [
  { loc: `${SITE}/`, freq: "daily", prio: "1.0" },
  { loc: `${SITE}/uitleg.html`, freq: "monthly", prio: "0.8" },
  { loc: `${SITE}/thuisbatterij-slim-laden.html`, freq: "monthly", prio: "0.8" },
  { loc: `${SITE}/woordenlijst.html`, freq: "monthly", prio: "0.7" },
  { loc: `${SITE}/advies.html`, freq: "weekly", prio: "0.9" },
  { loc: `${SITE}/rekenmodule.html`, freq: "weekly", prio: "0.8" },
  { loc: `${SITE}/saldering-stopt.html`, freq: "weekly", prio: "0.9" },
  { loc: `${SITE}/regelgeving.html`, freq: "monthly", prio: "0.8" },
  { loc: `${SITE}/beste-thuisbatterij-home-assistant.html`, freq: "daily", prio: "0.8" },
  { loc: `${SITE}/beste-thuisbatterij-homey.html`, freq: "daily", prio: "0.8" },
  { loc: `${SITE}/${STEKKER_BESTAND}`, freq: "daily", prio: "0.8" },
  { loc: `${SITE}/${VAST_BESTAND}`, freq: "daily", prio: "0.8" },
  { loc: `${SITE}/${KOSTEN_BESTAND}`, freq: "daily", prio: "0.8" },
  { loc: `${SITE}/${WACHTEN_BESTAND}`, freq: "weekly", prio: "0.7" },
  { loc: `${SITE}/${DALINGEN_BESTAND}`, freq: "daily", prio: "0.7" },
  { loc: `${SITE}/${ZONDER_PV_BESTAND}`, freq: "daily", prio: "0.8" },
  { loc: `${SITE}/${DYNAMISCH_BESTAND}`, freq: "daily", prio: "0.8" },
  { loc: `${SITE}/${CONTRACTEN_BESTAND}`, freq: "weekly", prio: "0.8" },
  { loc: `${SITE}/meterdata.html`, freq: "monthly", prio: "0.6" },
  { loc: `${SITE}/over-ons.html`, freq: "monthly", prio: "0.4" },
  { loc: `${SITE}/contact.html`, freq: "yearly", prio: "0.3" },
  { loc: `${SITE}/privacy.html`, freq: "yearly", prio: "0.2" },
  { loc: `${SITE}/steun.html`, freq: "yearly", prio: "0.3" },
];

/* De sitemap neemt elke pagina zonder noindex mee, ook een nieuwe die hier
   niet genoemd is. De lijst hierboven zet alleen de volgorde en de prioriteit
   voor de vaste pagina's; de rest krijgt een standaard die bij de map hoort.
   Zie scripts/kruimelpad.mjs. */
const vastVolgens = new Map(vast.map((u) => [u.loc, u]));
const standaard = (rel) => /^(batterij|vergelijk|merk|capaciteit|aansluiting)\//.test(rel)
  ? { freq: "daily", prio: "0.7" }
  : { freq: "weekly", prio: "0.6" };
const gevonden = indexeerbarePaginas(ROOT)
  .map((rel) => (rel === "index.html" ? `${SITE}/` : `${SITE}/${rel}`))
  .filter((loc) => !vastVolgens.has(loc))
  .sort();
const urls = [
  ...vast.filter((u) => u.loc === `${SITE}/` || existsSync(resolve(ROOT, u.loc.slice(SITE.length + 1)))),
  ...gevonden.map((loc) => ({ loc, ...standaard(loc.slice(SITE.length + 1)) })),
];

// Het statistiekscript op elke pagina, ook op de pagina's die hierboven niet
// geschreven zijn (zie kern/scripts/statistiek.mjs). Vóór de sitemap, want die
// vergelijkt de pagina's met gisteren, en zonder tag zou elke gegenereerde
// pagina elke dag als veranderd gelden.
const metTag = zetStatistiekOveral(ROOT, ASSET_VERSIE);
if (metTag) console.log(`statistiekscript op ${metTag} pagina('s) gezet`);
// Het vergrootglas in de kop en de index erachter; zie scripts/zoekindex.mjs.
const metZoekknop = zetZoekOveral(ROOT, ASSET_VERSIE);
if (metZoekknop) console.log(`zoekknop op ${metZoekknop} pagina('s) gezet`);
/* Wie op een functie zoekt, wil meestal de batterijen die het hebben: een link
   naar de lijst met dat filter aan, met hetzelfde aantal als de lijst telt. */
const metFunctie = (veld, lees) => gesorteerdeBatterijen.filter((b) => ["ja", "deels"].includes(lees(b[veld]).status)).length;
const zoekFilters = [
  ["noodstroom", "noodstroom", metFunctie("noodstroom", vierwaardig)],
  ["ha", "Home Assistant", metFunctie("home_assistant", driewaardig)],
  ["homey", "Homey", metFunctie("homey", driewaardig)],
].map(([sleutel, naam, n]) => ({ s: "p", t: `Batterijen met ${naam}`, u: `?${sleutel}=1#vergelijker`, x: `${n} modellen, direct gefilterd in de vergelijker` }));
const zoekAantal = schrijfIndex(ROOT, [...gesorteerdeBatterijen.map((b) => {
  const prijs = bestePrijs(b) ? Prijs.vergelijkPrijs(bestePrijs(b)) : null;
  return {
    s: "b", t: volledigeNaam(b), u: `batterij/${b.id}.html`,
    // "marstek 5 kwh" hoort de 4,6 kWh te vinden.
    w: `${Math.round(b.capaciteit_kwh)} kWh`,
    x: [b.installatie === "zelf" ? "in het stopcontact" : "door een installateur", prijs ? `${bestePrijs(b).is_richtprijs ? "richtprijs" : "vanaf"} ${eur(prijs)}` : ""].filter(Boolean).join(", "),
  };
}), ...zoekFilters]);
console.log(`zoekindex met ${zoekAantal} items geschreven`);
// Preload-hints voor de @imports van style.css; zie kern/scripts/voorladen.mjs.
const metHint = zetVoorladenOveral(ROOT);
if (metHint) console.log(`preload-hints op ${metHint} pagina('s) gezet`);
// Kruimelpad op elke onderliggende pagina; zie scripts/kruimelpad.mjs.
const metKruimel = zetKruimelpadOveral(ROOT, SITE);
if (metKruimel) console.log(`kruimelpad op ${metKruimel} pagina('s) gezet of bijgewerkt`);
const lastmodVoor = lastmodMaker(ROOT, SITE, STAND_VOOR, VANDAAG);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${lastmodVoor(u.loc)}</lastmod>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.prio}</priority>\n  </url>`).join("\n") +
  `\n</urlset>\n`;

writeFileSync(resolve(ROOT, "sitemap.xml"), sitemap, "utf8");
const vers = urls.filter((u) => lastmodVoor(u.loc) === VANDAAG).length;
console.log(`sitemap.xml herbouwd met ${urls.length} URL's, waarvan ${vers} met lastmod van vandaag`);
