/* ==========================================================================
   Dynamische energiecontracten vergelijken
   ==========================================================================

   De beursprijs, de energiebelasting en de netbeheerkosten zijn bij elke
   leverancier gelijk. Wat verschilt is het vaste bedrag per maand, de opslag
   per afgenomen kWh en wat er bij terugleveren bij of af gaat. Alleen dat
   verschil wordt hier opgeteld, per jaar en vanaf 1 januari 2027.

   Een bonus in procenten van de beursprijs telt niet mee: die hangt af van
   de beursprijs op het moment van terugleveren, en die ken ik niet vooraf.
   Met een meterbestand kan het wel (meterkosten): dan is van elk uur bekend
   wat je afnam, wat je terugleverde en wat de beursprijs was.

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

  /* ------------------------------------------------------------------
     Met een meterbestand: elk uur van je eigen verbruik tegen de beursprijs
     van dat uur, met de tarieven en de energiebelasting van 2027.
     ------------------------------------------------------------------ */
  const BTW = 1.21;
  const ENERGIEBELASTING = 0.1065; // per kWh incl. btw, eerste twee schijven in 2027
  const UUR = 3600000;
  const MIN_UREN = 7 * 24;

  /* Staat de zon op in De Bilt? Declinatie en uurhoek, zonder de tijds-
     vereffening: dat scheelt hooguit een kwartier, op uren gerekend niets. */
  function zonOp(ms) {
    const dag = (ms / 86400000 + 0.5 - Date.UTC(2025, 0, 1) / 86400000) % 365.25;
    const decl = -23.44 * Math.cos(2 * Math.PI * (dag + 10) / 365.25) * Math.PI / 180;
    const uurhoek = ((ms / UUR) % 24 + 5.18 / 15 - 12) * Math.PI / 12;
    const breed = 52.1 * Math.PI / 180;
    return Math.sin(breed) * Math.sin(decl) + Math.cos(breed) * Math.cos(decl) * Math.cos(uurhoek) > -0.0145;
  }

  // Alleen de uren waarvan de beursprijs bekend is, met die prijs in €/kWh erbij.
  function metPrijs(uren, prijzen) {
    const uit = [];
    for (const u of uren) {
      const p = prijzen.prijzen[Math.round(u.uur / UUR) - prijzen.start];
      if (p != null) uit.push({ uur: u.uur, afname: u.afname, terug: u.terug, beurs: p / 1000 });
    }
    return uit;
  }

  const naarJaar = (uren) => 8760 / uren.length;

  /* Wat was je bij deze leverancier per jaar kwijt aan stroom? Afname kost de
     beursprijs met btw, de opslag en de energiebelasting. Teruglevering levert
     de kale beursprijs op, plus toeslag en bonus. Een negatieve uurprijs telt
     aan beide kanten mee. */
  function meterkosten(d, uren, batterij) {
    if (d.vaste_kosten_maand == null || d.opslag_per_kwh == null || !uren.length) return { kosten: null, bonus: 0 };
    const f = naarJaar(uren);
    const opslag = opslagBij(d, uren.reduce((s, u) => s + u.terug, 0));
    const plus = d.teruglever_plus_per_kwh || 0;
    const b = d.bonus_som && !(batterij && d.bonus_som.niet_met_batterij) ? d.bonus_som : null;
    let saldo = 0, plusKwh = 0, bonus = 0, bonusKwh = 0;
    for (const u of uren) {
      saldo += u.afname * (u.beurs * BTW + opslag + ENERGIEBELASTING) - u.terug * u.beurs;
      if (!u.terug) continue;
      const zon = zonOp(u.uur + UUR / 2);
      if (!d.teruglever_plus_alleen_zon || zon) plusKwh += u.terug;
      if (!b) continue;
      const klok = new Date(u.uur).getHours();
      if (b.venster === "zon" ? !zon : klok < b.venster[0] || klok >= b.venster[1]) continue;
      bonusKwh += u.terug;
      bonus += Math.max(0, u.beurs + (b.over_plus ? plus : 0)) * u.terug * b.deel;
    }
    plusKwh *= f;
    if (d.teruglever_plus_max_kwh) plusKwh = Math.min(plusKwh, d.teruglever_plus_max_kwh);
    bonus *= f;
    if (b && b.max_kwh && bonusKwh * f > b.max_kwh) bonus *= b.max_kwh / (bonusKwh * f);
    if (b && b.max_eur) bonus = Math.min(bonus, b.max_eur);
    return { kosten: 12 * d.vaste_kosten_maand + saldo * f - plusKwh * plus - bonus, bonus };
  }

  // Dezelfde uren met een vast tarief. De prijs is per kWh met belasting en btw.
  function vasteKosten(uren, vast) {
    let saldo = 0;
    for (const u of uren) saldo += u.afname * vast.prijs - u.terug * vast.vergoeding;
    return 12 * vast.maand + saldo * naarJaar(uren);
  }

  const opVolgorde = (rijen) => rijen.sort((x, y) => (x.kosten == null) - (y.kosten == null) || x.kosten - y.kosten || x.l.naam.localeCompare(y.l.naam, "nl"));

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
    const metingVak = doc.getElementById("contractMeting");
    const heeftBatterij = doc.getElementById("contractHeeftBatterij");
    const vastUitkomst = doc.getElementById("contractVast");
    const vastVelden = ["contractVastPrijs", "contractVastMaand", "contractVastTerug"].map((id) => doc.getElementById(id));
    // De uren uit het meterbestand met hun beursprijs, of null: dan is het de
    // schatting op de twee getallen.
    let meting = null;
    let wacht;
    const teken = () => {
      const a = leesKwh(afname.value, AFNAME_STANDAARD);
      const t = leesKwh(terug.value, TERUG_STANDAARD);
      const rijen = meting
        ? opVolgorde(lijst.map((l) => ({ l, ...meterkosten(l.dynamisch, meting, heeftBatterij.checked) })))
        : rangschik(lijst, a, t);
      rijen.forEach(({ l, kosten, bonus }, i) => {
        const kaart = kaarten.querySelector(`[data-id="${l.id}"]`);
        kaart.querySelector("[data-kosten]").textContent = bedrag(kosten);
        kaart.querySelector("[data-verschil]").textContent = verschil(kosten, rijen);
        kaart.querySelector("[data-opslag]").textContent = tarief(opslagBij(l.dynamisch, t));
        const kop = kaart.querySelector("[data-bonus]");
        if (kop) kop.textContent = !meting ? "Bonus, niet meegeteld." : bonus > 0 ? `Bonus, ${bedrag(bonus)} meegeteld.` : "Bonus, hier niet van toepassing.";
        kaart.classList.toggle("is-laagste", i === 0 && kosten != null);
        kaarten.appendChild(kaart);
      });
      let gekozen = null;
      for (const k of snel) {
        const aan = Number(k.dataset.contractAfname) === a && Number(k.dataset.contractTerug) === t;
        k.setAttribute("aria-pressed", String(aan));
        if (aan) gekozen = k;
      }
      if (batterij) batterij.hidden = !(meting ? heeftBatterij.checked : gekozen && gekozen.hasAttribute("data-contract-batterij"));
      metingVak.hidden = !meting;
      if (meting) {
        const [prijs, maand, vergoeding] = vastVelden.map((v) => Number(v.value.replace(",", ".")) || 0);
        const vast = Math.round(vasteKosten(meting, { prijs, maand, vergoeding }));
        const scheelt = vast - Math.round(rijen[0].kosten);
        vastUitkomst.textContent = `Met dit vaste contract ben je ${bedrag(vast)} per jaar kwijt. ${rijen[0].l.naam} komt uit op ${bedrag(rijen[0].kosten)}, ` +
          (scheelt > 0 ? `${bedrag(scheelt)} minder.` : scheelt < 0 ? `${bedrag(-scheelt)} meer. Met jouw verbruik is vast dan voordeliger.` : "dat is gelijk.");
      }
      // Een schermlezer leest dit voor; pas melden als je klaar bent met typen.
      clearTimeout(wacht);
      wacht = setTimeout(() => {
        if (status && meting) status.textContent = `Op jouw uren is ${rijen[0].l.naam} de laagste, met ${bedrag(rijen[0].kosten)} per jaar voor al je stroom, inclusief energiebelasting en bonussen.`;
        else if (status) status.textContent = `Bij ${a.toLocaleString("nl-NL")} kWh afname en ${t.toLocaleString("nl-NL")} kWh teruglevering is ${rijen[0].l.naam} de laagste, met ${bedrag(rijen[0].kosten)} per jaar.`;
      }, 500);
    };
    // Verlaat je het veld, dan zie je het getal waar echt mee gerekend is.
    const netjes = (veld, terugval) => () => { veld.value = String(leesKwh(veld.value, terugval)); teken(); };
    for (const k of snel) k.addEventListener("click", () => {
      afname.value = k.dataset.contractAfname;
      terug.value = k.dataset.contractTerug;
      zelf();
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
      meting = null;
      teken();
      const zin = (eerste) => meld([eerste,
        v.verzonnen ? "Dit is het verzonnen jaar, kies je eigen bestand voor jouw uitkomst." : "",
        v.maanden < 12 ? `Er ${v.maanden === 1 ? "zit" : "zitten"} ${v.maanden} van de 12 maanden in, dus dit is een schatting voor een heel jaar.` : "",
        v.heeftTerug ? "" : "Ik vond geen kolom met teruglevering. Heb je zonnepanelen, wijs die kolom dan aan in de meterdata-check."].filter(Boolean).join(" "));
      if (!v.uren) return zin("Je eigen verbruik is ingevuld.");
      meld("Uurprijzen ophalen…");
      const mijn = ++beurt;
      fetch("/data/uurprijzen.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((prijzen) => {
        if (mijn !== beurt) return; // ondertussen is er iets anders gekozen
        const uren = metPrijs(v.uren, prijzen);
        if (uren.length < MIN_UREN) return zin("Je eigen verbruik is ingevuld. Voor de periode in je bestand heb ik geen uurprijzen; die beginnen in januari 2025.");
        meting = uren;
        verzonnen = !!v.verzonnen;
        const d = (ms) => new Date(ms).toLocaleDateString("nl-NL", { month: "long", year: "numeric" });
        teken();
        const eind = uren[uren.length - 1].uur;
        zin(`Doorgerekend met de echte uurprijzen van ${d(uren[0].uur)} tot en met ${d(eind)}.` +
          (Date.now() - eind > 90 * 24 * UUR ? " Met een nieuwere export krijg je een beter beeld van nu." : ""));
      }).catch(() => { if (mijn === beurt) zin("Je eigen verbruik is ingevuld. De uurprijzen konden niet geladen worden."); });
    };
    let beurt = 0;
    // Door naar de meterdata-check met dezelfde uren, binnen dit tabblad.
    let verzonnen = false;
    const naarBatterij = doc.getElementById("contractNaarBatterij");
    if (naarBatterij) naarBatterij.addEventListener("click", () => {
      try {
        if (meting) sessionStorage.setItem("meterUren", JSON.stringify({ verzonnen, uren: meting.map((u) => ({ uur: u.uur, afname: u.afname, terug: u.terug })) }));
      } catch (e) { /* dan kiest de bezoeker het bestand daar opnieuw */ }
    });
    // Zelf een getal invullen of een voorbeeld kiezen: terug naar de schatting.
    const zelf = () => { beurt++; meting = null; melding.textContent = ""; teken(); };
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
    afname.addEventListener("input", zelf);
    terug.addEventListener("input", zelf);
    heeftBatterij.addEventListener("change", teken);
    for (const v of vastVelden) v.addEventListener("input", teken);
    afname.addEventListener("change", netjes(afname, AFNAME_STANDAARD));
    terug.addEventListener("change", netjes(terug, TERUG_STANDAARD));
    teken(); // een browser kan na "terug" een eerder ingevuld getal bewaren
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => koppel(document));
    else koppel(document);
  }

  return { AFNAME_STANDAARD, TERUG_STANDAARD, MAX_KWH, jaarkosten, rangschik, leesKwh, bedrag, tarief, opslagBij, verschil, zonOp, metPrijs, meterkosten, vasteKosten, ENERGIEBELASTING, BTW };
});
