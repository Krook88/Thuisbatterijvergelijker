/**
 * Uitleganimatie "Terugverdientijd in balkjes".
 *
 * Bron: docs/animaties-storyboards.md, animatie terugverdientijd-balkjes.
 * Tekst, volgorde en duur komen daaruit.
 *
 * Getallen. Wat het gezin zonder batterij betaalt, rekent de animatie uit de
 * rekenkern. Besparing, prijs en terugverdientijd komen uit het rekenvoorbeeld
 * dat direct onder de animatie op rekenmodule.html staat (via
 * data/animatie-getallen.json), zodat animatie en tabel hetzelfde zeggen.
 *
 * Eigen tekenkeuzes: de lijn in stap 5 en 6 volgt dezelfde som als de
 * verlooptabel (2% capaciteitsverlies per jaar). De rand van de band is de
 * jaarlijkse besparing waarbij de lijn op de vroegste en laatste kruising
 * door de nul gaat; dat zijn geen eigen getallen.
 *
 * Levensduur, niet garantie: de strook van 10 tot 15 jaar is de verwachte
 * levensduur (zie de bron). Garantie is meestal 10 jaar en is een ondergrens.
 */
(function (root, maak) {
  const def = maak();
  if (typeof module === "object" && module.exports) module.exports = def;
  else (root.Uitleganimaties = root.Uitleganimaties || {})[def.id] = def;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  const VERLIES = 0.98;          // 2% capaciteitsverlies per jaar, zoals de verlooptabel
  const JAREN = 20;
  const BALK = { onder: 196, hoog: 120 };  // balkjes: bodem en hoogte van de hoogste
  const MID = [70, 195, 320];               // midden van de drie balkjes
  const VLAK = { links: 60, rechts: 370, nul: 150, euro: 0.05 }; // lijngrafiek
  const LEVENSDUUR = [10, 15];   // verwachte levensduur in jaren, zie bron

  /* Opgeteld bespaard na t jaar, met verlies per jaar. */
  const bespaard = (perJaar, t) => perJaar * (1 - Math.pow(VERLIES, t)) / (1 - VERLIES);
  /* De jaarlijkse besparing waarbij de prijs na precies t jaar terug is. */
  const besparingVoor = (prijs, t) => prijs * (1 - VERLIES) / (1 - Math.pow(VERLIES, t));

  function scene(h) {
    const { el, kleur, getallen: g } = h;
    const inkt = kleur("inkt");
    const lijn = { stroke: inkt, "stroke-width": 2.5, "stroke-linejoin": "round" };
    const label = (x, y, tekst, extra, ouder) => el("text", Object.assign({ x, y, "font-size": 22, "text-anchor": "middle", fill: inkt, tekst }, extra || {}), ouder);
    const vanOnder = (e, o) => { e.style.transformBox = "fill-box"; e.style.transformOrigin = o || "50% 100%"; return e; };
    const d = {};

    /* Stap 1: het gezin. */
    d.huis = el("g");
    el("rect", Object.assign({ x: 30, y: 120, width: 110, height: 80, fill: "#fff" }, lijn), d.huis);
    el("polygon", Object.assign({ points: "20,122 85,64 150,122", style: "fill:var(--kleur-primair-licht)" }, lijn), d.huis);
    el("polygon", { points: "92,70 138,108 128,115 82,77", fill: inkt }, d.huis);
    el("rect", Object.assign({ x: 70, y: 156, width: 24, height: 44, fill: "#fff" }, lijn), d.huis);
    el("line", { x1: 10, y1: 200, x2: 380, y2: 200, stroke: inkt, "stroke-width": 2 }, d.huis);
    label(85, 228, "10 panelen", null, d.huis);

    const kaart = (y, regel1, regel2, rand) => {
      const k = el("g");
      el("rect", { x: 164, y, width: 212, height: 58, fill: "#fff", stroke: rand, "stroke-width": 2.5, rx: 4 }, k);
      label(270, y + 25, regel1, { "font-weight": 700, fill: rand }, k);
      label(270, y + 49, regel2, null, k);
      return k;
    };
    d.kaartVerbruik = kaart(20, "verbruik", h.getal("jaarverbruik", "heel") + " kWh per jaar", kleur("net"));
    d.kaartPanelen = kaart(88, "panelen", h.getal("opwek", "heel") + " kWh per jaar", kleur("zon-rand"));
    d.contract = el("g");
    el("rect", { x: 164, y: 156, width: 212, height: 36, fill: kleur("dynamisch"), rx: 4 }, d.contract);
    label(270, 181, "dynamisch contract", { fill: "#fff", "font-weight": 700 }, d.contract);

    /* Stap 2 tot 4: drie balkjes. */
    const schaal = BALK.hoog / g.zonder;
    d.balken = el("g");
    el("line", { x1: 10, y1: BALK.onder, x2: 385, y2: BALK.onder, stroke: inkt, "stroke-width": 2 }, d.balken);
    [["nu, met", "salderen"], ["2027 zonder", "batterij"], ["2027 met", "batterij"]].forEach(([a, b], i) => {
      label(MID[i], BALK.onder + 24, a, null, d.balken);
      label(MID[i], BALK.onder + 48, b, null, d.balken);
    });
    const balk = (i, euro, k) => vanOnder(el("rect", { x: MID[i] - 36, y: BALK.onder - euro * schaal, width: 72, height: euro * schaal, fill: k }, d.balken));
    d._nul = el("rect", { x: MID[0] - 36, y: BALK.onder - 3, width: 72, height: 3, fill: kleur("net") }, d.balken);
    d._nulLabel = label(MID[0], BALK.onder - 14, "≈ € 0", { "font-weight": 700 }, d.balken);
    d._noot = label(MID[0] - 50, 30, "zonder vaste kosten", { "text-anchor": "start", fill: kleur("licht") }, d.balken);
    d._zonder = balk(1, g.zonder, kleur("net"));
    d._zonderLabel = label(MID[1], BALK.onder - g.zonder * schaal - 10, h.getal("zonder", "euroheel"), { "font-weight": 700, fill: kleur("net") }, d.balken);
    d._met = balk(2, g.met, kleur("net"));
    d._metLabel = label(MID[2], BALK.onder - g.met * schaal + 26, h.getal("met", "euroheel"), { "font-weight": 700, fill: "#fff" }, d.balken);
    d._verschil = el("rect", { x: MID[2] - 36, y: BALK.onder - g.zonder * schaal, width: 72, height: g.besparing * schaal, fill: kleur("groen"), opacity: ".85", stroke: kleur("groen-tekst"), "stroke-width": 2, "stroke-dasharray": "5 4" }, d.balken);
    d._verschilLabel = el("g", null, d.balken);
    label(MID[2], BALK.onder - g.zonder * schaal - 34, h.getal("besparing", "euroheel"), { "font-weight": 700, fill: kleur("groen-tekst") }, d._verschilLabel);
    label(MID[2], BALK.onder - g.zonder * schaal - 10, "per jaar", { fill: kleur("groen-tekst") }, d._verschilLabel);

    /* Stap 5 tot 7: het saldo door de jaren. */
    const X = (t) => VLAK.links + (VLAK.rechts - VLAK.links) * t / JAREN;
    const Y = (euro) => VLAK.nul - euro * VLAK.euro;
    const saldo = (perJaar, t) => bespaard(perJaar, t) - g.prijs;
    const pad = (perJaar) => {
      let p = `M${X(0)} ${Y(-g.prijs)}`;
      for (let t = 1; t <= JAREN; t++) p += ` H${X(t)} V${Y(saldo(perJaar, t))}`;
      return p;
    };
    const kurve = (perJaar, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i * JAREN / n; return [X(t), Y(saldo(perJaar, t))]; });

    const defs = el("defs");
    const knip = el("clipPath", { id: "ua-knip-tvt" }, defs);
    el("rect", { x: VLAK.links, y: 0, width: VLAK.rechts - VLAK.links, height: 222 }, knip);
    const [L0, L1] = LEVENSDUUR;
    const naLevensduur = el("clipPath", { id: "ua-knip-tvt-na" }, defs);
    el("rect", { x: X(L1), y: 0, width: VLAK.rechts - X(L1), height: 222 }, naLevensduur);

    d.assen = el("g");
    el("line", { x1: VLAK.links, y1: Y(0), x2: VLAK.rechts, y2: Y(0), stroke: inkt, "stroke-width": 2 }, d.assen);
    el("line", { x1: VLAK.links, y1: 10, x2: VLAK.links, y2: 222, stroke: inkt, "stroke-width": 2 }, d.assen);
    label(VLAK.links - 8, Y(0) + 7, "0", { "text-anchor": "end" }, d.assen);
    for (const t of [5, 10, 15]) {
      el("line", { x1: X(t), y1: 222, x2: X(t), y2: 228, stroke: inkt, "stroke-width": 2 }, d.assen);
      if (t > 5) label(X(t), 250, t === 15 ? "15 jaar" : String(t), null, d.assen);
    }
    label(VLAK.links + 4, 250, h.getal("prijsMin", "euroheel"), { "text-anchor": "start", fill: kleur("net"), "font-weight": 700 }, d.assen);

    /* De band tussen vroegste en laatste kruising. */
    const laag = kurve(besparingVoor(g.prijs, g.tvtLaag), 36);
    const hoog = kurve(besparingVoor(g.prijs, g.tvtHoog), 36);
    const band = [...laag, ...hoog.reverse()].map((p) => p.join(",")).join(" ");
    d.band = el("g", { "clip-path": "url(#ua-knip-tvt)" });
    el("polygon", { points: band, fill: kleur("licht"), opacity: ".22" }, d.band);
    d.bandRood = el("g", { "clip-path": "url(#ua-knip-tvt-na)" });
    el("polygon", { points: band, fill: kleur("net"), opacity: ".35" }, d.bandRood);
    d.bandLabels = el("g");
    label(X(g.tvtLaag), Y(0) - 10, String(g.tvtLaag), { fill: kleur("licht"), "font-weight": 700 }, d.bandLabels);
    label(X(g.tvtHoog), Y(0) + 26, String(g.tvtHoog), { fill: kleur("licht"), "font-weight": 700 }, d.bandLabels);

    d.saldo = el("g", { "clip-path": "url(#ua-knip-tvt)" });
    d._lijn = el("path", { d: pad(g.besparing), fill: "none", stroke: kleur("groen-tekst"), "stroke-width": 3, pathLength: 1, "stroke-dasharray": "1 1" }, d.saldo);
    d.kruising = el("g");
    el("circle", { cx: X(g.tvtMidden), cy: Y(0), r: 6, fill: kleur("groen"), stroke: inkt, "stroke-width": 2 }, d.kruising);
    label(X(g.tvtMidden) + 10, Y(0) + 28, "ruim " + h.getal("tvtMidden", "omlaag") + " jaar", { "text-anchor": "start", "font-weight": 700, fill: kleur("groen-tekst") }, d.kruising);

    d.levensduur = el("g");
    el("rect", { x: X(L0), y: 58, width: X(L1) - X(L0), height: 164, fill: kleur("vast"), "fill-opacity": ".14" }, d.levensduur);
    for (const t of LEVENSDUUR) el("line", { x1: X(t), y1: 58, x2: X(t), y2: 222, stroke: kleur("vast"), "stroke-width": 3, "stroke-dasharray": "7 5" }, d.levensduur);
    label(X(L0) + 8, 26, "levensduur", { "text-anchor": "start", fill: kleur("vast"), "font-weight": 700, stroke: "#fff", "stroke-width": 6, "paint-order": "stroke" }, d.levensduur);
    label(X(L0) + 8, 50, `${L0} tot ${L1} jaar`, { "text-anchor": "start", fill: kleur("vast"), "font-weight": 700, stroke: "#fff", "stroke-width": 6, "paint-order": "stroke" }, d.levensduur);

    return d;
  }

  const groei = (h, e, o) => h.beweeg(e, { transform: "scaleY(0)" }, { transform: "scaleY(1)" }, Object.assign({ duur: 1400 }, o));
  const verschijn = (h, e, vertraging) => h.beweeg(e, { opacity: 0 }, { opacity: 1 }, { vertraging });
  const BALKEN = ["balken"];
  const LIJN = ["assen", "saldo"];

  function balkStand(d, h, stap) {
    /* Wat er van de balkjes al staat; de rest is verborgen. */
    const zet = (e, aan) => { e.style.opacity = aan ? "1" : "0"; };
    zet(d._noot, stap === 2);
    zet(d._zonder, stap >= 3); zet(d._zonderLabel, stap >= 3);
    zet(d._met, stap >= 4); zet(d._metLabel, stap >= 4);
    zet(d._verschil, stap >= 4); zet(d._verschilLabel, stap >= 4);
    for (const e of [d._zonder, d._met]) e.style.transform = "";
  }

  const stappen = [
    {
      duur: 6, toon: ["huis", "kaartVerbruik", "kaartPanelen", "contract"],
      tekst: "Neem als rekenvoorbeeld een gezin met 10 zonnepanelen. Het gebruikt {jaarverbruik:heel} kWh stroom per jaar.",
      beeld(d, h) {
        h.beweeg(d.kaartVerbruik, { opacity: 0, transform: "translateX(30px)" }, { opacity: 1, transform: "translateX(0)" }, { vertraging: 600 });
        h.beweeg(d.kaartPanelen, { opacity: 0, transform: "translateX(30px)" }, { opacity: 1, transform: "translateX(0)" }, { vertraging: 1500 });
        verschijn(h, d.contract, 2600);
      },
    },
    {
      duur: 7, toon: BALKEN,
      tekst: "Nu streept het gezin teruglevering weg tegen verbruik. Voor de stroom zelf betaalt het bijna niets.",
      beeld(d, h) {
        balkStand(d, h, 2);
        verschijn(h, d._nulLabel, 900);
        verschijn(h, d._noot, 2000);
      },
    },
    {
      duur: 7, toon: BALKEN,
      tekst: "Vanaf 2027 kost dezelfde stroom zo'n {zonder:euroheel} per jaar. Teruggeleverde stroom brengt nog maar {tlvDyn:cent} cent per kWh op.",
      beeld(d, h) {
        balkStand(d, h, 3);
        groei(h, d._zonder, { vertraging: 400, duur: 2000 });
        verschijn(h, d._zonderLabel, 2400);
      },
    },
    {
      duur: 7, toon: BALKEN,
      tekst: "Met een batterij van {capaciteit:komma} kWh daalt dat naar zo'n {met:euroheel}. Dat scheelt {besparing:euroheel} per jaar.",
      beeld(d, h) {
        balkStand(d, h, 4);
        groei(h, d._met, { vertraging: 400, duur: 1800 });
        verschijn(h, d._metLabel, 2200);
        verschijn(h, d._verschil, 3200);
        verschijn(h, d._verschilLabel, 3600);
      },
    },
    {
      duur: 8, toon: [...LIJN, "kruising"],
      tekst: "De batterij kost {prijs:euroheel}. In het middenscenario heb je dat na ruim {tvtMidden:omlaag} jaar terug.",
      beeld(d, h) {
        h.beweeg(d._lijn, { strokeDashoffset: 1 }, { strokeDashoffset: 0 }, { vertraging: 500, duur: 4500 });
        verschijn(h, d.kruising, 3000);
      },
    },
    {
      duur: 8, toon: ["band", "bandLabels", ...LIJN, "levensduur"],
      tekst: "Met andere aannames is het {tvtLaag:heel} tot {tvtHoog:heel} jaar. Een thuisbatterij gaat naar verwachting 10 tot 15 jaar mee.",
      beeld(d, h) {
        d._lijn.style.strokeDashoffset = "0";
        h.beweeg(d.band, { opacity: 0, transform: "scaleY(.2)" }, { opacity: 1, transform: "scaleY(1)" }, { vertraging: 300, duur: 1600 });
        verschijn(h, d.bandLabels, 1600);
        verschijn(h, d.levensduur, 3600);
      },
    },
    {
      duur: 7, toon: ["band", "bandRood", "bandLabels", ...LIJN, "levensduur"], cta: true,
      tekst: "Ligt jouw uitkomst na die 15 jaar, dan verdien je hem waarschijnlijk niet terug. Reken je eigen situatie hieronder uit.",
      beeld(d, h) {
        d._lijn.style.strokeDashoffset = "0";
        verschijn(h, d.bandRood, 600);
      },
    },
  ];

  return {
    id: "terugverdientijd-balkjes",
    titel: "Terugverdientijd in balkjes",
    sites: ["batterijmaatje"],
    viewBox: "14 0 366 260",
    getallen: {
      jaarverbruik: { uit: "STANDAARD.jaarVerbruik", terugval: 2900 },
      opwek: { uit: "STANDAARD.opwek", terugval: 3500 },
      eigenVerbruik: { uit: "STANDAARD.eigenVerbruikPct", terugval: 30 },
      stroomprijs: { uit: "STANDAARD.stroomprijs", terugval: 0.30 },
      tlvDyn: { uit: "TERUGLEVERING.dynamisch.terugleverVergoeding", terugval: 0.05 },
      /* Wat het gezin in 2027 zonder batterij voor de stroom zelf betaalt:
         afname maal stroomprijs, min teruglevering maal vergoeding. */
      zonder: {
        som: (k) => {
          const s = k.STANDAARD, eigen = s.eigenVerbruikPct / 100;
          return Math.round((s.jaarVerbruik - s.opwek * eigen) * s.stroomprijs - s.opwek * (1 - eigen) * k.TERUGLEVERING.dynamisch.terugleverVergoeding + 1e-9);
        },
        terugval: 433,
      },
      besparing: { data: "rekenvoorbeeld.besparing" },
      prijs: { data: "rekenvoorbeeld.prijs" },
      capaciteit: { data: "rekenvoorbeeld.capaciteit" },
      tvtMidden: { data: "rekenvoorbeeld.tvtMidden" },
      tvtLaag: { data: "rekenvoorbeeld.tvtLaag" },
      tvtHoog: { data: "rekenvoorbeeld.tvtHoog" },
      met: { van: (g) => g.zonder - g.besparing },
      prijsMin: { van: (g) => -g.prijs },
    },
    cta: {
      tekst: "Vul je eigen getallen in",
      href: { batterijmaatje: "#rekenformulier", standaard: "https://batterijmaatje.nl/rekenmodule.html" },
    },
    bron: "Rekenvoorbeeld, aannames: {jaarverbruik:heel} kWh verbruik, {opwek:heel} kWh zonnestroom per jaar, waarvan {eigenVerbruik:kaal}% direct zelf gebruikt; stroom {stroomprijs:euro} per kWh, teruglevering {tlvDyn:euro} per kWh bij een dynamisch contract; vaste leverings- en netbeheerkosten tellen niet mee. Besparing, prijs en terugverdientijd komen uit het rekenvoorbeeld hieronder, met 2% capaciteitsverlies per jaar. Verwachte levensduur 10 tot 15 jaar: in metingen bij huishoudens verloren thuisbatterijen 2 tot 3 procentpunt capaciteit per jaar (<a href=\"https://www.nature.com/articles/s41560-024-01620-9\">RWTH Aachen, Nature Energy 2024</a>), de <a href=\"https://www.consumentenbond.nl/zonnepanelen/thuisbatterij\">Consumentenbond</a> gaat uit van gemiddeld 15 jaar. Garantie is meestal 10 jaar, dat is een ondergrens en geen levensduur (<a href=\"uitleg.html#waarom-toch\">uitleg</a>).",
    tekstversie: "In dit rekenvoorbeeld gebruikt een gezin met 10 zonnepanelen {jaarverbruik:heel} kWh stroom per jaar en heeft het een dynamisch contract. Nu, met salderen, betaalt het voor de stroom zelf bijna niets. Vanaf 2027 kost dezelfde stroom zo'n {zonder:euroheel} per jaar, omdat teruggeleverde stroom nog maar {tlvDyn:cent} cent per kWh oplevert. Met een batterij van {capaciteit:komma} kWh daalt dat naar zo'n {met:euroheel}, een besparing van {besparing:euroheel} per jaar. De batterij kost {prijs:euroheel}; in het middenscenario is dat na ruim {tvtMidden:omlaag} jaar terugverdiend, maar met andere aannames is het {tvtLaag:heel} tot {tvtHoog:heel} jaar. Een thuisbatterij gaat naar verwachting 10 tot 15 jaar mee; de garantie van meestal 10 jaar is een ondergrens. Ligt jouw uitkomst na die 15 jaar, dan verdien je hem waarschijnlijk niet terug.",
    scene,
    stappen,
  };
});
