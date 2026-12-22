/* Haalt de Nederlandse beursprijzen per uur op voor de contractvergelijker en
   schrijft ze naar data/uurprijzen.json: één beginuur en een rij hele euro's
   per MWh, zodat twee jaar ongeveer 20 kB over de lijn is.

   Bron is Energy-Charts (Fraunhofer ISE), die de prijzen van SMARD.de
   doorgeeft. De licentie staat in elk antwoord. Staat daar geen CC BY 4.0
   meer, dan stopt dit script en blijft het bestand zoals het was: SMARD liet
   in 2026 weten de licentie van juist deze prijzen te onderzoeken.

   Eén keer per week is genoeg (niemand kiest een meterbestand van vanochtend)
   en houdt de dagelijkse commits klein. --nu slaat die wachttijd over. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BESTAND = fileURLToPath(new URL("../data/uurprijzen.json", import.meta.url));
const UUR = 3600;
const EERSTE_DAG = Date.UTC(2025, 0, 1) / 1000 - UUR; // 1 januari 2025, 0:00 in Nederland
const BEWAAR_UREN = 1100 * 24;

/* Kwartier- of uurprijzen naar een gemiddelde per klokuur. */
export function perUur(seconden, prijzen) {
  const som = new Map();
  seconden.forEach((s, i) => {
    if (typeof prijzen[i] !== "number") return;
    const u = Math.floor(s / UUR);
    const [t, n] = som.get(u) || [0, 0];
    som.set(u, [t + prijzen[i], n + 1]);
  });
  return new Map([...som].map(([u, [t, n]]) => [u, Math.round(t / n)]));
}

/* Voegt nieuwe uren bij de oude; een gat blijft null, geen gok. */
export function voegSamen(oud, nieuw, bewaar = BEWAAR_UREN) {
  const alle = new Map(nieuw);
  if (oud) oud.prijzen.forEach((p, i) => { if (p !== null && !alle.has(oud.start + i)) alle.set(oud.start + i, p); });
  const uren = [...alle.keys()].sort((a, b) => a - b);
  const laatste = uren.at(-1);
  const start = Math.max(uren[0], laatste - bewaar + 1);
  return { start, prijzen: Array.from({ length: laatste - start + 1 }, (_, i) => alle.get(start + i) ?? null) };
}

async function haal(van, tot) {
  const dag = (s) => new Date(s * 1000).toISOString().slice(0, 10);
  const res = await fetch(`https://api.energy-charts.info/price?bzn=NL&start=${dag(van)}&end=${dag(tot)}`, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`Energy-Charts antwoordt met ${res.status}`);
  const d = await res.json();
  if (!/CC BY 4\.0/.test(d.license_info || "")) throw new Error(`De licentie is veranderd: "${d.license_info}". Niets overgenomen.`);
  return perUur(d.unix_seconds, d.price);
}

async function main() {
  const oud = existsSync(BESTAND) ? JSON.parse(readFileSync(BESTAND, "utf8")) : null;
  const nu = Math.floor(Date.now() / 1000);
  const laatste = oud ? (oud.start + oud.prijzen.length) * UUR : EERSTE_DAG;
  if (oud && nu - laatste < 6 * 86400 && !process.argv.includes("--nu")) {
    console.log("Uurprijzen zijn nog geen week oud, niets te doen.");
    return;
  }
  // Een week overlap: een dag die toen ontbrak, kan er nu wel zijn.
  const nieuw = await haal(oud ? laatste - 7 * 86400 : EERSTE_DAG, nu);
  if (!nieuw.size) throw new Error("Geen prijzen ontvangen.");
  const { start, prijzen } = voegSamen(oud, nieuw);
  writeFileSync(BESTAND, JSON.stringify({ bron: "Bundesnetzagentur | SMARD.de, via energy-charts.info", licentie: "CC BY 4.0", eenheid: "EUR per MWh, zonder btw", start, prijzen }) + "\n");
  console.log(`${prijzen.length} uurprijzen, ${prijzen.filter((p) => p === null).length} ontbreken.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
