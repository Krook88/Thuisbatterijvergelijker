/* ==========================================================================
   Dynamische energiecontracten vergelijken
   ==========================================================================

   De beursprijs, de energiebelasting en de netbeheerkosten zijn bij elke
   leverancier gelijk. Wat verschilt is het vaste bedrag per maand, de opslag
   per afgenomen kWh en wat er bij terugleveren bij of af gaat. Alleen dat
   verschil wordt hier opgeteld, per jaar en vanaf 1 januari 2027.

   Een bonus in procenten van de beursprijs telt niet mee: die hangt af van
   de beursprijs op het moment van terugleveren, en die ken ik niet vooraf.

   De generator en de browser gebruiken dezelfde functies.
   ========================================================================== */
(function (wereld, maak) {
  if (typeof module === "object" && module.exports) module.exports = maak();
  else wereld.Contracten = maak();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const AFNAME_STANDAARD = 2500;
  const TERUG_STANDAARD = 2000;
  const MAX_KWH = 30000;

  /* Kosten per jaar, of null als de leverancier een van de bedragen niet
     publiceert. Null is iets anders dan nul: zo iemand krijgt geen plek. */
  function jaarkosten(d, afname, terug) {
    if (!d || d.vaste_kosten_maand == null || d.opslag_per_kwh == null || d.teruglever_plus_per_kwh == null) return null;
    const opslag = terug > 0 || d.opslag_zonder_terug_per_kwh == null ? d.opslag_per_kwh : d.opslag_zonder_terug_per_kwh;
    const metPlus = d.teruglever_plus_max_kwh == null ? terug : Math.min(terug, d.teruglever_plus_max_kwh);
    return d.vaste_kosten_maand * 12 + opslag * afname - d.teruglever_plus_per_kwh * metPlus;
  }

  // Laagste kosten eerst, gelijkspel op naam, zonder bedrag onderaan.
  function rangschik(lijst, afname, terug) {
    return lijst
      .map((l) => ({ l, kosten: jaarkosten(l.dynamisch, afname, terug) }))
      .sort((a, b) => (a.kosten == null) - (b.kosten == null) || a.kosten - b.kosten || a.l.naam.localeCompare(b.l.naam, "nl"));
  }

  function leesKwh(tekst, terugval) {
    const n = Number(String(tekst).trim() === "" ? NaN : tekst);
    return Number.isFinite(n) ? Math.min(MAX_KWH, Math.max(0, Math.round(n))) : terugval;
  }

  const bedrag = (n) => n == null ? "onbekend" : `${n < 0 ? "−" : ""}€ ${Math.abs(Math.round(n)).toLocaleString("nl-NL")}`;

  function koppel(doc) {
    const tabel = doc.getElementById("contractTabel");
    const afname = doc.getElementById("contractAfname");
    const terug = doc.getElementById("contractTerug");
    const bron = doc.getElementById("contractData");
    if (!tabel || !afname || !terug || !bron) return;
    const lijst = JSON.parse(bron.textContent);
    const status = doc.getElementById("contractStatus");
    const teken = () => {
      const a = leesKwh(afname.value, AFNAME_STANDAARD);
      const t = leesKwh(terug.value, TERUG_STANDAARD);
      const rijen = rangschik(lijst, a, t);
      const body = tabel.tBodies[0];
      for (const { l, kosten } of rijen) {
        const rij = body.querySelector(`tr[data-id="${l.id}"]`);
        rij.querySelector("[data-kosten]").textContent = bedrag(kosten);
        body.appendChild(rij);
      }
      if (status) status.textContent = `Berekend met ${a.toLocaleString("nl-NL")} kWh afname en ${t.toLocaleString("nl-NL")} kWh teruglevering per jaar.`;
    };
    afname.addEventListener("input", teken);
    terug.addEventListener("input", teken);
    teken(); // een browser kan na "terug" een eerder ingevuld getal bewaren
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => koppel(document));
    else koppel(document);
  }

  return { AFNAME_STANDAARD, TERUG_STANDAARD, MAX_KWH, jaarkosten, rangschik, leesKwh, bedrag };
});
