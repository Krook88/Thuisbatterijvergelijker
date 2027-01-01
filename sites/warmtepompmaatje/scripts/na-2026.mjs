/**
 * De zinnen over de ISDE en de saldering die op 1 januari 2027 onwaar worden,
 * met hun nieuwe vorm. De generator past ze toe; zie scripts/datumwissels.mjs.
 *
 * De bedragen per pomp komen uit de meldcodelijst met het tarief van 2026.
 * Vanaf 1 januari staat dat erbij, tot de lijst van 2027 is ingelezen.
 */
import { wisselOpDatum } from "./datumwissels.mjs";

export const OVERGANG = "2027-01-01";

const TARIEF = "Volgens RVO, de overheidsdienst die deze subsidie uitbetaalt, is het tarief sinds 1 januari 2027 € 120 per kW in plaats van € 225.";
const BEWIJS = "Tekende je uiterlijk 31 december 2026 een offerte of opdrachtbevestiging, dan geldt voor jou nog het tarief van 2026.";

export const WISSELS_PER_PAGINA = {
  "index.html": [
    [`<b>Subsidie daalt per 2027.</b> Met een getekende offerte of opdrachtbevestiging uiterlijk 31 december 2026 houd je het ISDE-tarief van 2026 (€ 225 per kW in plaats van € 120). Zie <a`,
      `<b>De subsidie is gedaald.</b> ${TARIEF} De ISDE-bedragen op deze site zijn nog die van 2026, dus reken op minder. Tekende je vóór 1 januari? Zie <a`],
    ["Let op dat het bedrag per kW in 2027 bijna halveert; wie uiterlijk 31 december 2026 koopt, valt nog onder de bedragen van 2026.",
      "Let op dat dit de bedragen van 2026 zijn. In 2027 is het bedrag per kW volgens RVO bijna gehalveerd; alleen wie uiterlijk 31 december 2026 tekende, valt nog onder het oude tarief."],
  ],
  "rekenmodule.html": [
    ["Tot en met 2026 kun je zomeroverschot nog wegstrepen tegen winterverbruik via de salderingsregeling; vanaf 1 januari 2027 kan dat niet meer.",
      "Tot en met 2026 kon je zomeroverschot nog wegstrepen tegen winterverbruik via de salderingsregeling; sinds 1 januari 2027 kan dat niet meer."],
  ],
  "subsidie.html": [
    ["Per 1 januari 2027 daalt het bedrag per kW van € 225 naar € 120; met een getekende offerte uiterlijk 31 december 2026 houd je het tarief van 2026.",
      `${TARIEF} ${BEWIJS}`],
    ["<p>In 2026 krijg je voor een (hybride) warmtepomp altijd minimaal € 500 ISDE-subsidie. Voor een lucht-waterpomp van 4 kW met label A+++ is dat zo'n € 2.125.",
      "<p>In 2026 kreeg je voor een lucht-waterpomp van 4 kW met label A+++ zo'n € 2.125 ISDE-subsidie. In 2027 is dat naar mijn berekening € 1.755, of € 1.955 voor een slimme pomp."],
    ["<b>Subsidie daalt per 2027</b>", "<b>De subsidie is gedaald</b>"],
    ["Met een getekende offerte of opdrachtbevestiging uiterlijk 31 december 2026 houd je het tarief van 2026, ook als de pomp pas in 2027 wordt geplaatst.", BEWIJS],
    ["Wat verandert er in 2027?", "Wat is er veranderd in 2027?"],
    ["RVO heeft deze wijzigingen per 1 januari 2027 aangekondigd. Ze zijn voorgenomen en nog niet definitief (", "Deze wijzigingen gelden sinds 1 januari 2027 en staan in de Staatscourant van 27 november 2026 ("],
    ["Hoe groter het vermogen, hoe meer het oplevert om in 2026 te kopen.", "Hoe groter het vermogen, hoe groter het verschil met 2026."],
    ["Koop je de warmtepomp uiterlijk 31 december 2026 en laat je hem in 2027 installeren, dan houd je het tarief van 2026.",
      "Kocht je de warmtepomp uiterlijk 31 december 2026 en laat je hem in 2027 installeren, dan houd je het tarief van 2026."],
    ["Hoe houd ik het subsidietarief van 2026?", "Wie krijgt nog het subsidietarief van 2026?"],
    ["Teken uiterlijk 31 december 2026 een offerte of opdrachtbevestiging. Dan krijg je het tarief van 2026, ook als de pomp in 2027 wordt geplaatst.",
      "Wie uiterlijk 31 december 2026 een offerte of opdrachtbevestiging tekende, ook als de pomp in 2027 wordt geplaatst."],
  ],
  "warmtepomp-kosten.html": [
    ["Daar gaat de ISDE-subsidie nog af, voor een hybride van 4 kW met A+++ zo'n € 2.125.", "Daar gaat de ISDE-subsidie nog af. Die was in 2026 voor een hybride van 4 kW met A+++ zo'n € 2.125 en is in 2027 lager."],
    ["<b>Subsidie daalt per 2027</b>", "<b>De subsidie is gedaald</b>"],
    ["Met een getekende offerte of opdrachtbevestiging uiterlijk 31 december 2026 houd je het ISDE-tarief van 2026 (€ 225 per kW), ook als de pomp pas in 2027 wordt geplaatst. Daarna wordt het € 120 per kW.", `${TARIEF} ${BEWIJS}`],
    ["De subsidie daalt voor lucht-water van € 225 naar € 120 per kW. Met een getekende offerte uiterlijk 31 december 2026 houd je het tarief van 2026.",
      `De subsidie is lager. ${TARIEF} ${BEWIJS}`],
  ],
  "warmtepomp-offerte.html": [
    ["<b>Subsidie daalt per 2027</b>", "<b>De subsidie is gedaald</b>"],
    ["Met een getekende offerte of opdrachtbevestiging uiterlijk 31 december 2026 houd je het ISDE-tarief van 2026 (€ 225 per kW), ook als de pomp pas in 2027 wordt geplaatst. Daarna wordt het € 120 per kW.", `${TARIEF} ${BEWIJS}`],
    ["is een reden om extra goed te kijken. Alleen de ISDE-deadline van 31 december 2026 is echt.", "is een reden om extra goed te kijken."],
    ["Tekenen vóór 31 december 2026?", "Getekend vóór 1 januari 2027?"],
    ["Wie uiterlijk 31 december 2026 een offerte of opdrachtbevestiging tekent, houdt het ISDE-tarief van 2026",
      "Wie uiterlijk 31 december 2026 een offerte of opdrachtbevestiging tekende, houdt het ISDE-tarief van 2026"],
    ["Ja. Met een getekende offerte of opdrachtbevestiging uiterlijk 31 december 2026 val je onder de overgangsregeling en krijg je het tarief van 2026.",
      "Alleen als je uiterlijk 31 december 2026 tekende. Dan val je onder de overgangsregeling en krijg je het tarief van 2026."],
  ],
  "warmtepomp-verplicht.html": [
    [" Kopen vóór 31 december 2026 levert het ISDE-tarief van 2026 op.</td>", " Reken met het lagere ISDE-tarief van 2027.</td>"],
  ],
  "warmtepomp-stroomverbruik.html": [
    ["Tegelijk stopt de salderingsregeling, dus", "Tegelijk is de salderingsregeling gestopt, dus"],
  ],
  "warmtepomp-zonnepanelen.html": [
    ["De salderingsregeling stopt op 1 januari 2027, dus zonnestroom die je direct zelf gebruikt wordt meer waard.",
      "De salderingsregeling is op 1 januari 2027 gestopt, dus stroom die je direct zelf gebruikt is meer waard dan stroom die je teruglevert."],
    ["Wat verandert er op 1 januari 2027?", "Wat is er op 1 januari 2027 veranderd?"],
    ["Tot en met 2026 mag je de stroom die je teruglevert wegstrepen tegen de stroom die je afneemt. Vanaf 1 januari 2027 kan dat niet meer",
      "Tot en met 2026 mocht je de stroom die je terugleverde wegstrepen tegen de stroom die je afnam. Sinds 1 januari 2027 kan dat niet meer"],
    ["Je krijgt voor teruggeleverde stroom dan alleen een", "Je krijgt voor teruggeleverde stroom nu alleen een"],
    ["Wanneer stopt het salderen van zonnestroom?", "Wanneer is het salderen van zonnestroom gestopt?"],
    ["Op 1 januari 2027. Daarna krijg je voor", "Op 1 januari 2027. Sindsdien krijg je voor"],
  ],
};

export const opDatum = (html, vandaag, bestand) =>
  wisselOpDatum(html, vandaag, OVERGANG, WISSELS_PER_PAGINA[bestand], bestand, "scripts/na-2026.mjs");
