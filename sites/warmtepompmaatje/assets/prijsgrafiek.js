/* ==========================================================================
   Prijsgrafiek: het verloop van de laagste winkelprijs.

   Twee vormen uit dezelfde gegevens (data/prijsverloop.json):
   - regelGrafiek(id): 30 dagen in een eigen kolom van de lijst;
   - grafiekHtml(id): een grote grafiek op de productpagina, met de laagste
     en hoogste prijs, wanneer die golden, en een tabel met de wijzigingen;
   - winkelTabel(id, rijen): per winkel de prijs nu en wanneer die is
     gecontroleerd, ook voor een winkel die het artikel niet meer heeft.

   Het lijntje is een trapje en geen vloeiende lijn. Een prijs springt: hij
   staat drie weken op 1.199 en dan ineens op 1.099. Een lijn die daartussen
   schuin loopt, toont prijzen die nooit bestonden.

   Een gat (geen winkel met een prijs die dag) is een onderbreking in de lijn,
   niet een val naar nul en ook niet doortrekken van de vorige prijs.

   Werkt in de browser (window.PrijsGrafiek) en in Node (require), zodat de
   generator dezelfde grafiek in de statische pagina zet.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PrijsGrafiek = factory();
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  const DAG = 86400000;
  const dagNr = (d) => Math.floor(Date.parse(`${d}T12:00:00Z`) / DAG);
  const datumVan = (n) => new Date(n * DAG).toISOString().slice(0, 10);
  const eur = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  // Eén opmaker per vorm, en per datum het antwoord onthouden. Met
  // toLocaleDateString per aanroep kostte een lijst van vijftig regels bij
  // elk filter een merkbaar deel van de reactietijd: dezelfde dertig datums,
  // telkens opnieuw opgemaakt.
  const fmtKort = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" });
  const fmtLang = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const onthoud = (fmt) => { const m = new Map(); return (d) => { let w = m.get(d); if (w === undefined) { w = fmt.format(new Date(`${d}T12:00:00Z`)); m.set(d, w); } return w; }; };
  const datumKort = onthoud(fmtKort);
  const fmtDagMaand = onthoud(new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", timeZone: "UTC" }));
  const datumLang = onthoud(fmtLang);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  let verloop = {};
  let perWinkel = {};
  let tot = null;

  /** De inhoud van data/prijsverloop.json. Zonder dat bestand tonen alle functies niets. */
  function laad(data) {
    verloop = (data && data.producten) || {};
    perWinkel = (data && data.winkels) || {};
    tot = (data && data.bijgewerkt) || null;
  }

  /**
   * De reeks als dagwaarden: [datum, prijs] voor elke dag van het venster.
   * prijs is een getal, null (die dag geen winkelprijs) of undefined (nog
   * niet gemeten). Het venster begint niet vóór de eerste meting.
   */
  function dagen(id, aantal) {
    return dagenVan(verloop[id], aantal);
  }

  /** Hetzelfde voor een losse reeks wijzigingspunten, zoals die van één winkel. */
  function dagenVan(reeks, aantal) {
    if (!reeks || !reeks.length || !tot) return [];
    const eind = dagNr(tot);
    const begin = Math.max(eind - aantal + 1, dagNr(reeks[0][0]));
    const uit = [];
    let j = 0;
    let huidig;
    for (let n = dagNr(reeks[0][0]); n <= eind; n++) {
      const d = datumVan(n);
      while (j < reeks.length && reeks[j][0] <= d) huidig = reeks[j++][1];
      if (n >= begin) uit.push([d, huidig]);
    }
    return uit;
  }

  /** Nu, laagste en hoogste in het venster, met de eerste datum waarop ze golden. */
  function samenvatting(lijst) {
    const met = lijst.filter(([, p]) => typeof p === "number");
    if (!met.length) return null;
    let laag = met[0], hoog = met[0];
    for (const p of met) {
      if (p[1] < laag[1]) laag = p;
      if (p[1] > hoog[1]) hoog = p;
    }
    const laatste = lijst[lijst.length - 1];
    return {
      nu: typeof laatste[1] === "number" ? laatste[1] : null,
      laagste: laag[1], laagsteDatum: laag[0],
      hoogste: hoog[1], hoogsteDatum: hoog[0],
      begin: lijst[0][0], eind: laatste[0],
      metingen: met.length,
    };
  }

  /* ------------------------------------------------------------------
     Dealcheck: is de prijs van vandaag een echte korting?

     Rond Black Friday zet bijna elke winkel een doorgestreepte "van"-prijs
     naast het bedrag. Die van-prijs is meestal een adviesprijs die niemand
     betaalde, of een prijs die een week eerder is opgehoogd. Daarom kijkt
     deze toets niet naar wat de winkel zegt, maar naar wat wij zelf gemeten
     hebben, met de regel die de wet (de Omnibus-richtlijn, art. 6a van de
     Prijsaanduidingsrichtlijn) aan winkels oplegt: een korting telt alleen
     ten opzichte van de laagste prijs van de 30 dagen vóór de verlaging.

     Wat de toets geeft (soort):
       "laagste"        lager dan de laagste prijs van de 30 dagen ervoor én
                        de laagste prijs sinds we het model volgen;
       "daling"         lager dan de laagste prijs van de 30 dagen ervoor;
       "boven"          duurder dan de laagste prijs van de 30 dagen ervoor;
       "normaal"        rond die laagste prijs;
       "te-kort"        te weinig metingen in die 30 dagen om iets te zeggen;
       "niet-te-koop"   vandaag bij geen winkel een prijs.

     Een daling van minder dan DREMPEL procent telt als normaal: vijf euro op
     een batterij van 1.800 euro is ruis, geen deal.

     Schijnkorting staat hier bewust niet tussen. Die gaat over wat één
     winkel doet (eerst ophogen, dan "afprijzen"), en de reeks hierboven is
     de laagste prijs over alle winkels samen. Daarin leek een nieuwe,
     goedkopere winkel op een schijnkorting: Voltbaas kreeg dat label bij de
     HYXi Halo op de dag dat de winkel erbij kwam. Schijnkorting wordt nu per
     winkel getoetst (schijnkortingen hieronder) en staat als label bij die
     winkel in de winkeltabel.
     ------------------------------------------------------------------ */
  const DREMPEL = 2;
  const REF_DAGEN = 30;
  const MIN_METINGEN = 14;

  function dealcheck(id) {
    const lijst = dagen(id, 400);
    if (!lijst.length) return null;
    const nu = lijst[lijst.length - 1][1];
    const gevolgdSinds = lijst[0][0];
    if (typeof nu !== "number") return { soort: "niet-te-koop", nu: null, gevolgdSinds };
    // Sinds wanneer de prijs van vandaag geldt.
    let i = lijst.length - 1;
    while (i > 0 && lijst[i - 1][1] === nu) i--;
    const sinds = lijst[i][0];
    const ervoor = lijst.slice(Math.max(0, i - REF_DAGEN), i).map(([, p]) => p).filter((p) => typeof p === "number");
    const basis = { nu, sinds, gevolgdSinds };
    // Sinds de eerste meting niet veranderd: dan is dit gewoon de prijs.
    if (i === 0) {
      if (lijst.length < MIN_METINGEN) return Object.assign(basis, { soort: "te-kort" });
      return Object.assign(basis, { soort: "normaal", ref: nu, procent: 0, vorige: null, laagsteEerder: nu });
    }
    if (ervoor.length < MIN_METINGEN) return Object.assign(basis, { soort: "te-kort" });
    const ref = Math.min(...ervoor);
    const eerder = lijst.slice(0, i).map(([, p]) => p).filter((p) => typeof p === "number");
    const laagsteEerder = Math.min(...eerder);
    const vorige = typeof lijst[i - 1][1] === "number" ? lijst[i - 1][1] : null;
    const procent = Math.round(((ref - nu) / ref) * 1000) / 10;
    Object.assign(basis, { ref, procent, vorige, laagsteEerder });
    if (procent >= DREMPEL) return Object.assign(basis, { soort: nu < laagsteEerder ? "laagste" : "daling" });
    if (procent <= -DREMPEL) return Object.assign(basis, { soort: "boven" });
    return Object.assign(basis, { soort: "normaal" });
  }

  /* Schijnkorting per winkel: de winkel vraagt nu minder dan de dag voor
     zijn laatste prijswijziging, maar niet minder dan zijn eigen laagste
     prijs van de 30 dagen daarvoor. Eerst omhoog, dan "in de aanbieding".
     Dezelfde 30-dagenregel als de dealcheck, met dezelfde eis van minstens
     MIN_METINGEN gemeten dagen. Alleen als de verlaging in de laatste
     REF_DAGEN dagen was: een prijs die al twee maanden zo staat, is geen
     actie meer maar gewoon de prijs. Geeft per winkel { winkel, nu, vorige,
     ref, sinds }, alleen voor winkels die het nu doen. */
  function schijnkortingen(id) {
    const uit = [];
    for (const [winkel, reeks] of Object.entries(perWinkel[id] || {})) {
      const lijst = dagenVan(reeks, 400);
      if (!lijst.length) continue;
      const nu = lijst[lijst.length - 1][1];
      if (typeof nu !== "number") continue;
      let i = lijst.length - 1;
      while (i > 0 && lijst[i - 1][1] === nu) i--;
      if (i === 0 || lijst.length - 1 - i >= REF_DAGEN) continue;
      const vorige = lijst[i - 1][1];
      if (typeof vorige !== "number" || vorige <= nu) continue;
      const ervoor = lijst.slice(Math.max(0, i - REF_DAGEN), i).map(([, p]) => p).filter((p) => typeof p === "number");
      if (ervoor.length < MIN_METINGEN) continue;
      const ref = Math.min(...ervoor);
      if (ref <= nu) uit.push({ winkel, nu, vorige, ref, sinds: lijst[i][0] });
    }
    return uit;
  }

  /** De uitkomst van de dealcheck in één zin, of "" als er niets te zeggen is. */
  function dealZin(d) {
    if (!d) return "";
    const e = (n) => eur.format(n);
    switch (d.soort) {
      case "laagste": return `${e(d.nu)} is de laagste prijs die ik sinds ${datumLang(d.gevolgdSinds)} zag, ${nlProcent(d.procent)} onder de laagste prijs van de 30 dagen hiervoor (${e(d.ref)}).`;
      case "daling": return `${e(d.nu)} ligt ${nlProcent(d.procent)} onder de laagste prijs van de 30 dagen hiervoor (${e(d.ref)}).`;
      case "boven": return `Nu ${nlProcent(-d.procent)} duurder dan de laagste prijs van de 30 dagen hiervoor (${e(d.ref)}). Wachten kan lonen.`;
      case "normaal": return `${e(d.nu)} ligt rond de laagste prijs van de 30 dagen hiervoor (${e(d.ref)}).`;
      case "te-kort": return `Ik volg deze prijs sinds ${datumLang(d.gevolgdSinds)}, te kort om te zeggen of ${e(d.nu)} een korting is.`;
      default: return "";
    }
  }
  const nlProcent = (n) => `${n.toLocaleString("nl-NL", { maximumFractionDigits: 1 })}%`;
  const vorigeDag = (d) => datumVan(dagNr(d) - 1);

  /** De dealcheck als blokje boven de grote grafiek. */
  function dealHtml(id, opties) {
    const uitleg = (opties && opties.uitlegUrl) || "";
    const d = dealcheck(id);
    const zin = dealZin(d);
    if (!zin) return "";
    const kop = { laagste: "Echte korting", daling: "Echte korting", boven: "Duurder dan normaal", normaal: "Geen korting", "te-kort": "Nog te kort gevolgd" }[d.soort];
    return `<p class="pg-deal pg-deal-${d.soort}"><b>${esc(kop)}</b> ${esc(zin)} ${uitleg ? `<a href="${esc(uitleg)}" class="pg-deal-hoe">Hoe ik dit toets</a>` : ""}</p>`;
  }

  /* Een trap door de dagwaarden. Elke getekende dag krijgt een breedte van
     één stap; een gat verbreekt het pad. */
  function trapPad(lijst, x, y) {
    let d = "", vorige = null;
    const sluit = (i) => { if (vorige !== null) d += `H${x(i).toFixed(1)}`; };
    lijst.forEach(([, p], i) => {
      if (typeof p !== "number") { sluit(i); vorige = null; return; }
      if (vorige === null) d += `M${x(i).toFixed(1)} ${y(p).toFixed(1)}`;
      else if (vorige !== p) d += `H${x(i).toFixed(1)}V${y(p).toFixed(1)}`;
      vorige = p;
    });
    sluit(lijst.length);
    return d;
  }

  /** De grafiek in de lijst: 30 dagen, in een eigen kolom per regel.

      Eerst stond hier een lijntje van 64 pixels onder het bedrag. Dat las als
      een tweede onderstreping, en bij een prijs die een maand gelijk bleef
      zag je helemaal niets. Nu een eigen kolom, zoals in de schets van de
      maker: de lijn over de volle breedte, een punt bij de laagste prijs en
      bij vandaag, en eronder in woorden wat de lijn zegt.

      Dezelfde opbouw als de grote grafiek: de lijn in een SVG die meerekt, de
      punten als HTML erover, zodat ze rond blijven bij elke kolombreedte. */
  function regelGrafiek(id, opties) {
    const o = Object.assign({ dagen: 30 }, opties);
    const lijst = dagen(id, o.dagen);
    const s = samenvatting(lijst);
    // Onder een week aan metingen zegt een lijn niets.
    if (!s || s.metingen < 7) {
      return `<span class="rg-leeg">${s ? "nog te kort gevolgd" : "geen winkelprijs gevolgd"}</span>`;
    }
    const n = lijst.length;
    const gelijk = s.hoogste === s.laagste;
    const bereik = gelijk ? 1 : s.hoogste - s.laagste;
    // Ruimte boven en onder, zodat een punt op de rand niet half wegvalt.
    const x = (i) => (i / n) * 1000;
    const y = (p) => (gelijk ? 50 : 12 + (1 - (p - s.laagste) / bereik) * 76);
    const pct = (v, max) => `${((v / max) * 100).toFixed(2)}%`;
    const laatsteI = lijst.map(([, p]) => typeof p === "number").lastIndexOf(true);
    const beginP = lijst.find(([, p]) => typeof p === "number")[1];
    const eindP = lijst[laatsteI][1];
    const laagI = lijst.findIndex(([, p]) => p === s.laagste);
    const punt = (px, py, klasse) => `<span class="rg-punt${klasse ? ` ${klasse}` : ""}" style="left:${pct(px, 1000)};top:${pct(py, 100)}"></span>`;

    const onder = s.nu === null ? "nu niet te koop"
      : gelijk ? `gelijk in ${o.dagen} dagen`
      : `laagste ${eur.format(s.laagste)}`;
    const tekst = (gelijk
      ? `Prijsverloop ${o.dagen} dagen: gelijk gebleven op ${eur.format(s.laagste)}`
      : `Prijsverloop ${o.dagen} dagen: van ${eur.format(beginP)} naar ${eur.format(eindP)}, laagste ${eur.format(s.laagste)} op ${datumLang(s.laagsteDatum)}`) +
      (s.nu === null ? ", nu bij geen winkel te koop" : "");
    return `<div class="rg" role="img" aria-label="${esc(tekst)}" title="${esc(tekst)}">` +
      `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path class="rg-lijn" d="${trapPad(lijst, x, y)}"/></svg>` +
      (gelijk ? "" : punt(x(laagI) + 500 / n, y(s.laagste))) +
      (s.nu !== null ? punt(x(laatsteI + 1), y(eindP), "rg-nu") : "") +
      `</div><span class="rg-onder" aria-hidden="true">${esc(onder)}</span>`;
  }

  /* Ronde stappen voor de prijsas: 1, 2 of 5 maal een macht van tien. */
  function mooieStap(ruw) {
    const macht = Math.pow(10, Math.floor(Math.log10(ruw)));
    const f = ruw / macht;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * macht;
  }

  /** De grote grafiek voor de productpagina, of "" als er niets te tonen is.

      De lijnen staan in een SVG die met de breedte meerekt; de tekst en de
      punten staan er als gewone HTML overheen. Een SVG met tekst erin schaalt
      die tekst mee, en dan is een label dat op een laptop goed leest op een
      telefoon zes pixels hoog. */
  function grafiekHtml(id, opties) {
    const o = Object.assign({ dagen: 90, naam: "dit model" }, opties);
    const lijst = dagen(id, o.dagen);
    const s = samenvatting(lijst);
    if (!s) return "";

    let laag = s.laagste, hoog = s.hoogste;
    if (laag === hoog) { laag *= 0.95; hoog *= 1.05; }
    // Ruimte onder de laagste prijs, want daar komt het label "laagste" te staan.
    laag -= (hoog - laag) * 0.25;
    const stap = mooieStap((hoog - laag) / 3);
    const yMin = Math.max(0, Math.floor(laag / stap) * stap), yMax = Math.ceil(hoog / stap) * stap;
    const n = lijst.length;
    // Plotcoördinaten: x van 0 tot 1000, y van 0 (boven) tot 100 (onder).
    const x = (i) => (i / n) * 1000;
    const y = (p) => (1 - (p - yMin) / (yMax - yMin)) * 100;
    const pct = (v, max) => `${((v / max) * 100).toFixed(2)}%`;

    const rasters = [], yLabels = [];
    for (let v = yMin; v <= yMax + 1e-9; v += stap) {
      rasters.push(`<line x1="0" x2="1000" y1="${y(v).toFixed(2)}" y2="${y(v).toFixed(2)}"/>`);
      yLabels.push(`<span class="pg-y" style="top:${pct(y(v), 100)}">${esc(eur.format(v))}</span>`);
    }
    const midden = Math.floor((n - 1) / 2);
    const xLabels = [[0, "begin"], [midden, "midden"], [n - 1, "eind"]]
      .filter(([i], k, a) => k === 0 || i !== a[k - 1][0])
      .map(([i, soort]) => `<span class="pg-x pg-x-${soort}" style="left:${pct(soort === "eind" ? 1000 : x(i) + (soort === "midden" ? 500 / n : 0), 1000)}">${esc(i === n - 1 ? "vandaag" : datumKort(lijst[i][0]))}</span>`);

    const laatsteI = lijst.map(([, p]) => typeof p === "number").lastIndexOf(true);
    const laagI = lijst.findIndex(([, p]) => p === s.laagste);
    const laagX = x(laagI) + 500 / n;
    const laagKant = laagX > 820 ? "rechts" : laagX < 180 ? "links" : "midden";
    const punt = (px, py, klasse) => `<span class="pg-punt${klasse ? ` ${klasse}` : ""}" style="left:${pct(px, 1000)};top:${pct(py, 100)}"></span>`;
    const markers = (s.laagste !== s.hoogste
      ? punt(laagX, y(s.laagste)) + `<span class="pg-label pg-label-${laagKant}" style="left:${pct(laagX, 1000)};top:${pct(y(s.laagste), 100)}">laagste ${esc(eur.format(s.laagste))}</span>`
      : "") + (laatsteI >= 0 ? punt(x(laatsteI + 1), y(lijst[laatsteI][1]), "pg-nu") : "");

    const titel = `Prijsverloop van de ${o.naam} sinds ${datumLang(s.begin)}`;
    const beschrijving = s.laagste === s.hoogste
      ? `De laagste winkelprijs bleef ${eur.format(s.laagste)}.`
      : `Laagste ${eur.format(s.laagste)} op ${datumLang(s.laagsteDatum)}, hoogste ${eur.format(s.hoogste)} op ${datumLang(s.hoogsteDatum)}${s.nu !== null ? `, nu ${eur.format(s.nu)}` : ", nu bij geen winkel te koop"}.`;
    const dagdata = JSON.stringify(lijst.map(([d, p]) => [d, typeof p === "number" ? p : null]));

    // De wijzigingen als tabel: wie de lijn niet ziet of de bedragen wil
    // nalopen, leest hier hetzelfde.
    const wijzigingen = [];
    let vorige;
    for (const [d, p] of lijst) {
      if (p === undefined || p === vorige) continue;
      wijzigingen.push([d, p, typeof p === "number" && typeof vorige === "number" ? p - vorige : null]);
      vorige = p;
    }
    const tabel = wijzigingen.map(([d, p, delta]) => `<tr><td>${esc(datumLang(d))}</td><td class="cijfer">${typeof p === "number" ? esc(eur.format(p)) : "geen winkel met een prijs"}</td><td class="cijfer">${delta ? (delta > 0 ? "+" : "−") + esc(eur.format(Math.abs(delta))) : ""}</td></tr>`).join("");

    const stat = (label, waarde, extra) => `<div><dt>${label}</dt><dd><span class="cijfer">${waarde}</span>${extra ? ` <small>${extra}</small>` : ""}</dd></div>`;
    return `<figure class="prijsgrafiek" data-dagen='${esc(dagdata)}' aria-label="${esc(titel)}">
    <dl class="pg-cijfers">
      ${stat("Nu", s.nu !== null ? esc(eur.format(s.nu)) : "niet te koop")}
      ${stat("Laagste", esc(eur.format(s.laagste)), esc(datumKort(s.laagsteDatum)))}
      ${stat("Hoogste", esc(eur.format(s.hoogste)), esc(datumKort(s.hoogsteDatum)))}
    </dl>
    <div class="pg-vlak">
      <div class="pg-plot">
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          <g class="pg-raster">${rasters.join("")}</g>
          <path class="pg-lijn" d="${trapPad(lijst, x, y)}"/>
        </svg>
        ${yLabels.join("")}
        ${markers}
        <span class="pg-kruis" hidden></span>
        <div class="pg-tip" hidden></div>
      </div>
      <div class="pg-xas">${xLabels.join("")}</div>
    </div>
    <figcaption>Laagste winkelprijs incl. btw per dag, sinds ${esc(datumLang(s.begin))}. ${esc(beschrijving)}</figcaption>
    <details class="pg-tabel"><summary>Alle prijswijzigingen</summary>
      <div class="tabel-blok"><table class="data-tabel"><thead><tr><th>Datum</th><th>Laagste prijs</th><th>Verschil</th></tr></thead><tbody>${tabel}</tbody></table></div>
    </details>
  </figure>`;
  }

  /**
   * De winkels met hun laatst bekende prijs. `rijen` komt van de generator,
   * want alleen die kent de links en de btw-regels van de site:
   * [{ winkel, url, sponsored, prijs, leverbaar, datum, toelichting }], met
   * prijs het bedrag incl. btw of null als de winkel geen bedrag noemt.
   * Een winkel die alleen nog in het verloop staat, komt er onderaan bij met
   * de prijs die hij het laatst vroeg.
   */
  /* Vanaf wanneer een bedrag in de winkeltabel niet meer als "prijs nu" telt.
     Hetzelfde aantal dagen als PRIJS_OUD_NA_DAGEN in prijs.js. */
  const OUD_NA_DAGEN = 14;
  // Eén gemiste ronde kan een storing bij de winkel zijn; vanaf drie dagen meld ik het.
  const GEMIST_NA_DAGEN = 3;
  const ouderdom = (r) => (tot && r.datum && r.leverbaar !== false && typeof r.prijs === "number" ? dagNr(tot) - dagNr(r.datum) : 0);

  /* Onder de tabel stond "prijzen worden dagelijks automatisch gecontroleerd",
     ook als er een winkel tussen stond die de controle weigert. NKON stond zo
     38 dagen stil onder die belofte. Nu noemt de regel wie er achterloopt. */
  function controleZin(rijen) {
    const gemist = rijen.filter((r) => ouderdom(r) >= GEMIST_NA_DAGEN);
    const wie = gemist.map((r) => `${r.winkel.replace(/\s*\(.*\)$/, "")} (laatste keer ${fmtDagMaand(r.datum)})`);
    const lijst = wie.length > 1 ? `${wie.slice(0, -1).join(", ")} en ${wie[wie.length - 1]}` : wie[0];
    return `Bedragen incl. btw. Ik controleer ze elke dag automatisch${lijst ? `, maar dat lukt nu niet bij ${lijst}` : ""}.`;
  }

  /* Een kortingscode die voor iedereen geldt (rij.code: { code, procent, tot }),
     bij de winkel zelf. Het bedrag met code is zelf uitgerekend en telt niet
     mee in de volgorde. */
  const codeHtml = (r) => (r.code && r.leverbaar !== false
    ? `<span class="wt-code" data-actie-tot="${esc(r.code.tot)}">Code <b>${esc(r.code.code)}</b>: ${esc(r.code.procent)}% extra korting, t/m ${esc(fmtDagMaand(r.code.tot))}</span>` : "");
  const codePrijs = (r) => (r.code && typeof r.prijs === "number"
    ? `<small data-actie-tot="${esc(r.code.tot)}">met code ca. ${esc(eur.format(Math.round(r.prijs * (1 - r.code.procent / 100))))}</small>` : "");

  /* Na de laatste dag weg, ook als de pagina nog niet opnieuw gebouwd is. */
  function verlopenCodesWeg() {
    const dag = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    document.querySelectorAll(".wt-tabel [data-actie-tot]").forEach((n) => { if (dag > n.dataset.actieTot) n.remove(); });
  }

  function winkelTabel(id, rijen) {
    const historie = perWinkel[id] || {};
    const alle = (rijen || []).map((r) => Object.assign({}, r));
    for (const winkel of Object.keys(historie)) {
      if (!alle.some((r) => r.winkel === winkel)) alle.push({ winkel, prijs: null, leverbaar: false, weg: true });
    }
    if (!alle.length) return "";
    for (const r of alle) {
      const reeks = historie[r.winkel] || [];
      const bedragen = reeks.filter(([, p]) => typeof p === "number");
      if (bedragen.length) r.laatst = bedragen[bedragen.length - 1][1];
      // Sinds wanneer de winkel geen prijs meer heeft: het laatste gat in de reeks.
      const eind = reeks[reeks.length - 1];
      if (r.leverbaar === false && eind && eind[1] === null) r.wegSinds = eind[0];
    }
    // Eerst wat te koop is, op prijs; dan bedragen die al lang niet bevestigd zijn; dan winkels zonder bedrag; dan wat weg is.
    const groep = (r) => (r.leverbaar === false ? 3 : r.prijs === null ? 2 : ouderdom(r) >= OUD_NA_DAGEN ? 1 : 0);
    alle.sort((a, b) => groep(a) - groep(b) || (a.prijs || a.laatst || 0) - (b.prijs || b.laatst || 0) || a.winkel.localeCompare(b.winkel, "nl"));

    const schijn = new Map(schijnkortingen(id).map((x) => [x.winkel, x]));
    const regels = alle.map((r) => {
      const naam = r.url && r.leverbaar !== false
        ? `<a href="${esc(r.url)}" target="_blank" rel="noopener${r.sponsored ? " sponsored" : ""}">${esc(r.winkel)}</a>`
        : esc(r.winkel);
      let nu;
      if (r.leverbaar === false) {
        nu = `${r.weg ? "niet meer gevolgd" : "niet leverbaar"}${r.wegSinds ? ` sinds ${esc(datumKort(r.wegSinds))}` : ""}${typeof r.laatst === "number" ? `<small>laatst ${esc(eur.format(r.laatst))}</small>` : ""}`;
      } else {
        const dagen = ouderdom(r);
        nu = r.prijs === null ? "prijs bij de winkel"
          : dagen >= OUD_NA_DAGEN ? `${esc(eur.format(r.prijs))}<small>${dagen} dagen oud</small>`
          : `<b>${esc(eur.format(r.prijs))}</b>${codePrijs(r)}`;
      }
      // Bij een winkel die het niet meer heeft, zegt de controledatum niets meer: "sinds" staat al bij de prijs.
      const gecontroleerd = r.leverbaar === false ? "" : r.datum ? esc(datumKort(r.datum)) : "indicatie";
      const sk = r.leverbaar === false ? null : schijn.get(r.winkel);
      const label = sk ? ` <span class="wt-schijn">schijnkorting</span><small>Verlaagd op ${esc(datumKort(sk.sinds))} van ${esc(eur.format(sk.vorige))}, maar deze winkel vroeg in de 30 dagen daarvoor al ${esc(eur.format(sk.ref))}. Volgens de 30-dagenregel is dat geen korting.</small>` : "";
      return `<tr${r.leverbaar === false ? ' class="wt-niet"' : ""}><td>${naam}${label}${codeHtml(r)}${r.toelichting ? `<small>${esc(r.toelichting)}</small>` : ""}</td><td class="cijfer" data-naam="${ouderdom(r) >= OUD_NA_DAGEN ? "Laatst bekende prijs" : "Prijs nu"}">${nu}</td><td data-naam="Gecontroleerd">${gecontroleerd}</td></tr>`;
    }).join("");
    return `<div class="wt-blok"><table class="wt-tabel">
      <caption>${esc(controleZin(alle))}</caption>
      <thead><tr><th scope="col">Winkel</th><th scope="col">Prijs nu</th><th scope="col">Gecontroleerd</th></tr></thead>
      <tbody>${regels}</tbody>
    </table></div>`;
  }

  /* Het kruis en het kaartje onder de muis of vinger. Het kruis zoekt de dag,
     niet de lijn: niemand mikt op een streep van twee pixels. */
  function koppel(wortel) {
    if (typeof document === "undefined") return;
    (wortel || document).querySelectorAll(".prijsgrafiek[data-dagen]").forEach((fig) => {
      if (fig.dataset.gekoppeld) return;
      fig.dataset.gekoppeld = "1";
      let lijst;
      try { lijst = JSON.parse(fig.dataset.dagen); } catch { return; }
      const plot = fig.querySelector(".pg-plot");
      const kruis = plot.querySelector(".pg-kruis");
      const tip = plot.querySelector(".pg-tip");
      const n = lijst.length;
      const toon = (clientX) => {
        const r = plot.getBoundingClientRect();
        const i = Math.max(0, Math.min(n - 1, Math.floor(((clientX - r.left) / r.width) * n)));
        const px = ((i + 0.5) / n) * r.width;
        kruis.style.left = `${px}px`;
        kruis.hidden = false;
        const [d, p] = lijst[i];
        tip.innerHTML = `<b>${esc(typeof p === "number" ? eur.format(p) : "geen prijs")}</b><span>${esc(datumLang(d))}</span>`;
        tip.hidden = false;
        tip.style.left = `${Math.max(0, Math.min(r.width - tip.offsetWidth, px - tip.offsetWidth / 2))}px`;
      };
      const weg = () => { kruis.hidden = true; tip.hidden = true; };
      plot.addEventListener("pointermove", (e) => toon(e.clientX));
      plot.addEventListener("pointerdown", (e) => toon(e.clientX));
      plot.addEventListener("pointerleave", weg);
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { koppel(); verlopenCodesWeg(); });
    else { koppel(); verlopenCodesWeg(); }
  }

  return { laad, dagen, samenvatting, regelGrafiek, grafiekHtml, winkelTabel, koppel, dealcheck, dealZin, dealHtml, schijnkortingen, DEAL_DREMPEL: DREMPEL };
});
