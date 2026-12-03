/**
 * Uitleganimatie "Drie manieren van aansluiten".
 *
 * Bron: docs/animaties-storyboards.md, animatie aansluiting-drie-soorten.
 * Tekst, volgorde en duur komen daaruit.
 *
 * Getallen. Prijzen en capaciteiten komen uit de vergelijker, via
 * data/animatie-getallen.json; genereer-batterijpaginas.mjs schrijft die elke
 * dag, in dezelfde run als wat-kost-een-thuisbatterij.html.
 */
(function (root, maak) {
  const def = maak();
  if (typeof module === "object" && module.exports) module.exports = def;
  else (root.Uitleganimaties = root.Uitleganimaties || {})[def.id] = def;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  const DRAAD = 48;                  // hoogte van de draad panelen, omvormer, meterkast
  const KAST = { x: 262, y: 14, b: 76, h: 110 };
  const OMV = { x: 140, y: 26, b: 56, h: 44 };
  const STOP = [208, 196];           // stopcontact

  function scene(h) {
    const { el, kleur } = h;
    const inkt = kleur("inkt");
    const lijn = { stroke: inkt, "stroke-width": 2.5, "stroke-linejoin": "round" };
    const label = (x, y, tekst, extra, ouder) => el("text", Object.assign({ x, y, "font-size": 22, "text-anchor": "middle", fill: inkt, tekst }, extra || {}), ouder);
    const d = {};

    /* Vast decor: panelen, draad, meterkast, net. */
    d.decor = el("g");
    for (let i = 0; i < 3; i++) el("rect", { x: 20 + i * 30, y: 30, width: 26, height: 36, fill: inkt, opacity: ".8", stroke: inkt, "stroke-width": 1.5 }, d.decor);
    label(63, 92, "panelen", null, d.decor);
    el("line", { x1: 108, y1: DRAAD, x2: KAST.x, y2: DRAAD, stroke: kleur("licht"), "stroke-width": 2 }, d.decor);
    el("rect", Object.assign({ x: KAST.x, y: KAST.y, width: KAST.b, height: KAST.h, fill: "#fff" }, lijn), d.decor);
    el("rect", { x: KAST.x + 14, y: KAST.y + 14, width: 48, height: 26, fill: kleur("licht"), opacity: ".5" }, d.decor);
    label(KAST.x + KAST.b / 2, KAST.y + KAST.h + 24, "meterkast", null, d.decor);
    el("line", { x1: KAST.x + KAST.b, y1: DRAAD, x2: 384, y2: DRAAD, stroke: kleur("licht"), "stroke-width": 2 }, d.decor);
    label(366, DRAAD - 12, "net", null, d.decor);
    /* Het huis: een vloer en een stopcontact. */
    el("line", { x1: 10, y1: 232, x2: 384, y2: 232, stroke: inkt, "stroke-width": 2 }, d.decor);
    el("path", { d: `M${KAST.x} 104 H${STOP[0]} V${STOP[1] - 14}`, fill: "none", stroke: kleur("licht"), "stroke-width": 2 }, d.decor);
    el("rect", Object.assign({ x: STOP[0] - 14, y: STOP[1] - 14, width: 28, height: 28, rx: 4, fill: "#fff" }, lijn), d.decor);
    el("circle", { cx: STOP[0] - 5, cy: STOP[1], r: 2.5, fill: inkt }, d.decor);
    el("circle", { cx: STOP[0] + 5, cy: STOP[1], r: 2.5, fill: inkt }, d.decor);

    /* De omvormer van de panelen. */
    d.omvormer = el("g");
    el("rect", Object.assign({ x: OMV.x, y: OMV.y, width: OMV.b, height: OMV.h, fill: "#fff" }, lijn), d.omvormer);
    el("path", { d: `M${OMV.x + 12} ${OMV.y + 30} q8 -14 16 0 t16 0`, fill: "none", stroke: inkt, "stroke-width": 2 }, d.omvormer);
    label(OMV.x + OMV.b / 2, OMV.y + OMV.h + 24, "omvormer", null, d.omvormer);

    /* Stap 2 en 3: de stekkerbatterij en de P1-meter. */
    const batterij = (x, y, ouder) => {
      el("rect", { x: x + 14, y: y - 6, width: 16, height: 6, fill: kleur("licht") }, ouder);
      el("rect", { x, y, width: 44, height: 64, rx: 4, fill: "#fff", stroke: kleur("licht"), "stroke-width": 3 }, ouder);
      return el("rect", { x: x + 4, y: y + 18, width: 36, height: 42, fill: kleur("groen") }, ouder);
    };
    d.stekker = el("g");
    batterij(112, 164, d.stekker);
    el("path", { d: `M156 200 C176 200 176 ${STOP[1]} ${STOP[0] - 14} ${STOP[1]}`, fill: "none", stroke: inkt, "stroke-width": 2.5 }, d.stekker);
    d.p1 = el("g");
    el("rect", { x: KAST.x + 46, y: KAST.y + 48, width: 26, height: 18, rx: 2, fill: kleur("zon"), stroke: inkt, "stroke-width": 1.5 }, d.p1);
    label(KAST.x + 34, KAST.y + 64, "P1", { "font-weight": 700, "text-anchor": "end" }, d.p1);
    d._golf = el("g", null, d.p1);
    for (const r of [12, 22, 32]) el("path", { d: `M${KAST.x + 46 - r * 0.7} ${KAST.y + 80 + r * 0.7} a${r} ${r} 0 0 1 ${r * 0.7} ${r * 0.7}`, fill: "none", stroke: kleur("zon-rand"), "stroke-width": 2.5, "stroke-linecap": "round", transform: `rotate(90 ${KAST.x + 46} ${KAST.y + 80})` }, d._golf);
    el("path", { d: `M${KAST.x + 30} ${KAST.y + 96} Q200 140 160 166`, fill: "none", stroke: kleur("zon-rand"), "stroke-width": 2, "stroke-dasharray": "4 6" }, d.p1);

    /* Stap 3: 800 watt en de kookplaat. */
    d.watt = el("g");
    el("rect", { x: 40, y: 140, width: 60, height: 14, fill: "#fff", stroke: inkt, "stroke-width": 2 }, d.watt);
    d._meter = el("rect", { x: 42, y: 142, width: 56, height: 10, fill: kleur("groen") }, d.watt);
    d._meter.style.transformBox = "fill-box"; d._meter.style.transformOrigin = "0 50%";
    label(70, 130, "800 W", { "font-weight": 700, fill: kleur("groen-tekst") }, d.watt);
    d.kookplaat = el("g");
    el("rect", Object.assign({ x: 250, y: 184, width: 84, height: 30, fill: "#fff" }, lijn), d.kookplaat);
    for (const cx of [272, 312]) el("circle", { cx, cy: 199, r: 9, fill: "none", stroke: kleur("net"), "stroke-width": 2.5 }, d.kookplaat);
    label(292, 256, "koken", null, d.kookplaat);

    /* Stap 4: AC-gekoppeld, met een eigen omvormer. */
    d.ac = el("g");
    el("rect", Object.assign({ x: OMV.x, y: 112, width: OMV.b, height: 36, fill: "#fff" }, lijn), d.ac);
    el("path", { d: `M${OMV.x + 12} 134 q8 -12 16 0 t16 0`, fill: "none", stroke: inkt, "stroke-width": 2 }, d.ac);
    el("path", { d: `M${OMV.x + OMV.b} 130 H${KAST.x}`, fill: "none", stroke: kleur("licht"), "stroke-width": 2 }, d.ac);
    d._acVul = batterij(OMV.x + 6, 162, d.ac);
    el("line", { x1: OMV.x + 28, y1: 148, x2: OMV.x + 28, y2: 156, stroke: inkt, "stroke-width": 2.5 }, d.ac);
    d.installateur = el("g", { transform: `translate(${KAST.x + KAST.b + 2} 136) scale(1.8)` });
    el("path", { d: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z", fill: "none", stroke: inkt, "stroke-width": 1.4, "stroke-linecap": "round", "stroke-linejoin": "round" }, d.installateur);

    /* Stap 5: hybride, één omvormer voor alles. */
    d.hybride = el("g");
    el("rect", Object.assign({ x: OMV.x - 14, y: OMV.y - 6, width: OMV.b + 28, height: OMV.h + 12, fill: "#fff" }, lijn), d.hybride);
    label(OMV.x + OMV.b / 2, OMV.y + 18, "hybride", { "font-weight": 700, "font-size": 22 }, d.hybride);
    el("path", { d: `M${OMV.x + 16} ${OMV.y + 38} q6 -10 12 0 t12 0 t12 0`, fill: "none", stroke: inkt, "stroke-width": 2 }, d.hybride);
    label(OMV.x + OMV.b / 2, OMV.y + OMV.h + 30, "omvormer", null, d.hybride);
    el("line", { x1: OMV.x + 28, y1: OMV.y + OMV.h + 36, x2: OMV.x + 28, y2: 156, stroke: inkt, "stroke-width": 2.5 }, d.hybride);
    d._hyVul = batterij(OMV.x + 6, 162, d.hybride);

    /* Stap 6: drie soorten naast elkaar. */
    d.soorten = el("g");
    const kolom = (x, naam) => { label(x, 34, naam, { "font-weight": 700 }, d.soorten); };
    kolom(62, "stekker"); kolom(212, "AC"); kolom(322, "hybride");
    el("line", { x1: 132, y1: 14, x2: 132, y2: 240, stroke: kleur("licht"), "stroke-width": 1.5 }, d.soorten);
    for (const x of [40, 190, 300]) batterij(x, 58, d.soorten);
    el("path", { d: "M170 138 v8 H364 v-8 M267 146 v8", fill: "none", stroke: inkt, "stroke-width": 2 }, d.soorten);
    d._prijsStekker = el("g", null, d.soorten);
    label(62, 160, h.getal("stekkerVan", "euroheel") + " tot", { "font-weight": 700 }, d._prijsStekker);
    label(62, 184, h.getal("stekkerTot", "euroheel"), { "font-weight": 700 }, d._prijsStekker);
    label(62, 218, "tot " + h.getal("kwhStekker", "heel") + " kWh", null, d._prijsStekker);
    d._prijsVast = el("g", null, d.soorten);
    label(267, 184, h.getal("vastVan", "euroheel") + " tot " + h.getal("vastTot", "euroheel"), { "font-weight": 700 }, d._prijsVast);
    label(267, 218, "tot ruim " + h.getal("kwhVast", "omlaag") + " kWh", null, d._prijsVast);

    /* Stap 7: eerst aansluiten, dan maat. */
    d.volgorde = el("g");
    const vak = (y, nr, tekst) => {
      el("rect", { x: 60, y, width: 270, height: 56, rx: 4, fill: "#fff", stroke: kleur("groen-tekst"), "stroke-width": 2.5 }, d.volgorde);
      el("circle", { cx: 88, cy: y + 28, r: 16, fill: kleur("groen-tekst") }, d.volgorde);
      label(88, y + 35, nr, { fill: "#fff", "font-weight": 700 }, d.volgorde);
      label(118, y + 36, tekst, { "text-anchor": "start", "font-weight": 700 }, d.volgorde);
    };
    vak(40, "1", "Hoe sluit hij aan?");
    vak(150, "2", "Hoe groot?");
    el("path", { d: "M195 102 V140 M183 128 L195 142 L207 128", fill: "none", stroke: inkt, "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" }, d.volgorde);
    return d;
  }

  const verschijn = (h, e, vertraging) => h.beweeg(e, { opacity: 0 }, { opacity: 1 }, { vertraging });
  const zonNaarHuis = (h, laag, start) => {
    h.stroom(laag, { route: [[106, DRAAD], [KAST.x, DRAAD]], van: "zon", naar: "groen", wissel: 0.38, aantal: 3, duur: 2400, start: start || 0 });
  };

  const stappen = [
    {
      duur: 6, toon: ["decor", "omvormer"],
      tekst: "Je zonnepanelen hangen aan een omvormer. Die maakt van zonnestroom gewone stroom voor je huis.",
      beeld(d, h, laag) {
        zonNaarHuis(h, laag, 400);
      },
    },
    {
      duur: 7, toon: ["decor", "omvormer", "stekker", "p1"],
      tekst: "Een stekkerbatterij steek je zelf in het stopcontact. Een kastje op je slimme meter vertelt hem wanneer hij moet laden.",
      beeld(d, h) {
        h.beweeg(d.stekker, { opacity: 0, transform: "translateX(-24px)" }, { opacity: 1, transform: "translateX(0)" }, { vertraging: 300 });
        verschijn(h, d.p1, 2200);
        h.verloop(d._golf, [[0, "0"], [0.4, "1"], [0.6, ".3"], [0.8, "1"], [1, "1"]], "opacity", 4000);
      },
    },
    {
      duur: 6, toon: ["decor", "omvormer", "stekker", "watt", "kookplaat"],
      tekst: "Op een gewone groep levert hij tot 800 watt. Voor koken en wassen tegelijk komt de rest van het net.",
      beeld(d, h, laag) {
        h.beweeg(d._meter, { transform: "scaleX(0)" }, { transform: "scaleX(1)" }, { vertraging: 300, duur: 1600 });
        h.stroom(laag, { route: [[156, 214], [250, 214]], van: "groen", aantal: 2, duur: 1800, start: 1200 });
        h.stroom(laag, { route: [[KAST.x + KAST.b, 100], [362, 100], [362, 199], [336, 199]], van: "net", aantal: 3, duur: 1800, start: 2400 });
      },
    },
    {
      duur: 7, toon: ["decor", "omvormer", "ac", "installateur"],
      tekst: "Een AC-gekoppelde batterij krijgt een eigen omvormer, naast die van je panelen. Een installateur sluit hem aan in de meterkast.",
      beeld(d, h, laag) {
        h.beweeg(d.ac, { opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "translateY(0)" }, { vertraging: 300, duur: 900 });
        verschijn(h, d.installateur, 2000);
        zonNaarHuis(h, laag, 1200);
      },
    },
    {
      duur: 7, toon: ["decor", "hybride"],
      tekst: "Een hybride batterij werkt met één nieuwe omvormer voor panelen en batterij. Handig als je omvormer toch vervangen moet.",
      beeld(d, h, laag) {
        h.beweeg(d.omvormer, { opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-20px)" }, { duur: 800, vertraging: 200 });
        verschijn(h, d.hybride, 1200);
        h.stroom(laag, { route: [[106, DRAAD], [OMV.x - 14, DRAAD]], van: "zon", aantal: 2, duur: 1200, start: 2200 });
        h.stroom(laag, { route: [[OMV.x + 28, OMV.y + OMV.h + 36], [OMV.x + 28, 170]], van: "zon", aantal: 1, duur: 1200, start: 2800 });
        h.stroom(laag, { route: [[OMV.x + OMV.b + 14, DRAAD], [KAST.x, DRAAD]], van: "groen", aantal: 2, duur: 1400, start: 3400 });
      },
    },
    {
      duur: 8, toon: ["soorten"],
      tekst: "Een stekkerbatterij kost compleet {stekkerVan:euroheel} tot {stekkerTot:euroheel}. Met installateur betaal je {vastVan:euroheel} tot {vastTot:euroheel}, voor meer opslag en vermogen.",
      beeld(d, h) {
        verschijn(h, d._prijsStekker, 1200);
        verschijn(h, d._prijsVast, 3600);
      },
    },
    {
      duur: 6, toon: ["volgorde"], cta: true,
      tekst: "Kies eerst hoe hij aansluit, dan pas hoe groot. Per kWh is een stekkerbatterij meestal goedkoper.",
      beeld(d, h) {
        verschijn(h, d.volgorde, 200);
      },
    },
  ];

  return {
    id: "aansluiting-drie-soorten",
    titel: "Drie manieren van aansluiten",
    sites: ["batterijmaatje"],
    viewBox: "16 0 366 262",
    getallen: {
      stekkerVan: { data: "vergelijker.stekkerCompleetVan" },
      stekkerTot: { data: "vergelijker.stekkerCompleetTot" },
      vastVan: { data: "vergelijker.vastCompleetVan" },
      vastTot: { data: "vergelijker.vastCompleetTot" },
      kwhStekker: { data: "vergelijker.maxKwhStekker" },
      kwhVast: { data: "vergelijker.maxKwhVast" },
    },
    cta: {
      tekst: "Naar de vergelijker",
      href: { batterijmaatje: "/", standaard: "https://batterijmaatje.nl/" },
    },
    bron: 'Bron: de prijzen in de vergelijker op deze site, dagelijks bijgewerkt (zie <a href="/wat-kost-een-thuisbatterij.html">wat kost een thuisbatterij</a>). 800 watt is de grens voor een batterij op een gewone groep, zie <a href="/thuisbatterij-met-stekker.html">thuisbatterij met stekker</a>.',
    tekstversie: "Je zonnepanelen hangen aan een omvormer, die zonnestroom omzet in gewone stroom voor je huis. Een stekkerbatterij steek je zelf in het stopcontact; een kastje op je slimme meter (de P1-meter) vertelt hem wanneer hij moet laden, en op een gewone groep levert hij tot 800 watt. Een AC-gekoppelde batterij krijgt een eigen omvormer naast die van je panelen en wordt door een installateur in de meterkast aangesloten. Een hybride batterij werkt met één nieuwe omvormer voor panelen en batterij, handig als je omvormer toch vervangen moet. Een stekkerbatterij kost compleet {stekkerVan:euroheel} tot {stekkerTot:euroheel}, een batterij met installateur {vastVan:euroheel} tot {vastTot:euroheel}. Kies eerst hoe hij aansluit en dan pas hoe groot.",
    scene,
    stappen,
  };
});
