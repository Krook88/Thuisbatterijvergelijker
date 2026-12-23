/**
 * Zinnen op een vaste datum in de verleden tijd zetten.
 *
 * Waarom. "De regeling stopt op 1 januari 2027" klopt tot en met 31 december
 * en is een dag later onwaar. De generator draait elke ochtend, dus de eerste
 * run op of na de overgangsdatum zet de zinnen uit de lijst om. Daarna staan
 * ze er in de nieuwe vorm en gebeurt er niets meer.
 *
 * Een zin die er niet staat in de oude én niet in de nieuwe vorm, is met de
 * hand herschreven. Dan faalt de generator met de zin erbij, want anders blijft
 * er ongemerkt een onware zin staan.
 *
 * Elke wissel is [oude tekst, nieuwe tekst] en verandert elke plek in het
 * bestand, dus ook de FAQ-markup die dezelfde tekst draagt.
 */
export function wisselOpDatum(html, vandaag, overgang, wissels, bestand, lijst) {
  if (vandaag < overgang) return html;
  let uit = html;
  const zoek = [];
  for (const [oud, nieuw] of wissels || []) {
    if (uit.includes(oud)) uit = uit.replaceAll(oud, nieuw);
    else if (!uit.includes(nieuw)) zoek.push(oud);
  }
  if (zoek.length) throw new Error(`${bestand}: deze zinnen staan er in geen van beide vormen meer, pas ${lijst} aan:\n  ${zoek.join("\n  ")}`);
  return uit;
}
