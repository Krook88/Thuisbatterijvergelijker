/* ==========================================================================
   meterdata.html - het scherm rond assets/meterdata.js

   Leest het gekozen bestand met FileReader, in de browser. Er gaat niets
   naar een server: dit bestand haalt alleen de eigen batterijlijst en de
   beursprijzen op.
   ========================================================================== */
(function () {
  "use strict";

  const M = window.Meterdata;
  const el = (id) => document.getElementById(id);
  const eurFmt = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const numFmt = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 0 });
  const jaarFmt = new Intl.NumberFormat("nl-NL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const datumFmt = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric" });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Een bestand van honderden megabytes legt de browser stil. Een jaar per
  // kwartier is nog geen 4 MB; een volledige Home Assistant-geschiedenis met
  // alle sensoren kan veel groter zijn.
  const MAX_BYTES = 80 * 1024 * 1024;
  const AANTAL_EERST = 10;
  const VERZONNEN = "Het verzonnen jaar (tien panelen, 2.900 kWh verbruik)";

  let batterijen = [];
  let csv = null, opzet = null, uren = null, bron = "";
  let alles = false;
  // Voor welke batterij de grafieken getekend worden. Leeg: de bovenste.
  let grafiekId = null;
  let laatsteRijen = [];
  // Vanaf een productpagina: deze batterij staat altijd in beeld, gemarkeerd.
  const gekozen = new URLSearchParams(location.search).get("batterij");
  /* Wie sluit hem aan: alle, zelf (stekker) of installateur. Dezelfde knoppen
     en dezelfde ?installatie= als op de vergelijker. Zonder deze keuze stond
     de eerste vaste batterij met het verzonnen jaar op plek 31: stekker-
     batterijen zijn per kWh goedkoper, dus de top 10 was altijd stekker, en
     wie een vaste installatie zocht kreeg die nooit te zien. */
  const AANSLUITINGEN = [["alle", "Maakt niet uit"], ["zelf", "Zelf, in het stopcontact"], ["installateur", "Door een installateur"]];
  let aansluiting = (() => {
    const w = new URLSearchParams(location.search).get("installatie");
    return AANSLUITINGEN.some(([k]) => k === w) ? w : "alle";
  })();

  function zetAansluiting(w) {
    aansluiting = w;
    alles = false;
    const p = new URLSearchParams(location.search);
    if (w === "alle") p.delete("installatie"); else p.set("installatie", w);
    const qs = p.toString();
    history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
    toonResultaat();
  }

  /* ------------------------------------------------------------------
     Dynamisch contract: elke batterij op de echte uurprijzen
     ------------------------------------------------------------------ */
  // { uren, sims } voor het huidige bestand en de huidige opslag, of null.
  let dyn = null, prijzen = null, dynBeurt = 0;
  // De (i) in de tabelkop opent dezelfde uitleg als die bij de contractkeuze.
  const INFO = document.querySelector(".md-info").outerHTML;
  const isDynamisch = () => el("mdContract").value === "dynamisch";

  // Kan dit model op uurprijzen sturen? Onbekend telt hier als nee: dan reken
  // ik geen opbrengst voor die misschien niet bestaat.
  function stuurt(b) {
    const v = b.dynamisch_contract;
    if (v && typeof v === "object") return v.status || "deels";
    return v === true ? "ja" : typeof v === "string" && v.trim() ? "deels" : "nee";
  }

  /* Bijna zestig batterijen maal een jaar aan uren kost een telefoon een paar
     seconden. Daarom per batterij even ruimte voor de browser, en stoppen
     zodra er een ander bestand of tarief gekozen is. */
  async function rekenDynamisch() {
    const beurt = ++dynBeurt;
    dyn = null;
    const doel = el("mdResultaat");
    const meld = (tekst) => { doel.innerHTML = `<p class="md-leeg" role="status">${tekst}</p>`; };
    meld("Uurprijzen ophalen…");
    try {
      if (!prijzen) {
        const res = await fetch("data/uurprijzen.json");
        if (!res.ok) throw new Error(res.status);
        prijzen = await res.json();
      }
    } catch (e) {
      if (beurt === dynBeurt) meld("De uurprijzen konden niet geladen worden. Probeer het later opnieuw of kies een vast contract.");
      return;
    }
    if (beurt !== dynBeurt) return;
    const metPrijs = Contracten.metPrijs(uren, prijzen);
    const lijst = metPrijs.length ? M.laatsteJaar(metPrijs) : [];
    if (lijst.length < M.MIN_UREN) { meld("Voor de periode in je bestand heb ik geen uurprijzen. Die beginnen in januari 2025."); return; }
    const d = M.dagprijzen(lijst, { btw: Contracten.BTW, belasting: Contracten.ENERGIEBELASTING, opslag: getal("mdOpslag", 0.02) });
    const sims = new Map();
    let i = 0;
    for (const b of batterijen) {
      i++;
      if (!(b.capaciteit_kwh > 0)) continue;
      const bat = M.batterijVoorSimulatie(b);
      const gewoon = M.simuleerUurprijzen(d, bat, { handelt: false });
      sims.set(b.id, { gewoon, sim: stuurt(b) === "nee" ? gewoon : M.simuleerUurprijzen(d, bat) });
      if (i % 4 === 0) {
        meld(`Bezig met uur voor uur doorrekenen, ${i} van ${batterijen.length} batterijen…`);
        await new Promise((klaar) => setTimeout(klaar));
        if (beurt !== dynBeurt) return;
      }
    }
    dyn = { uren: lijst, sims };
    toonResultaat();
  }

  // Een ander bestand, contract of andere opslag: opnieuw rekenen of tonen.
  function vernieuw() {
    dyn = null;
    dynBeurt++;
    if (!uren) return;
    if (isDynamisch() && batterijen.length) rekenDynamisch(); else toonResultaat();
  }

  function status(tekst, soort) {
    const s = el("mdStatus");
    s.textContent = tekst || "";
    if (soort) s.dataset.soort = soort; else delete s.dataset.soort;
  }

  function getal(id, standaard) {
    const v = parseFloat(String(el(id).value).replace(",", "."));
    return Number.isFinite(v) ? v : standaard;
  }

  function tarief() {
    return {
      stroomprijs: getal("mdStroomprijs", 0.30),
      terugleverVergoeding: getal("mdVergoeding", 0.01),
      terugleverKosten: getal("mdKosten", 0),
    };
  }

  // Dezelfde investering als in de rekenmodule: de gebruiksklare totaalprijs
  // als die er is, anders de beste winkelprijs incl. btw.
  function investeringVoor(b) {
    if (b.totaalprijs_van_eur) return b.totaalprijs_van_eur;
    return Prijs.vergelijkPrijs(Prijs.beste(b)) || null;
  }

  /* ------------------------------------------------------------------
     Inlezen
     ------------------------------------------------------------------ */
  function verwerk(tekst, naam) {
    bron = naam;
    csv = M.leesCsv(tekst);
    opzet = M.herken(csv);
    if (opzet.fout) { toonFout(opzet.fout); return; }
    toonKolommen();
    herreken();
  }

  function herreken() {
    const r = M.naarUren(csv, opzet);
    if (r.fout) { uren = null; toonFout(r.fout); return; }
    uren = r.uren;
    status(`${bron} ingelezen, met een meting per ${r.stapMinuten} minuten.`);
    vernieuw();
  }

  function toonFout(tekst) {
    status(tekst, "fout");
    el("mdResultaat").innerHTML = '<p class="md-leeg">Zodra het bestand ingelezen is, staat hier de uitkomst per batterij.</p>';
  }

  // Een kolom die niet meetelt, heet ook niet "verbruik per periode".
  function hintVoor(k) {
    if (k.soort === "negeren") return "Telt niet mee.";
    return k.oplopend ? "Meterstanden, ik reken het verschil per uur uit." : "Verbruik per periode.";
  }

  function toonKolommen() {
    const lijst = el("mdKolomLijst");
    const opties = [["afname", "Afname"], ["teruglevering", "Teruglevering"], ["negeren", "Niet gebruiken"]];
    lijst.innerHTML = opzet.kolommen.map((k, i) => `
      <div class="veld">
        <label for="mdKolom${i}">${esc(k.naam)}</label>
        <select id="mdKolom${i}" data-kolom="${i}">
          ${opties.map(([w, t]) => `<option value="${w}"${k.soort === w ? " selected" : ""}>${t}</option>`).join("")}
        </select>
        <span class="hint" id="mdKolomHint${i}">${hintVoor(k)}</span>
      </div>`).join("");
    el("mdKolommen").hidden = false;
  }

  /* ------------------------------------------------------------------
     Uitkomst
     ------------------------------------------------------------------ */
  function toonResultaat() {
    if (!uren || (isDynamisch() && !dyn)) return;
    const s = M.samenvatting(dyn ? dyn.uren : uren);
    const t = tarief();
    const delen = [];
    delen.push(`<p class="md-samenvatting">Gemeten van ${datumFmt.format(new Date(s.van))} tot en met ${datumFmt.format(new Date(s.tot - 1))}, ${numFmt.format(s.uren)} uur. ` +
      `Zonder batterij nam je in die tijd ${numFmt.format(s.afname)} kWh af en leverde je ${numFmt.format(s.terug)} kWh terug.</p>`);
    delen.push('<p><a href="dynamisch-energiecontract-vergelijken.html" id="mdContracten">Welk dynamisch contract is bij dit verbruik het voordeligst?</a></p>');
    if (s.maandenVanHetJaar < 12) {
      delen.push(`<p class="waarschuwing-kader">Er ${s.maandenVanHetJaar === 1 ? "zit" : "zitten"} ${s.maandenVanHetJaar} van de 12 maanden in je bestand. De bedragen hieronder zijn omgerekend naar een jaar. Ontbreekt de winter, dan valt de opbrengst te hoog uit; ontbreekt de zomer, te laag.</p>`);
    }
    if (!dyn && s.terug < Math.max(10, s.afname * 0.02)) {
      delen.push(`<p class="waarschuwing-kader">Je leverde in deze periode ${numFmt.format(s.terug)} kWh terug. Zonder zonneoverschot heeft een batterij hier niets op te slaan. Kies hiernaast een dynamisch contract om te zien wat laden op goedkope uren oplevert.</p>`);
      el("mdResultaat").innerHTML = delen.join("");
      return;
    }

    let zonderPrijs = 0;
    const hybride = [];
    const alleRijen = [];
    for (const b of batterijen) {
      if (!(b.capaciteit_kwh > 0)) continue;
      const telt = aansluiting === "alle" || b.installatie === aansluiting;
      // Een losse module voor een hybride omvormer zonder gebruiksklare
      // prijs: de omvormer van duizenden euro's hoort erbij en zit niet in
      // het bedrag. Dan klopt de terugverdientijd niet.
      if (b.type === "hybride" && !b.totaalprijs_van_eur) { if (telt) hybride.push(b); continue; }
      const investering = investeringVoor(b);
      if (!investering) { if (telt) zonderPrijs++; continue; }
      const opUur = dyn && dyn.sims.get(b.id);
      const sim = opUur ? opUur.sim : M.simuleer(uren, M.batterijVoorSimulatie(b));
      const jaar = M.opbrengst(sim, t) * s.jaarFactor;
      alleRijen.push({
        b, investering, sim, jaar,
        goedkoop: opUur ? (opUur.sim.euro - opUur.gewoon.euro) * s.jaarFactor : 0,
        opgeslagen: sim.ontladen * s.jaarFactor,
        volPct: sim.dagen ? sim.dagenVol / sim.dagen : 0,
        tvt: Rekenkern.terugverdientijd(jaar, investering, 0.02),
      });
    }
    // Een prijs die te oud is of nergens meer af te rekenen, achteraan (zie
    // Prijs.prijsAchteraan), net als in de vergelijker.
    const achteraan = (r) => (Prijs.prijsAchteraan && Prijs.prijsAchteraan(r.b) ? 1 : 0);
    alleRijen.sort((x, y) => achteraan(x) - achteraan(y) || (x.tvt ?? Infinity) - (y.tvt ?? Infinity) || y.jaar - x.jaar);
    const rijen = alleRijen.filter((r) => aansluiting === "alle" || r.b.installatie === aansluiting);

    delen.push(`<div class="aansluitkeuze md-aansluitkeuze">
      <span class="aansluitkeuze-vraag" id="mdAansluitVraag">Wie sluit hem aan?</span>
      <div class="aansluitkeuze-knoppen" role="group" aria-labelledby="mdAansluitVraag">${AANSLUITINGEN.map(([k, t]) =>
        `<button type="button" class="aansluit-knop${k === aansluiting ? " actief" : ""}" data-installatie="${k}" aria-pressed="${k === aansluiting}">${t}</button>`).join("")}</div>
    </div>`);
    if (aansluiting === "installateur") {
      if (!dyn || hybride.length) delen.push(`<p class="md-vast-noot">${dyn ? "" : "Met een dynamisch contract kan een vaste batterij ook op goedkope uren laden. Kies dat bij je tarieven."}${hybride.length ? ` ${hybride.length} hybride modellen zonder prijs met omvormer ontbreken; die staan op <a href="thuisbatterij-met-installateur.html">thuisbatterij met installateur</a>.` : ""}</p>`);
    }
    if (!rijen.length) {
      delen.push(`<p class="md-leeg">Geen batterij met een bekende prijs in deze keuze.</p>`);
      el("mdResultaat").innerHTML = delen.join("");
      koppelAansluitknoppen();
      laatsteRijen = [];
      return;
    }

    let zichtbaar = alles ? rijen : rijen.slice(0, AANTAL_EERST);
    const plek = rijen.findIndex((r) => r.b.id === gekozen);
    if (plek >= AANTAL_EERST && !alles) zichtbaar = zichtbaar.concat(rijen[plek]);
    const tvtTekst = (r) => r.tvt === null ? "niet binnen 40 jaar" : `${jaarFmt.format(r.tvt)} jaar`;
    delen.push(`<div class="tabel-wrap"><table class="vergelijk-tabel compact md-ranglijst">
      <thead><tr><th>Batterij</th><th class="getal">Terugverdiend<br>in</th><th class="getal">Bespaart<br>per jaar</th>${dyn ? `<th class="getal"><span class="md-kop-info">${INFO}Waarvan</span><br>goedkope uren</th>` : ""}<th class="getal">Prijs</th><th class="getal">Uit de batterij<br>per jaar</th>${dyn ? "" : `<th class="getal" title="Op welk deel van de dagen de batterij helemaal volliep. Hoog: een grotere levert meer op. Laag: je betaalt voor capaciteit die je niet vult.">Vol op<br>(dagen)</th>`}</tr></thead>
      <tbody>${zichtbaar.map((r) => `<tr${r.b.id === gekozen ? ' class="md-gekozen"' : ""}>
        <td><a href="batterij/${encodeURIComponent(r.b.id)}.html">${esc(r.b.merk)} ${esc(r.b.model).replace(/ kWh/g, "\u00a0kWh")}</a>${Prijs.nergensLeverbaar && Prijs.nergensLeverbaar(r.b) ? " <small>nu nergens te koop</small>" : ""}</td>
        <td class="getal"><b>${tvtTekst(r)}</b></td>
        <td class="getal">${eurFmt.format(r.jaar)}</td>${dyn ? `
        <td class="getal">${stuurt(r.b) === "nee" ? "-" : eurFmt.format(r.goedkoop)}</td>` : ""}
        <td class="getal">${eurFmt.format(r.investering)}</td>
        <td class="getal">${numFmt.format(r.opgeslagen)} kWh</td>${dyn ? "" : `
        <td class="getal">${numFmt.format(r.volPct * 100)}%</td>`}
      </tr>`).join("")}</tbody></table></div>`);
    if (rijen.length > AANTAL_EERST) {
      delen.push(`<p class="md-meer"><button type="button" class="knop knop-secundair" id="mdAlles">${alles ? `Toon de eerste ${AANTAL_EERST}` : `Toon alle ${rijen.length}`}</button></p>`);
    }
    const noten = [];
    if (aansluiting === "alle") {
      const eersteVast = alleRijen.findIndex((r) => r.b.installatie === "installateur");
      if (eersteVast >= AANTAL_EERST) noten.push(`De eerste vaste batterij staat op plek ${eersteVast + 1}.`);
    }
    if (dyn) noten.push(`${rijen.some((r) => stuurt(r.b) === "nee") ? "Een streepje betekent dat een model niet op uurprijzen stuurt, of dat ik het niet weet. " : ""}Soms heb je er een app of kastje bij nodig, dat staat op de productpagina.`);
    const weg = (aansluiting !== "installateur" ? hybride.length : 0) + zonderPrijs;
    if (weg) noten.push(`${weg} zonder volledige prijs ontbreken.`);
    if (noten.length) delen.push(`<p class="md-leeg">${noten.join(" ")}</p>`);
    laatsteRijen = rijen;
    if (!rijen.some((x) => x.b.id === grafiekId)) grafiekId = (rijen.find((x) => x.b.id === gekozen) || rijen[0] || {}).b?.id || null;
    if (grafiekId) {
      delen.push(`<div class="md-grafiek">
        <div class="veld"><label for="mdGrafiekKeuze">Wanneer levert hij het op?</label>
          <select id="mdGrafiekKeuze">${rijen.map((x) => `<option value="${esc(x.b.id)}"${x.b.id === grafiekId ? " selected" : ""}>${esc(x.b.merk)} ${esc(x.b.model)}</option>`).join("")}</select></div>
        <div id="mdGrafieken"></div>
      </div>`);
    }
    el("mdResultaat").innerHTML = delen.join("");
    koppelAansluitknoppen();
    const knop = el("mdAlles");
    if (knop) knop.addEventListener("click", () => { alles = !alles; toonResultaat(); });
    const keuze = el("mdGrafiekKeuze");
    if (keuze) {
      keuze.addEventListener("change", () => { grafiekId = keuze.value; toonGrafieken(t, s); });
      toonGrafieken(t, s);
    }
  }

  function koppelAansluitknoppen() {
    for (const k of el("mdResultaat").querySelectorAll(".aansluit-knop")) {
      k.addEventListener("click", () => zetAansluiting(k.dataset.installatie));
    }
  }

  /* ------------------------------------------------------------------
     Grafieken voor één batterij: per maand, en de terugverdienlijn
     ------------------------------------------------------------------ */
  const MAAND = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  const MAAND_LANG = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
  // Dezelfde teal als de terugverdiengrafiek (assets/terugverdiengrafiek.js),
  // daar gevalideerd op contrast en kleurenblindheid.
  const KLEUR = "#0d9488";

  /* Eén staaf per kalendermaand: wat de batterij die maand bespaarde. Een
     maand met minder dan een week metingen staat er niet in; die zegt niets. */
  function maandGrafiek(maanden, tarief) {
    const smal = window.matchMedia("(max-width: 520px)").matches;
    const W = smal ? 360 : 640, HGT = smal ? 220 : 260, mL = smal ? 40 : 56, mR = 8, mT = 22, mB = 34;
    const fs = smal ? 13 : 11;
    const pw = W - mL - mR, ph = HGT - mT - mB;
    const waarden = maanden.map((m) => M.opbrengst(m, tarief));
    const max = Math.max(1, ...waarden), min = Math.min(0, ...waarden);
    const stap = max > 60 ? 20 : max > 30 ? 10 : 5;
    const top = Math.ceil(max / stap) * stap;
    const y = (v) => mT + ((top - v) / (top - min)) * ph;
    const vak = pw / maanden.length;
    const breed = Math.max(6, Math.min(36, vak - 6));
    const jaren = new Set(maanden.map((m) => m.jaar)).size > 1;
    let raster = "";
    for (let v = 0; v <= top; v += stap) {
      raster += `<line x1="${mL}" x2="${W - mR}" y1="${y(v)}" y2="${y(v)}" stroke="#e5e7eb" stroke-width="1"/>` +
        `<text x="${mL - 6}" y="${y(v) + 4}" text-anchor="end" font-size="${fs}" fill="#5d6d6a">€ ${v}</text>`;
    }
    const iMax = waarden.indexOf(Math.max(...waarden));
    let staven = "", labels = "";
    maanden.forEach((m, i) => {
      const v = waarden[i];
      const x = mL + i * vak + (vak - breed) / 2;
      const y0 = y(0), y1 = y(v), h = Math.abs(y0 - y1), r = Math.min(4, h, breed / 2);
      // Afgerond aan de kant van de waarde, recht op de nullijn.
      const pad = v >= 0
        ? `M${x},${y0} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + breed - r} Q${x + breed},${y1} ${x + breed},${y1 + r} V${y0} Z`
        : `M${x},${y0} V${y1 - r} Q${x},${y1} ${x + r},${y1} H${x + breed - r} Q${x + breed},${y1} ${x + breed},${y1 - r} V${y0} Z`;
      const titel = `${MAAND_LANG[m.maand]} ${m.jaar}: ${eurFmt.format(v)} bespaard, ${numFmt.format(m.ontladen)} kWh uit de batterij`;
      staven += `<path d="${pad}" fill="${KLEUR}"/><rect x="${mL + i * vak}" y="${mT}" width="${vak}" height="${ph}" fill="transparent"><title>${esc(titel)}</title></rect>`;
      const toon = !smal || maanden.length <= 12 || i % 2 === 0;
      if (toon) labels += `<text x="${x + breed / 2}" y="${HGT - 16}" text-anchor="middle" font-size="${fs}" fill="#5d6d6a">${MAAND[m.maand]}</text>`;
      if (jaren && (m.maand === 0 || i === 0)) labels += `<text x="${x + breed / 2}" y="${HGT - 2}" text-anchor="middle" font-size="${fs}" fill="#5d6d6a">${m.jaar}</text>`;
      if (i === iMax) labels += `<text x="${x + breed / 2}" y="${y1 - 6}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="#1f2937">${eurFmt.format(v)}</text>`;
    });
    const beste = maanden[iMax], slechtste = maanden[waarden.indexOf(Math.min(...waarden))];
    const omschrijving = `Besparing per maand. Het meest in ${MAAND_LANG[beste.maand]} ${beste.jaar} (${eurFmt.format(waarden[iMax])}), het minst in ${MAAND_LANG[slechtste.maand]} ${slechtste.jaar} (${eurFmt.format(Math.min(...waarden))}). De cijfers staan ook in de tabel eronder.`;
    return `<svg viewBox="0 0 ${W} ${HGT}" style="width:100%;height:auto;" role="img" aria-label="${esc(omschrijving)}">
      ${raster}<line x1="${mL}" x2="${W - mR}" y1="${y(0)}" y2="${y(0)}" stroke="#9ca3af" stroke-width="1"/>${staven}${labels}
    </svg>`;
  }

  /* Je stroom per maand: per maand twee staven. Links wat je van het net
     afnam, rechts wat je terugleverde, en in beide het deel dat via de
     batterij gaat. Kleuren gevalideerd met de dataviz-validator (licht
     oppervlak, CVD en normaal zicht): blauw net, teal batterij, amber terug. */
  const STROOM = { net: "#6366f1", batterij: "#0d9488", terug: "#d97706" };
  function stroomGrafiek(maanden) {
    const smal = window.matchMedia("(max-width: 520px)").matches;
    const W = smal ? 360 : 640, HGT = smal ? 230 : 270, mL = smal ? 44 : 60, mR = 8, mT = 12, mB = 34;
    const fs = smal ? 13 : 11;
    const pw = W - mL - mR, ph = HGT - mT - mB;
    const max = Math.max(1, ...maanden.map((m) => Math.max(m.afname, m.terug)));
    const stap = [10, 25, 50, 100, 200, 250, 500, 1000].find((s) => max / s <= 5) || 1000;
    const top = Math.ceil(max / stap) * stap;
    const y = (v) => mT + ((top - v) / top) * ph;
    const vak = pw / maanden.length;
    const breed = Math.max(4, Math.min(16, (vak - 6) / 2));
    let raster = "", staven = "", labels = "";
    for (let v = 0; v <= top; v += stap) {
      raster += `<line x1="${mL}" x2="${W - mR}" y1="${y(v)}" y2="${y(v)}" stroke="#e5e7eb" stroke-width="1"/>` +
        `<text x="${mL - 6}" y="${y(v) + 4}" text-anchor="end" font-size="${fs}" fill="#5d6d6a">${numFmt.format(v)}</text>`;
    }
    // Een gestapelde staaf: onder het batterijdeel, erboven de rest, met 2px
    // lucht ertussen. Alleen de bovenkant is afgerond.
    const staaf = (x, onder, boven, kleurBoven) => {
      const y0 = y(0), yo = y(onder), yb = y(onder + boven);
      let d = "";
      if (onder > 0) d += `<rect x="${x}" y="${yo}" width="${breed}" height="${Math.max(0, y0 - yo)}" fill="${STROOM.batterij}"/>`;
      const startB = onder > 0 ? yo - 2 : y0;
      const h = startB - yb;
      if (boven > 0 && h > 0) {
        const r = Math.min(3, h, breed / 2);
        d += `<path d="M${x},${startB} V${yb + r} Q${x},${yb} ${x + r},${yb} H${x + breed - r} Q${x + breed},${yb} ${x + breed},${yb + r} V${startB} Z" fill="${kleurBoven}"/>`;
      }
      return d;
    };
    const jaren = new Set(maanden.map((m) => m.jaar)).size > 1;
    maanden.forEach((m, i) => {
      const x0 = mL + i * vak + (vak - (2 * breed + 2)) / 2;
      const uitBatterij = Math.min(m.ontladen, m.afname);
      const inBatterij = Math.min(m.geladen, m.terug);
      staven += staaf(x0, uitBatterij, m.afname - uitBatterij, STROOM.net);
      staven += staaf(x0 + breed + 2, inBatterij, m.terug - inBatterij, STROOM.terug);
      const titel = `${MAAND_LANG[m.maand]} ${m.jaar}: ${numFmt.format(m.afname)} kWh afgenomen, waarvan ${numFmt.format(uitBatterij)} uit de batterij; ${numFmt.format(m.terug)} kWh teruggeleverd, waarvan ${numFmt.format(inBatterij)} de batterij in`;
      staven += `<rect x="${mL + i * vak}" y="${mT}" width="${vak}" height="${ph}" fill="transparent"><title>${esc(titel)}</title></rect>`;
      const toon = !smal || maanden.length <= 12 || i % 2 === 0;
      if (toon) labels += `<text x="${x0 + breed + 1}" y="${HGT - 16}" text-anchor="middle" font-size="${fs}" fill="#5d6d6a">${MAAND[m.maand]}</text>`;
      if (jaren && (m.maand === 0 || i === 0)) labels += `<text x="${x0 + breed + 1}" y="${HGT - 2}" text-anchor="middle" font-size="${fs}" fill="#5d6d6a">${m.jaar}</text>`;
    });
    const af = maanden.reduce((a, m) => a + m.afname, 0), tr = maanden.reduce((a, m) => a + m.terug, 0);
    const uit = maanden.reduce((a, m) => a + Math.min(m.ontladen, m.afname), 0);
    const omschrijving = `Stroom per maand in kWh. Samen ${numFmt.format(af)} kWh afgenomen en ${numFmt.format(tr)} kWh teruggeleverd; de batterij levert ${numFmt.format(uit)} kWh van die afname. De cijfers staan ook in de tabel eronder.`;
    const legenda = [["net", "Van het net"], ["batterij", "Via de batterij"], ["terug", "Teruggeleverd"]]
      .map(([k, t]) => `<span class="md-legenda-item"><span class="md-legenda-kleur" style="background:${STROOM[k]}"></span>${t}</span>`).join("");
    return `<p class="md-legenda">${legenda}</p>
    <svg viewBox="0 0 ${W} ${HGT}" style="width:100%;height:auto;" role="img" aria-label="${esc(omschrijving)}">
      ${raster}<line x1="${mL}" x2="${W - mR}" y1="${y(0)}" y2="${y(0)}" stroke="#9ca3af" stroke-width="1"/>${staven}${labels}
    </svg>
    <p class="md-leeg">Per maand links je afname, rechts je teruglevering, in kWh. De meter ziet alleen wat het huis in- en uitgaat. Zonnestroom die je meteen zelf verbruikt, staat er dus niet in.${dyn ? " Wat de batterij uit het net bijlaadt of aan het net levert, ook niet." : ""}</p>`;
  }

  function toonGrafieken(tarief, s) {
    const doel = el("mdGrafieken");
    const r = laatsteRijen.find((x) => x.b.id === grafiekId);
    if (!doel || !r) return;
    // Een maand met minder dan een week metingen laat ik weg: een staaf voor
    // de ene dag van 1 november zegt niets over november.
    const maanden = r.sim.perMaand.filter((m) => m.uren >= M.MIN_UREN);
    const naam = `${esc(r.b.merk)} ${esc(r.b.model)}`;
    const delen = [];
    if (maanden.length) {
      delen.push(`<h3>Je stroom per maand met de ${naam}</h3>`, stroomGrafiek(maanden));
      delen.push(`<h3>Besparing per maand met de ${naam}</h3>`, maandGrafiek(maanden, tarief));
    }
    if (r.tvt !== null && r.tvt <= 27) {
      delen.push(`<h3>Terugverdiend bij ${eurFmt.format(r.investering)}</h3>`,
        TerugverdienGrafiek.teken(r.investering, r.jaar, 0.02, r.tvt));
    } else {
      delen.push(`<p class="md-leeg">Bij ${eurFmt.format(r.jaar)} per jaar verdient de ${naam} zijn ${eurFmt.format(r.investering)} niet binnen 27 jaar terug, dus een terugverdienlijn zegt hier weinig.</p>`);
    }
    if (maanden.length) {
      delen.push(`<details class="md-cijfers"><summary>Cijfers per maand</summary>
        <div class="tabel-wrap"><table class="vergelijk-tabel compact">
          <thead><tr><th>Maand</th><th class="getal">Afgenomen</th><th class="getal">Teruggeleverd</th><th class="getal">Uit de batterij</th><th class="getal">Bespaard</th></tr></thead>
          <tbody>${maanden.map((m) => `<tr><td>${MAAND_LANG[m.maand]} ${m.jaar}</td><td class="getal">${numFmt.format(m.afname)} kWh</td><td class="getal">${numFmt.format(m.terug)} kWh</td><td class="getal">${numFmt.format(m.ontladen)} kWh</td><td class="getal">${eurFmt.format(M.opbrengst(m, tarief))}</td></tr>`).join("")}</tbody>
        </table></div></details>`);
    }
    doel.innerHTML = delen.join("");
  }

  /* ------------------------------------------------------------------
     Bediening
     ------------------------------------------------------------------ */
  function bestandGekozen(e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (f.size > MAX_BYTES) {
      toonFout(`Dit bestand is ${numFmt.format(f.size / 1048576)} MB. Exporteer alleen de sensoren voor afname en teruglevering, dan wordt het veel kleiner.`);
      return;
    }
    status("Bezig met inlezen…");
    const lezer = new FileReader();
    lezer.onload = () => verwerk(String(lezer.result), f.name);
    lezer.onerror = () => toonFout("Het bestand kon niet gelezen worden.");
    lezer.readAsText(f);
  }

  function toonVelden() {
    el("mdDynamisch").hidden = !isDynamisch();
    el("mdVast").hidden = isDynamisch();
  }

  function contractGewijzigd() {
    const standaard = Rekenkern.TERUGLEVERING[el("mdContract").value] || Rekenkern.TERUGLEVERING.vast;
    el("mdVergoeding").value = standaard.terugleverVergoeding;
    el("mdKosten").value = standaard.terugleverKosten;
    toonVelden();
    vernieuw();
  }

  // Neemt de uren mee naar de contractvergelijker, in hetzelfde tabblad. Die
  // haalt ze er bij het openen meteen weer uit.
  function naarContracten(e) {
    if (!uren || !e.target.closest("#mdContracten")) return;
    const v = M.jaarcijfers(uren, opzet || { kolommen: [] });
    try {
      sessionStorage.setItem("contractVerbruik", JSON.stringify({
        ...v, verzonnen: bron === VERZONNEN,
        uren: v.uren.map((u) => ({ uur: u.uur, afname: Math.round(u.afname * 1000) / 1000, terug: Math.round(u.terug * 1000) / 1000 })),
      }));
    } catch (fout) { /* geen opslag: de link werkt dan zonder je getallen */ }
  }

  async function start() {
    el("mdResultaat").addEventListener("click", naarContracten);
    el("mdBestand").addEventListener("change", bestandGekozen);
    el("mdVoorbeeld").addEventListener("click", () => verwerk(M.recentVoorbeeldCsv(Date.now()), VERZONNEN));
    el("mdKolomLijst").addEventListener("change", (e) => {
      const i = e.target.dataset && e.target.dataset.kolom;
      if (i === undefined || !opzet) return;
      const k = opzet.kolommen[Number(i)];
      k.soort = e.target.value;
      el(`mdKolomHint${i}`).textContent = hintVoor(k);
      herreken();
    });
    el("mdContract").addEventListener("change", contractGewijzigd);
    for (const id of ["mdStroomprijs", "mdVergoeding", "mdKosten"]) el(id).addEventListener("input", toonResultaat);
    let wacht;
    el("mdOpslag").addEventListener("input", () => { clearTimeout(wacht); wacht = setTimeout(vernieuw, 400); });
    if (new URLSearchParams(location.search).get("contract") === "dynamisch") el("mdContract").value = "dynamisch";
    toonVelden();
    el("mdUitlegMeer").addEventListener("click", () => el("mdUitlegUren").hidePopover());
    // Vanaf de contractvergelijker: dezelfde uren, zonder opnieuw te kiezen.
    try {
      const eerder = JSON.parse(sessionStorage.getItem("meterUren"));
      sessionStorage.removeItem("meterUren");
      if (eerder && Array.isArray(eerder.uren) && eerder.uren.length >= M.MIN_UREN && !uren) {
        uren = eerder.uren;
        bron = eerder.verzonnen ? VERZONNEN : "Je bestand";
        status(`${bron} is overgenomen uit de contractvergelijker.`);
      }
    } catch (e) { /* geen opslag: dan kiest de bezoeker het bestand hier */ }
    try {
      const res = await fetch("data/site/batterijen.json", { cache: "no-cache" });
      const data = await res.json();
      batterijen = data.batterijen || data;
    } catch (e) {
      status("De lijst met batterijen kon niet geladen worden. Probeer de pagina opnieuw te openen.", "fout");
    }
    if (uren) vernieuw();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
