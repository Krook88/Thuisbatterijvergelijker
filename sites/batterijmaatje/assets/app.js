/* ==========================================================================
   Thuisbatterijvergelijker - vergelijkingslogica
   Laadt data/batterijen.json en rendert kaarten, tabel en vergelijk-modal.
   ========================================================================== */

(function () {
  "use strict";

  const state = {
    batterijen: [],
    meta: {},
    weergave: "lijst", // of "kaarten" of "tabel"
    verbruik: Dagmaat.lees(), // jaarverbruik voor de dagmaat, uit localStorage of de url
    sortering: "prijs-per-kwh",
    alles: false,
    tabelSortKolom: null,
    tabelSortRichting: 1,
    vergelijkSelectie: [],
    maatKeuze: {}, // per batterij de gekozen maat in kWh (de maatkeuze in de regel)
    filters: {
      zoek: "",
      type: "alle",
      capaciteit: "alle",
      installatie: "alle",
      merk: "alle",
      fase: "alle",
      homey: false,
      homeAssistant: false,
      dynamisch: false,
      officieel: false,
      noodstroom: false,
      aanbieding: false,
    },
  };

  const el = (id) => document.getElementById(id);

  /* ------------------------------------------------------------------
     Data helpers

     De opmaak van een batterijkaart staat in assets/kaart.js, omdat de
     generator diezelfde kaarten kant-en-klaar in index.html zet. Zo tonen de
     HTML en de browser gegarandeerd hetzelfde.
     ------------------------------------------------------------------ */

  const {
    eurFmt, escapeHtml, naamVan, datumNL, driewaardig, vierwaardig,
    koopUrl, totaalprijsTekst, koppelScore, koppelScoreBadge, badgeHtml,
    noodstroomBadge, sterren,
  } = Kaart;

  const merkHtml = (b) => Kaart.merkHtml(b, state.meta.merk_logos);
  const kaartHtml = (b) => Kaart.kaartHtml(b, {
    merkLogos: state.meta.merk_logos,
    geselecteerd: state.vergelijkSelectie.includes(b.id),
    verbruik: state.verbruik,
    capaciteitFilter: state.filters.capaciteit,
    maatKeuze: state.maatKeuze,
  });

  // Alle prijsvergelijking loopt via assets/prijs.js, zodat de vergelijker, de
  // keuzehulp, de rekenmodule en de batterijpagina's dezelfde bedragen tonen.
  const bestePrijs = Prijs.beste;
  const heeftKorting = Prijs.heeftKorting;
  const prijsPerKwh = Prijs.prijsPerKwh;

  // Het bedrag waarop gesorteerd en gefilterd wordt: altijd incl. btw.
  function vergelijkPrijs(b) {
    const prijs = Prijs.vergelijkPrijs(bestePrijs(b));
    return prijs === null ? Infinity : prijs;
  }

  /* ------------------------------------------------------------------
     Filteren en sorteren
     ------------------------------------------------------------------ */

  /* Filter- en sorteerstatus in de URL: back-navigatie behoudt de context en
     een gefilterde lijst is deelbaar als link. */
  const FILTER_KEYS = ["type", "capaciteit", "installatie", "merk", "fase"];
  const CHECK_KEYS = [["homey", "homey"], ["homeAssistant", "ha"], ["dynamisch", "dynamisch"], ["officieel", "officieel"], ["noodstroom", "noodstroom"], ["aanbieding", "aanbieding"]];

  function syncUrl() {
    const f = state.filters;
    const p = new URLSearchParams();
    if (f.zoek.trim()) p.set("zoek", f.zoek.trim());
    FILTER_KEYS.forEach((k) => { if (f[k] !== "alle") p.set(k, f[k]); });
    CHECK_KEYS.forEach(([k, kort]) => { if (f[k]) p.set(kort, "1"); });
    if (state.sortering !== "prijs-per-kwh") p.set("sorteer", state.sortering);
    if (state.vergelijkSelectie.length) p.set("vergelijk", state.vergelijkSelectie.join("~"));
    const qs = p.toString().replace(/%7E/g, "~");
    history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
  }

  function leesUrl() {
    const p = new URLSearchParams(location.search);
    // Een gedeelde vergelijking: ?vergelijk=id~id~id. Onbekende namen
    // vallen weg; met twee of meer bekende gaat het venster meteen open.
    if (p.get("vergelijk")) {
      const ids = p.get("vergelijk").split("~");
      state.vergelijkSelectie = [...new Set(ids)].filter((id) => state.batterijen.some((x) => x.id === id)).slice(0, 4);
      if (state.vergelijkSelectie.length >= 2) setTimeout(() => el("openVergelijk").click());
    }
    if (p.get("zoek")) state.filters.zoek = p.get("zoek");
    FILTER_KEYS.forEach((k) => { if (p.get(k)) state.filters[k] = p.get(k); });
    CHECK_KEYS.forEach(([k, kort]) => { if (p.get(kort) === "1") state.filters[k] = true; });
    if (p.get("sorteer")) state.sortering = p.get("sorteer");
    // Formulier gelijkzetten met de ingelezen status
    const zet = (id, w) => { const n = el(id); if (n) n.value = w; };
    zet("zoekVeld", state.filters.zoek);
    zet("filterType", state.filters.type); zet("filterCapaciteit", state.filters.capaciteit);
    zet("filterMerk", state.filters.merk);
    zet("filterFase", state.filters.fase);
    zetAansluiting(state.filters.installatie);
    zetVerbruik(state.verbruik, false);
    zet("sorteer", state.sortering);
    const vink = (id, w) => { const n = el(id); if (n) n.checked = w; };
    vink("checkHomey", state.filters.homey); vink("checkHA", state.filters.homeAssistant);
    vink("checkDynamisch", state.filters.dynamisch); vink("checkOfficieel", state.filters.officieel);
    vink("checkNoodstroom", state.filters.noodstroom);
    vink("checkAanbieding", state.filters.aanbieding);
  }

  // Zoeken gaat over merk, model en wat de batterij kan, zodat naast "marstek"
  // en "venus e3" ook "noodstroom" en "stekker" iets opleveren. Het
  // vergelijken zelf, met de typefouten, staat in assets/zoek.js.
  function zoektekst(b) {
    const kan = (v) => ["ja", "deels"].includes(v.status);
    return [
      b.merk, b.model, "thuisbatterij",
      b.type === "plug-in" ? "stekker stekkerbatterij stopcontact plug-in" : b.type,
      b.installatie === "installateur" ? "installateur" : "",
      b.fase === "beide" ? "1-fase 3-fase" : b.fase,
      kan(vierwaardig(b.noodstroom)) ? "noodstroom" : "",
      kan(driewaardig(b.homey)) ? "homey" : "",
      kan(driewaardig(b.home_assistant)) ? "home assistant" : "",
      kan(driewaardig(b.dynamisch_contract)) ? "dynamisch contract" : "",
    ].join(" ");
  }

  function gefilterd() {
    const f = state.filters;
    return Zoek.filter(f.zoek, state.batterijen, zoektekst).filter((b) => {
      if (f.type !== "alle" && b.type !== f.type) return false;
      if (f.merk !== "alle" && b.merk !== f.merk) return false;
      // "beide" past op allebei; een onbekende aansluiting laat ik staan.
      if (f.fase !== "alle" && b.fase && b.fase !== "beide" && b.fase !== f.fase) return false;
      if (!Prijs.capaciteitInFilter(b, f.capaciteit)) return false;
      if (f.installatie === "zelf" && b.installatie !== "zelf") return false;
      if (f.installatie === "installateur" && b.installatie !== "installateur") return false;
      const eis = f.officieel ? ["ja"] : ["ja", "deels"];
      if (f.homey && !eis.includes(driewaardig(b.homey).status)) return false;
      if (f.homeAssistant && !eis.includes(driewaardig(b.home_assistant).status)) return false;
      if (f.dynamisch && !eis.includes(driewaardig(b.dynamisch_contract).status)) return false;
      if (f.noodstroom && !["ja", "deels"].includes(vierwaardig(b.noodstroom).status)) return false;
      if (f.aanbieding && !heeftKorting(b)) return false;
      return true;
    });
  }

  function gesorteerd(lijst) {
    const kopie = [...lijst];
    const prijsVan = vergelijkPrijs;
    // Onbekend, te oud of nergens te koop (zie Prijs.prijsAchteraan) achter de actuele prijzen.
    const sleutel = (b, v) => (v && Number.isFinite(v) ? v : 1e9) + (Prijs.prijsAchteraan(b) ? 1e6 : 0);
    switch (state.sortering) {
      case "prijs-oplopend": kopie.sort((a, b) => sleutel(a, prijsVan(a)) - sleutel(b, prijsVan(b))); break;
      case "totaalprijs": kopie.sort((a, b) => (a.totaalprijs_van_eur || Infinity) - (b.totaalprijs_van_eur || Infinity)); break;
      // Zonder prijs (Infinity) achteraan, niet bovenaan.
      case "prijs-aflopend": kopie.sort((a, b) => (prijsVan(b) === Infinity ? 0 : prijsVan(b)) - (prijsVan(a) === Infinity ? 0 : prijsVan(a))); break;
      case "per-opgeslagen-kwh": kopie.sort((a, b) => sleutel(a, Prijs.prijsPerOpgeslagenKwh(a)) - sleutel(b, Prijs.prijsPerOpgeslagenKwh(b))); break;
      case "cycli": kopie.sort((a, b) => (b.cycli || 0) - (a.cycli || 0)); break;
      case "prijs-per-kwh": kopie.sort((a, b) => sleutel(a, prijsPerKwh(a)) - sleutel(b, prijsPerKwh(b)) || koppelScore(b) - koppelScore(a)); break;
      case "capaciteit": kopie.sort((a, b) => (b.capaciteit_kwh || 0) - (a.capaciteit_kwh || 0)); break;
      case "koppelgemak": kopie.sort((a, b) => (b.koppeling_gemak || 0) - (a.koppeling_gemak || 0)); break;
      case "koppel-score": kopie.sort((a, b) => koppelScore(b) - koppelScore(a) || sleutel(a, prijsPerKwh(a)) - sleutel(b, prijsPerKwh(b))); break;
    }
    return kopie;
  }

  /* ------------------------------------------------------------------
     Rendering: kaarten
     ------------------------------------------------------------------ */

  /* ------------------------------------------------------------------
     Rendering: tabel
     ------------------------------------------------------------------ */

  const tabelKolommen = [
    { key: "model", label: "Model", get: (b) => naamVan(b) },
    { key: "capaciteit", label: "kWh", getal: true, get: (b) => b.capaciteit_kwh || 0 },
    { key: "vermogen", label: "kW", getal: true, get: (b) => b.vermogen_kw || 0 },
    { key: "type", label: "Type", get: (b) => b.type },
    { key: "prijs", label: "Prijs incl. btw", getal: true, get: vergelijkPrijs },
    { key: "totaal", label: "Totaal (indicatie)", getal: true, get: (b) => b.totaalprijs_van_eur || Infinity },
    { key: "perkwh", label: "€/kWh", getal: true, get: (b) => prijsPerKwh(b) || Infinity },
    { key: "opgeslagen", label: "Slijtage", getal: true, get: (b) => Prijs.prijsPerOpgeslagenKwh(b) || Infinity },
    { key: "koppeling", label: "PV-koppeling", get: (b) => b.koppeling_gemak || 0 },
    { key: "slim", label: "Koppel-score", get: (b) => koppelScore(b) },
    { key: "homey", label: "Homey", get: (b) => driewaardig(b.homey).status },
    { key: "ha", label: "Home Assistant", get: (b) => driewaardig(b.home_assistant).status },
    { key: "actie", label: "", get: () => "" },
  ];

  function tabelHtml(lijst) {
    let rijen = [...lijst];
    if (state.tabelSortKolom) {
      const kol = tabelKolommen.find((k) => k.key === state.tabelSortKolom);
      rijen.sort((a, b) => {
        const va = kol.get(a), vb = kol.get(b);
        if (typeof va === "number" && typeof vb === "number") return (va - vb) * state.tabelSortRichting;
        return String(va).localeCompare(String(vb), "nl") * state.tabelSortRichting;
      });
    }
    const checkCel = (v) => {
      const d = driewaardig(v);
      if (d.status === "ja") return `<span class="check-ja">${Iconen.svg("ja")}</span>`;
      if (d.status === "deels") return `<span class="check-deels" title="${escapeHtml(d.tekst)}">~</span>`;
      return `<span class="check-nee">${Iconen.svg("nee")}</span>`;
    };
    return `
    <table class="vergelijk-tabel">
      <thead><tr>${tabelKolommen.map((k) => `<th data-kolom="${k.key}"${k.getal ? ' class="getal"' : ""}>${k.label}${k.key !== "actie" ? ` <span class="sorteer-pijl">${Iconen.svg("chevron")}</span>` : ""}</th>`).join("")}</tr></thead>
      <tbody>
        ${rijen.map((b) => {
          const beste = bestePrijs(b);
          const perKwh = prijsPerKwh(b);
          return `<tr>
            <td><b>${merkHtml(b)}</b><br><a href="batterij/${encodeURIComponent(b.id)}.html">${escapeHtml(b.model)}</a></td>
            <td class="getal"${Prijs.capaciteitToelichting(b) ? ` title="${escapeHtml(Prijs.capaciteitToelichting(b))}"` : ""}>${b.capaciteit_kwh ? String(b.capaciteit_kwh).replace(".", ",") : "?"}</td>
            <td class="getal">${b.vermogen_kw ? String(b.vermogen_kw).replace(".", ",") : "?"}</td>
            <td>${escapeHtml(b.type)}</td>
            <td class="tabel-prijs getal" title="${escapeHtml([b.prijs_omvat, Prijs.prijsToelichting(beste)].filter(Boolean).join(" | "))}">${Prijs.vergelijkPrijs(beste) !== null ? eurFmt.format(Prijs.vergelijkPrijs(beste)) : "n.b."}${heeftKorting(b) ? ' <span class="aanbieding-vlag">deal</span>' : ""}</td>
            <td class="getal" title="${escapeHtml(b.totaalprijs_toelichting || "")}">${totaalprijsTekst(b) || "op aanvraag"}</td>
            <td class="getal"${Prijs.capaciteitToelichting(b) ? ` title="Per kWh: ${escapeHtml(Prijs.capaciteitToelichting(b))}"` : ""}>${perKwh ? eurFmt.format(perKwh) : "n.b."}</td>
            <td class="getal" title="Wat de batterij zelf kost voor elke kWh die je erin opslaat: de prijs gedeeld door het aantal laadcycli maal de capaciteit${b.cycli ? ` (${new Intl.NumberFormat("nl-NL").format(b.cycli)} cycli)` : ""}">${Prijs.prijsPerOpgeslagenKwh(b) !== null ? Kaart.perOpgeslagenKwhTekst(b).replace(" slijtage per kWh", "") : "n.b."}</td>
            <td title="${escapeHtml(b.zonnepanelen_koppeling || "")}">${Kaart.waardering(b.koppeling_gemak, 5)}</td>
            <td title="Punten voor Homey, Home Assistant en dynamisch contract"><b>${koppelScore(b)}/6</b></td>
            <td>${checkCel(b.homey)}</td>
            <td>${checkCel(b.home_assistant)}</td>
            <td>${beste && beste.url ? `<a class="knop" style="padding: var(--ruimte-6) var(--ruimte-10);font-size:var(--tekst-15);" href="${escapeHtml(koopUrl(beste))}" target="_blank" rel="${Kaart.koopRel(beste)}" aria-label="Bekijk de aanbieding van de ${escapeHtml(naamVan(b))}">Bekijk ${Iconen.svg("pijl-rechts")}</a>` : ""}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>${rijen.some((b) => (b.aanbiedingen || []).some((a) => a && a.affiliate_url)) ? `
    <p class="datum-stempel disclosure">${escapeHtml(Kaart.DISCLOSURE)} <a href="over-ons.html#commissie">Uitleg</a></p>` : ""}`;
  }

  /* ------------------------------------------------------------------
     Rendering: vergelijk-modal
     ------------------------------------------------------------------ */

  function vergelijkModalHtml(items) {
    const d3 = (v) => { const d = driewaardig(v); return d.status === "nee" ? `${Iconen.svg("nee")} Nee` : d.status === "deels" ? `${Iconen.svg("deels")} ${escapeHtml(d.tekst)}` : `${Iconen.svg("ja")} ${escapeHtml(d.tekst)}`; };
    const d3w = (v) => { const s = driewaardig(v).status; return s === "nee" ? 0 : s === "deels" ? 1 : 2; };
    const komma = (v) => String(v).replace(".", ",");
    const prijsVan = (b) => { const p = bestePrijs(b); return p ? Prijs.vergelijkPrijs(p) : null; };
    return VergelijkTabel.html(items, {
      kop: (b) => `<b>${escapeHtml(naamVan(b))}</b>`,
      rijen: [
        { label: "Type", toon: (b) => escapeHtml(b.type) },
        { label: "Capaciteit", toon: (b) => (b.capaciteit_kwh ? komma(b.capaciteit_kwh) + " kWh" : "?") + Prijs.capaciteitLabelHtml(b) + (b.uitbreidbaar_tot_kwh ? ` (uitbreidbaar tot ${komma(b.uitbreidbaar_tot_kwh)} kWh)` : ""), waarde: (b) => b.capaciteit_kwh, beter: "hoog" },
        { label: "Vermogen", toon: (b) => (b.vermogen_kw ? komma(b.vermogen_kw) + " kW" : "?"), waarde: (b) => b.vermogen_kw, beter: "hoog" },
        { label: "Beste prijs incl. btw", toon: (b) => {
          const p = bestePrijs(b);
          if (!p) return "n.b.";
          const toelichting = Prijs.prijsToelichting(p);
          return `<b>${eurFmt.format(Prijs.vergelijkPrijs(p))}</b> bij ${escapeHtml(p.winkel || "")}${toelichting ? `<br><small>${escapeHtml(toelichting)}</small>` : ""}`;
        }, waarde: prijsVan, beter: "laag" },
        { label: "Compleet gebruiksklaar (indicatie)", toon: (b) => `${totaalprijsTekst(b) || "op aanvraag"}<br><small>${escapeHtml(b.totaalprijs_toelichting || "")}</small>` },
        { label: "Prijs per kWh", toon: (b) => { const p = prijsPerKwh(b); const t = Prijs.capaciteitToelichting(b); return (p ? eurFmt.format(p) : "n.b.") + (t ? `<br><small>${escapeHtml(t)}</small>` : ""); }, waarde: (b) => prijsPerKwh(b) || null, beter: "laag" },
        { label: "Prijs dekt", toon: (b) => `<small>${escapeHtml(b.prijs_omvat || "")}</small>` },
        { label: "Installatie", toon: (b) => (b.installatie === "zelf" ? "Zelf (stopcontact)" : "Installateur vereist") },
        { label: "Koppeling zonnepanelen", toon: (b) => `<span class="sterren" style="color:var(--kleur-accent)">${sterren(b.koppeling_gemak)}</span><br><small>${escapeHtml(b.zonnepanelen_koppeling || "")}</small>`, waarde: (b) => b.koppeling_gemak, beter: "hoog" },
        { label: "Koppel-score", toon: (b) => `<b>${koppelScore(b)}/6</b>`, waarde: (b) => koppelScore(b), beter: "hoog" },
        { label: "Homey", toon: (b) => d3(b.homey), waarde: (b) => d3w(b.homey), beter: "hoog" },
        { label: "Home Assistant", toon: (b) => d3(b.home_assistant), waarde: (b) => d3w(b.home_assistant), beter: "hoog" },
        { label: "Dynamisch contract", toon: (b) => d3(b.dynamisch_contract), waarde: (b) => d3w(b.dynamisch_contract), beter: "hoog" },
        { label: "Beschermingsgraad (IP)", toon: (b) => b.ip_klasse ? `${escapeHtml(b.ip_klasse)}${b.buiten_toelichting ? `<br><small>${escapeHtml(b.buiten_toelichting)}</small>` : ""}` : "?" },
        { label: "Garantie", toon: (b) => (b.garantie_jaar ? b.garantie_jaar + " jaar" : "?"), waarde: (b) => b.garantie_jaar || null, beter: "hoog" },
        { label: "Rendement heen en terug", toon: (b) => Kaart.rendementHtml(b) || "geen opgave gevonden" },
      ],
      voet: (b) => { const p = bestePrijs(b); return p && p.url ? `<a class="knop" href="${escapeHtml(koopUrl(p))}" target="_blank" rel="${Kaart.koopRel(p)}">Bekijk aanbieding ${Iconen.svg("pijl-rechts")}</a>` : ""; },
    });
  }

  /* ------------------------------------------------------------------
     Hoofd-render
     ------------------------------------------------------------------ */

  /* "Alleen officiële ondersteuning" is geen filter maar een verscherping van
     de drie koppelvinkjes: het verandert "ja of deels" in "alleen ja". Staat
     er geen van die drie aan, dan doet hij niets - de teller ging van 41 naar
     41. Eerst stond hij er dan grijs; nu verschijnt hij pas als er iets te
     verscherpen is, ingesprongen onder de vinkjes waar hij bij hoort. */
  function officieelBijwerken() {
    const knop = el("checkOfficieel");
    if (!knop) return;
    const f = state.filters;
    const bruikbaar = f.homey || f.homeAssistant || f.dynamisch;
    // Zonder een koppelvinkje doet hij niets, dus dan staat hij er ook niet.
    const label = knop.closest("label");
    if (label) label.hidden = !bruikbaar;
    if (!bruikbaar && knop.checked) { knop.checked = false; state.filters.officieel = false; }
  }


  /* Waarop staat deze lijst gesorteerd?

     De standaardvolgorde is prijs per eenheid, maar het bedrag dat groot en
     vet op de regel staat is de winkelprijs. De kolom Prijs leest daardoor
     1.869 - 1.948 - 1.250 - 1.950, onder een nummering die bij 1 begint: dat
     ziet eruit als een kapotte sortering totdat je doorhebt dat er op het
     kleine grijze getal eronder geordend wordt. Eén zin lost dat op, en hij
     blijft vanzelf kloppen omdat hij het gekozen menu-item overneemt. */
  function sorteerNoot() {
    const keuze = el("sorteer");
    const tekst = keuze && keuze.options[keuze.selectedIndex] && keuze.options[keuze.selectedIndex].text;
    if (!tekst) return "";
    return `, gesorteerd op ${tekst.charAt(0).toLowerCase()}${tekst.slice(1)}`;
  }


  /* Hoeveel filters er aan staan, onderaan het paneel, met het wissen erbij
     alleen als er iets te wissen is. Geteld uit het paneel zelf, zodat een
     nieuw vinkje vanzelf meetelt. */
  function actieveFiltersBijwerken() {
    const balk = el("filterbalk");
    if (!balk) return;
    const zoek = el("zoekVeld");
    const n = [...balk.querySelectorAll("select")].filter((s) => s.value !== "alle").length
      + [...balk.querySelectorAll('input[type="checkbox"]')].filter((c) => c.checked && !c.closest("[hidden]")).length
      + (zoek && zoek.value.trim() ? 1 : 0);
    const tekst = el("filterActief");
    if (tekst) tekst.textContent = n === 0 ? "Geen filters actief" : n === 1 ? "1 filter actief" : `${n} filters actief`;
    const wis = el("resetFilters");
    if (wis) wis.hidden = n === 0;
  }

  function render() {
    actieveFiltersBijwerken();
    syncUrl();
    const lijst = gesorteerd(gefilterd());
    el("resultatenTelling").textContent =
      `${lijst.length} van ${state.batterijen.length} thuisbatterijen` + sorteerNoot();

    const doel = el("resultaten");
    if (!lijst.length) {
      doel.innerHTML = '<div class="leeg-melding">Geen batterijen gevonden met deze filters. Probeer een filter uit te zetten, of zoek in de uitleg met het vergrootglas bovenaan.</div>';
    } else if (state.weergave === "lijst") {
      doel.innerHTML = Kaart.lijstHtml(lijst, { capaciteitFilter: state.filters.capaciteit, snel: true, alles: state.alles, selectie: state.vergelijkSelectie, verbruik: state.verbruik, groepeer: state.sortering === "koppel-score", maatKeuze: state.maatKeuze });
    } else if (state.weergave === "kaarten") {
      doel.innerHTML = `<div class="kaarten-grid${!state.alles && lijst.length > 12 ? " ingeklapt" : ""}">${lijst.map(kaartHtml).join("")}</div>`
        + (!state.alles && lijst.length > 12 ? `<button type="button" class="toon-alle" data-toon-alle>Toon alle ${lijst.length} thuisbatterijen</button>` : "");
    } else {
      doel.innerHTML = `<div class="tabel-wrap">${tabelHtml(lijst)}</div>`;
    }

    balkBijwerken();
  }

  // De inhoud van het vergelijkvenster voor de huidige keuze.
  function vulVenster() {
    const items = state.batterijen.filter((b) => state.vergelijkSelectie.includes(b.id));
    el("vergelijkModalInhoud").innerHTML = vergelijkModalHtml(items);
    VergelijkTabel.koppel(el("vergelijkModalInhoud"), { titel: `Vergelijking van ${items.length} batterijen`, tekst: items.map((x) => `${x.merk} ${x.model}`).join(" vs "), url: `${location.origin}/v/${items.map((x) => x.id).join("~")}` });
  }

  /* Alleen de balk en de adresregel. Een vinkje aantikken bouwde eerst de
     hele lijst opnieuw op: 140 tot 290 ms op een trage telefoon, voor een
     wijziging die de browser zelf al had getoond. */
  function balkBijwerken() {
    // Vergelijk-balk (+ ruimte onderaan de pagina zodat de footer bereikbaar blijft)
    const balk = el("vergelijkBalk");
    if (state.vergelijkSelectie.length >= 1) {
      // Al bij het eerste vinkje: zo zie je dat het gelukt is en wat de
      // volgende stap is. "Vergelijk nu" werkt pas vanaf twee.
      const n = state.vergelijkSelectie.length;
      balk.classList.add("zichtbaar");
      document.body.classList.add("vergelijkbalk-actief");
      el("vergelijkBalkTekst").textContent = n === 1 ? "1 gekozen, kies er nog één" : `${n} batterijen geselecteerd`;
      el("openVergelijk").disabled = n < 2;
    } else {
      balk.classList.remove("zichtbaar");
      document.body.classList.remove("vergelijkbalk-actief");
    }
    VergelijkTabel.voorbereid(el("vergelijkModal"), state.vergelijkSelectie.length >= 2 ? state.vergelijkSelectie.join("~") : "", vulVenster);
  }


  /* Het jaarverbruik boven de lijst. Eén veld dat de dagmaat van alle 41
     regels tegelijk verschuift, en dat onthouden wordt, zodat je het op een
     productpagina niet opnieuw hoeft in te vullen. De tekst ernaast zegt wat
     het getal betekent, want "2.900" alleen zegt niemand iets. */
  function zetVerbruik(waarde, opnieuwTekenen) {
    state.verbruik = Dagmaat.schrijf(waarde);
    const veld = el("verbruikVeld");
    if (veld && String(veld.value) !== String(state.verbruik)) veld.value = state.verbruik;
    const noot = el("verbruikNoot");
    if (noot) {
      const dag = Dagmaat.dagbehoefteVan(state.verbruik).toFixed(1).replace(".", ",");
      noot.textContent = state.verbruik === Dagmaat.VERBRUIK_STANDAARD
        ? `gemiddeld huishouden, ${dag} kWh buiten de zonuren`
        : `${dag} kWh buiten de zonuren, en dat is de baan achter elke capaciteit`;
    }
    if (opnieuwTekenen) render();
  }

  /* De aansluitknoppen boven de lijst en de keuzelijst in het filterpaneel
     sturen hetzelfde filter aan. Ze moeten elkaar dus volgen, anders staat er
     ergens een keuze die niet meer klopt met wat je ziet. Eén functie zet
     beide gelijk aan de state; wie er ook aan draait, hier komen ze samen. */
  function zetAansluiting(waarde) {
    state.filters.installatie = waarde;
    const lijst = el("filterInstallatie");
    if (lijst) lijst.value = waarde;
    document.querySelectorAll(".aansluit-knop").forEach((knop) => {
      const aan = knop.dataset.installatie === waarde;
      knop.classList.toggle("actief", aan);
      knop.setAttribute("aria-pressed", aan ? "true" : "false");
    });
  }

  /* ------------------------------------------------------------------
     Events
     ------------------------------------------------------------------ */

  function koppelEvents() {
    const verbruikVeld = el("verbruikVeld");
    if (verbruikVeld) {
      verbruikVeld.addEventListener("change", () => zetVerbruik(verbruikVeld.value, true));
      verbruikVeld.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); verbruikVeld.blur(); }
      });
    }

    // De keuzelijst "Wie sluit hem aan" is uit het filterpaneel gehaald: de
    // knoppen boven de lijst deden hetzelfde, en twee bedieningen voor één
    // filter is er één te veel. Wie hem terugzet, hoeft hier niets te doen.
    ["filterType", "filterCapaciteit", "filterInstallatie", "filterMerk", "filterFase"].forEach((id) => {
      if (!el(id)) return;
      el(id).addEventListener("change", (e) => {
        const map = { filterType: "type", filterCapaciteit: "capaciteit", filterInstallatie: "installatie", filterMerk: "merk", filterFase: "fase" };
        if (map[id] === "installatie") zetAansluiting(e.target.value);
        else state.filters[map[id]] = e.target.value;
        render();
      });
    });

    [["checkHomey", "homey"], ["checkHA", "homeAssistant"], ["checkDynamisch", "dynamisch"], ["checkOfficieel", "officieel"], ["checkNoodstroom", "noodstroom"], ["checkAanbieding", "aanbieding"]].forEach(([id, key]) => {
      el(id).addEventListener("change", (e) => { state.filters[key] = e.target.checked; officieelBijwerken(); render(); });
    });

    document.querySelectorAll(".aansluit-knop").forEach((knop) => {
      knop.addEventListener("click", () => { zetAansluiting(knop.dataset.installatie); render(); });
    });

    el("sorteer").addEventListener("change", (e) => { state.sortering = e.target.value; render(); });
    // "Toon alle": de lijst blijft daarna open, ook bij een andere sortering.
    el("resultaten").addEventListener("click", (e) => {
      if (!e.target.closest("[data-toon-alle]")) return;
      state.alles = true;
      render();
    });

    const zoekVeld = el("zoekVeld");
    if (zoekVeld) {
      zoekVeld.addEventListener("input", (e) => { state.filters.zoek = e.target.value; render(); });
      // Enter mag de pagina niet herladen; er is niets te versturen
      zoekVeld.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
    }

    // Mobiel: filters in- en uitklappen
    const filterToggle = el("filterToggle");
    if (filterToggle) {
      filterToggle.addEventListener("click", () => {
        const balk = el("filterbalk");
        const ingeklapt = balk.classList.toggle("ingeklapt");
        filterToggle.innerHTML = `${Iconen.svg("filter")} Filters ${Iconen.svg("chevron", { klasse: ingeklapt ? "" : "gedraaid" })}`;
      });
    }

    el("resetFilters").addEventListener("click", () => {
      state.filters = { zoek: "", type: "alle", capaciteit: "alle", installatie: "alle", merk: "alle", fase: "alle", homey: false, homeAssistant: false, dynamisch: false, officieel: false, noodstroom: false, aanbieding: false };
      el("zoekVeld").value = "";
      el("filterType").value = "alle"; el("filterCapaciteit").value = "alle";
      zetAansluiting("alle"); el("filterMerk").value = "alle";
      if (el("filterFase")) el("filterFase").value = "alle";
      ["checkHomey", "checkHA", "checkDynamisch", "checkOfficieel", "checkNoodstroom", "checkAanbieding"].forEach((id) => { el(id).checked = false; });
      officieelBijwerken();
      render();
    });

    for (const [id, naam] of [["knopLijst", "lijst"], ["knopKaarten", "kaarten"], ["knopTabel", "tabel"]]) {
      const knop = el(id);
      if (!knop) continue;
      knop.addEventListener("click", () => {
        state.weergave = naam;
        for (const ander of ["knopLijst", "knopKaarten", "knopTabel"]) {
          if (el(ander)) el(ander).classList.toggle("actief", ander === id);
        }
        render();
      });
    }

    // Gedelegeerde events voor dynamische content
    el("resultaten").addEventListener("click", (e) => {
      // Tik op een info-badge (zoals "~ Home Assistant"): opent de details en
      // springt naar de bijbehorende uitleg, die even oplicht zodat er altijd
      // zichtbaar iets gebeurt (ook als de details al open stonden).
      const badge = e.target.closest(".kaart-badges .badge");
      if (badge) {
        const kaart = badge.closest(".batterij-kaart");
        const details = kaart && kaart.querySelector(".kaart-details");
        const knop = kaart && kaart.querySelector(".details-toggle");
        if (!details) return;
        if (details.hidden) {
          details.hidden = false;
          if (knop) knop.textContent = "Verberg details";
        }
        const label = badge.dataset.uitleg || "";
        let doel = null;
        details.querySelectorAll("dt").forEach((dt) => {
          if (!doel && label && dt.textContent.trim().startsWith(label)) doel = dt;
        });
        details.classList.remove("uitgelicht");
        details.querySelectorAll(".uitgelicht").forEach((el2) => el2.classList.remove("uitgelicht"));
        const uitgelicht = doel ? [doel, doel.nextElementSibling] : [details];
        uitgelicht.forEach((el2) => {
          if (!el2) return;
          void el2.offsetWidth; // herstart de animatie bij een tweede tik
          el2.classList.add("uitgelicht");
        });
        (doel || details).scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      const toggle = e.target.closest(".details-toggle");
      if (toggle) {
        const details = document.querySelector(`[data-details="${toggle.dataset.id}"]`);
        if (details) {
          details.hidden = !details.hidden;
          toggle.textContent = details.hidden ? "Meer details" : "Verberg details";
        }
        return;
      }
      const th = e.target.closest("th[data-kolom]");
      if (th && th.dataset.kolom !== "actie") {
        if (state.tabelSortKolom === th.dataset.kolom) state.tabelSortRichting *= -1;
        else { state.tabelSortKolom = th.dataset.kolom; state.tabelSortRichting = 1; }
        render();
      }
    });

    el("resultaten").addEventListener("change", (e) => {
      // Een andere maat gekozen: de regel opnieuw opbouwen met de prijs van die
      // maat, en de focus terug op dezelfde keuzelijst (anders springt hij
      // voor wie met het toetsenbord werkt terug naar het begin van de pagina).
      const maat = e.target.closest(".maat-select");
      if (maat) {
        state.maatKeuze[maat.dataset.id] = Number(maat.value);
        render();
        const terug = document.querySelector(`.maat-select[data-id="${CSS.escape(maat.dataset.id)}"]`);
        if (terug) terug.focus();
        return;
      }
      const check = e.target.closest(".vergelijk-check");
      if (!check) return;
      const id = check.dataset.id;
      if (check.checked) {
        if (state.vergelijkSelectie.length >= 4) {
          check.checked = false;
          // Niet-blokkerende melding via de vergelijk-balk in plaats van alert()
          const tekst = el("vergelijkBalkTekst");
          const oud = tekst.textContent;
          tekst.textContent = "Maximaal 4 batterijen tegelijk; haal er eerst één weg.";
          setTimeout(() => { tekst.textContent = oud; }, 2500);
          return;
        }
        state.vergelijkSelectie.push(id);
      } else {
        state.vergelijkSelectie = state.vergelijkSelectie.filter((x) => x !== id);
      }
      syncUrl();
      balkBijwerken();
    });

    el("openVergelijk").addEventListener("click", () => VergelijkTabel.open(el("vergelijkModal"), state.vergelijkSelectie.join("~"), vulVenster));

    el("wisVergelijk").addEventListener("click", () => { state.vergelijkSelectie = []; render(); });
    el("sluitModal").addEventListener("click", () => VergelijkTabel.sluit(el("vergelijkModal")));
    el("vergelijkModal").addEventListener("click", (e) => { if (e.target === el("vergelijkModal")) VergelijkTabel.sluit(el("vergelijkModal")); });
  }

  /* ------------------------------------------------------------------
     Init
     ------------------------------------------------------------------ */

  async function init() {
    try {
      // Het prijsverloop voor de lijntjes in de lijst. Ontbreekt het, dan
      // staat er gewoon geen lijntje; de lijst zelf hangt er niet van af.
      const verloop = fetch("data/prijsverloop.json", { cache: "no-cache" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d && window.PrijsGrafiek) window.PrijsGrafiek.laad(d); })
        .catch(() => {});
      const res = await fetch("data/site/batterijen.json", { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      state.batterijen = data.batterijen || [];
      state.meta = data;
      Kaart.zetWinkels(data.winkels);

      if (data.laatst_bijgewerkt) {
        el("updateDatum").textContent = datumNL(data.laatst_bijgewerkt);
      }
      const teller = el("tellerBatterijen");
      if (teller) teller.textContent = state.batterijen.length;

      // Merkenfilter vullen
      const merken = [...new Set(state.batterijen.map((b) => b.merk))].sort((a, b) => a.localeCompare(b, "nl"));
      el("filterMerk").innerHTML = '<option value="alle">Alle merken</option>' + merken.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");

      koppelEvents();
      leesUrl(); // na het vullen van het merkenfilter, zodat ?merk=... aankomt
      officieelBijwerken(); // na leesUrl: een gedeelde link kan ?homey=1 meebrengen
      await verloop;
      render();
    } catch (err) {
      el("resultaten").innerHTML = '<div class="leeg-melding">De batterijgegevens konden niet worden geladen. Vernieuw de pagina of probeer het later opnieuw.</div>';
      console.error("Fout bij laden batterijen.json:", err);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
