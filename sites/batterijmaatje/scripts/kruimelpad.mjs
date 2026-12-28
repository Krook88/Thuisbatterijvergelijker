/**
 * Kruimelpad (BreadcrumbList) en de lijst voor de sitemap, voor elke pagina.
 *
 * Waarom hier en niet per sjabloon. De productpagina's hadden al een
 * kruimelpad, de rest niet: uitleg, keuzehulp, rekenmodule en de
 * vergelijkingen. De helft van die pagina's is met de hand geschreven, en een
 * blok dat je met de hand in twintig koppen bijhoudt loopt binnen een maand
 * uit de pas. Dus zet de generator het op elke pagina, net als het
 * statistiekscript (zie statistiek.mjs).
 *
 * Hetzelfde geldt voor de sitemap. Die kreeg een vaste lijst met de hand
 * geschreven pagina's, en een nieuwe pagina die daar niet in stond, bestond
 * voor Google niet. Nu telt elke pagina zonder noindex mee.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { relative } from "node:path";
import { htmlBestanden } from "./statistiek.mjs";

/* Pagina's die geen eigen plek in de zoekresultaten horen te krijgen, ook al
   staat er geen noindex in (404.html krijgt die van Vercel als statuscode). */
const NOOIT = new Set(["404.html"]);

/* De naam in het kruimelpad. Zonder vermelding hier geldt de H1, en die is
   op de meeste pagina's te lang voor een kruimel. */
const NAMEN = {
  "advies.html": "Keuzehulp",
  "rekenmodule.html": "Terugverdientijd berekenen",
  "meterdata.html": "Meterdata-check",
  "uitleg.html": "Uitleg",
  "thuisbatterij-slim-laden.html": "Slim laden",
  "woordenlijst.html": "Woordenlijst",
  "regelgeving.html": "Regels en subsidies",
  "over-ons.html": "Over mij",
  "contact.html": "Contact",
  "privacy.html": "Privacy en disclaimer",
  "steun.html": "Steun deze site",
};

const ONTSNAP = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
const tekst = (html) => html.replace(/<[^>]*>/g, "").replace(/&[a-z#0-9]+;/g, (m) => ONTSNAP[m] ?? m).replace(/\s+/g, " ").trim();

export const isNoindex = (html) => /<meta name="robots" content="[^"]*noindex/.test(html);

/** Pad relatief aan de site, met schuine strepen. */
const relatief = (root, pad) => relative(root, pad).replaceAll("\\", "/");

/** De pagina's die in de sitemap horen: alles zonder noindex, de voorpagina als "/". */
export function indexeerbarePaginas(root) {
  return htmlBestanden(root)
    .map((pad) => ({ pad, rel: relatief(root, pad) }))
    .filter(({ rel }) => !NOOIT.has(rel) && !rel.startsWith("api/") && !rel.startsWith("assets/"))
    .filter(({ pad }) => !isNoindex(readFileSync(pad, "utf8")))
    .map(({ rel }) => rel);
}

/** De naam van de pagina in het kruimelpad. */
export function kruimelNaam(rel, html) {
  if (NAMEN[rel]) return NAMEN[rel];
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  return h1 ? tekst(h1[1]) : rel.replace(/\.html$/, "");
}

/** Het JSON-LD-blok voor één pagina. */
export function kruimelLd(site, rel, naam) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Thuisbatterijen", "item": `${site}/` },
      { "@type": "ListItem", "position": 2, "name": naam, "item": `${site}/${rel}` },
    ],
  }, null, 2);
}

const BLOK = /[ \t]*<script type="application\/ld\+json" id="kruimelpad">[\s\S]*?<\/script>\n/;

/** Zet het kruimelpad in één pagina, of werkt het bij. Een pagina die al een eigen BreadcrumbList heeft, blijft zoals hij is. */
export function metKruimelpad(html, site, rel) {
  const zonder = html.replace(BLOK, "");
  if (/"@type":\s*"BreadcrumbList"/.test(zonder)) return zonder;
  const blok = `  <script type="application/ld+json" id="kruimelpad">\n${kruimelLd(site, rel, kruimelNaam(rel, zonder))}\n  </script>\n`;
  return zonder.replace("</head>", `${blok}</head>`);
}

/** Op elke indexeerbare pagina behalve de voorpagina. Geeft het aantal aangepaste pagina's. */
export function zetKruimelpadOveral(root, site) {
  let aangepast = 0;
  for (const pad of htmlBestanden(root)) {
    const rel = relatief(root, pad);
    if (rel === "index.html" || rel.startsWith("api/") || rel.startsWith("assets/") || NOOIT.has(rel)) continue;
    const oud = readFileSync(pad, "utf8");
    const nieuw = isNoindex(oud) ? oud.replace(BLOK, "") : metKruimelpad(oud, site, rel);
    if (nieuw !== oud) { writeFileSync(pad, nieuw, "utf8"); aangepast++; }
  }
  return aangepast;
}
