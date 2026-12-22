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

  // De opslag die bij deze teruglevering hoort; ook wat de kaart moet tonen.
  function opslagBij(d, terug) {
    return terug > 0 || d.opslag_zonder_terug_per_kwh == null ? d.opslag_per_kwh : d.opslag_zonder_terug_per_kwh;
  }

  /* Kosten per jaar, of null als de leverancier een van de bedragen niet
     publiceert. Null is iets anders dan nul: zo iemand krijgt geen plek. */
  function jaarkosten(d, afname, terug) {
    if (!d || d.vaste_kosten_maand == null || d.opslag_per_kwh == null || d.teruglever_plus_per_kwh == null) return null;
    const opslag = opslagBij(d, terug);
    const metPlus = d.teruglever_plus_max_kwh == null ? terug : Math.min(terug, d.teruglever_plus_max_kwh);
    return d.vaste_kosten_maand * 12 + opslag * afname - d.teruglever_plus_per_kwh * metPlus;
  }

  // Laagste kosten eerst, gelijkspel op naam, zonder bedrag onderaan.
  function rangschik(lijst, afname, terug) {
    return lijst
      .map((l) => ({ l, kosten: jaarkosten(l.dynamisch, afname, terug) }))
      .sort((a, b) => (a.kosten == null) - (b.kosten == null) || a.kosten - b.kosten || a.l.naam.localeCompare(b.l.naam, "nl"));
  }

  // "2.500", "2 500" en "2500" zijn alle drie tweeënhalfduizend.
  function leesKwh(tekst, terugval) {
    const kaal = String(tekst).trim().replace(/^(-?\d{1,3})([.,\s]\d{3})+$/, (m) => m.replace(/[.,\s]/g, "")).replace(",", ".");
    const n = kaal === "" ? NaN : Number(kaal);
    return Number.isFinite(n) ? Math.min(MAX_KWH, Math.max(0, Math.round(n))) : terugval;
  }

  const bedrag = (n) => n == null ? "onbekend" : `${n < 0 ? "−" : ""}€ ${Math.abs(Math.round(n)).toLocaleString("nl-NL")}`;

  const tarief = (n) => n == null ? "onbekend" : `€ ${n.toLocaleString("nl-NL", { minimumFractionDigits: 3, maximumFractionDigits: 5 })}`;

  // Het verschil met de laagste, uit de afgeronde bedragen die je ziet staan.
  function verschil(kosten, rijen) {
    if (kosten == null) return "tarief niet gevonden";
    const meer = Math.round(kosten) - Math.round(rijen[0].kosten);
    return meer > 0 ? `€ ${meer.toLocaleString("nl-NL")} meer dan de laagste` : "de laagste";
  }

  function koppel(doc) {
    const kaarten = doc.getElementById("contractLijst");
    const afname = doc.getElementById("contractAfname");
    const terug = doc.getElementById("contractTerug");
    const bron = doc.getElementById("contractData");
    if (!kaarten || !afname || !terug || !bron) return;
    const lijst = JSON.parse(bron.textContent);
    const status = doc.getElementById("contractStatus");
    const batterij = doc.getElementById("contractBatterij");
    const snel = [...doc.querySelectorAll("[data-contract-afname]")];
    let wacht;
    const teken = () => {
      const a = leesKwh(afname.value, AFNAME_STANDAARD);
      const t = leesKwh(terug.value, TERUG_STANDAARD);
      const rijen = rangschik(lijst, a, t);
      rijen.forEach(({ l, kosten }, i) => {
        const kaart = kaarten.querySelector(`[data-id="${l.id}"]`);
        kaart.querySelector("[data-kosten]").textContent = bedrag(kosten);
        kaart.querySelector("[data-verschil]").textContent = verschil(kosten, rijen);
        kaart.querySelector("[data-opslag]").textContent = tarief(opslagBij(l.dynamisch, t));
        kaart.classList.toggle("is-laagste", i === 0 && kosten != null);
        kaarten.appendChild(kaart);
      });
      let gekozen = null;
      for (const k of snel) {
        const aan = Number(k.dataset.contractAfname) === a && Number(k.dataset.contractTerug) === t;
        k.setAttribute("aria-pressed", String(aan));
        if (aan) gekozen = k;
      }
      if (batterij) batterij.hidden = !(gekozen && gekozen.hasAttribute("data-contract-batterij"));
      // Een schermlezer leest dit voor; pas melden als je klaar bent met typen.
      clearTimeout(wacht);
      wacht = setTimeout(() => {
        if (status) status.textContent = `Bij ${a.toLocaleString("nl-NL")} kWh afname en ${t.toLocaleString("nl-NL")} kWh teruglevering is ${rijen[0].l.naam} de laagste, met ${bedrag(rijen[0].kosten)} per jaar.`;
      }, 500);
    };
    // Verlaat je het veld, dan zie je het getal waar echt mee gerekend is.
    const netjes = (veld, terugval) => () => { veld.value = String(leesKwh(veld.value, terugval)); teken(); };
    for (const k of snel) k.addEventListener("click", () => {
      afname.value = k.dataset.contractAfname;
      terug.value = k.dataset.contractTerug;
      teken();
    });
    /* Je eigen verbruik uit een meterbestand, gelezen in de browser. De
       meterdata-check geeft zijn jaartotalen door via sessionStorage: die gaan
       niet mee naar een server, wat met getallen in het adres wel zou gebeuren. */
    const bestand = doc.getElementById("contractBestand");
    const melding = doc.getElementById("contractBestandStatus");
    const meld = (tekst, naarCheck) => {
      melding.textContent = tekst;
      if (!naarCheck) return;
      const a = doc.createElement("a");
      a.href = "/meterdata.html";
      a.textContent = "Open de meterdata-check";
      melding.append(" ", a, " om de kolommen zelf aan te wijzen.");
    };
    const vul = (v) => {
      if (v.afname > MAX_KWH || v.terug > MAX_KWH) return meld(`Uit dit bestand komt meer dan ${MAX_KWH.toLocaleString("nl-NL")} kWh per jaar. Waarschijnlijk herken ik een kolom verkeerd.`, true);
      afname.value = String(v.afname);
      terug.value = String(v.terug);
      teken();
      meld(["Je eigen verbruik is ingevuld.",
        v.maanden < 12 ? `Er ${v.maanden === 1 ? "zit" : "zitten"} ${v.maanden} van de 12 maanden in, dus dit is een schatting voor een heel jaar.` : "",
        v.heeftTerug ? "" : "Ik vond geen kolom met teruglevering. Heb je zonnepanelen, vul die dan zelf in."].filter(Boolean).join(" "));
    };
    if (bestand && melding && self.Meterdata) {
      bestand.addEventListener("change", () => {
        const f = bestand.files[0];
        if (!f) return;
        bestand.value = ""; // zo kun je hetzelfde bestand nog eens kiezen
        if (f.size > 80 * 1024 * 1024) return meld("Dit bestand is groter dan 80 MB. Exporteer alleen afname en teruglevering.");
        meld("Bezig met inlezen…");
        f.text().then((tekst) => {
          const v = self.Meterdata.jaarverbruik(tekst);
          if (v.fout) meld(v.fout, true); else vul(v);
        }).catch(() => meld("Het bestand kon niet gelezen worden."));
      });
      try {
        const eerder = JSON.parse(sessionStorage.getItem("contractVerbruik"));
        sessionStorage.removeItem("contractVerbruik");
        if (eerder && Number.isFinite(eerder.afname) && Number.isFinite(eerder.terug)) vul(eerder);
      } catch (e) { /* geen opslag: dan blijven de voorbeeldgetallen staan */ }
    }
    afname.addEventListener("input", teken);
    terug.addEventListener("input", teken);
    afname.addEventListener("change", netjes(afname, AFNAME_STANDAARD));
    terug.addEventListener("change", netjes(terug, TERUG_STANDAARD));
    teken(); // een browser kan na "terug" een eerder ingevuld getal bewaren
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => koppel(document));
    else koppel(document);
  }

  return { AFNAME_STANDAARD, TERUG_STANDAARD, MAX_KWH, jaarkosten, rangschik, leesKwh, bedrag, tarief, opslagBij, verschil };
});
