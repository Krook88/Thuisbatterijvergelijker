/**
 * Uitleganimatie "Welke grootte past bij jou".
 *
 * Bron: docs/animaties-storyboards.md, animatie batterij-grootte. Tekst,
 * volgorde en duur komen daaruit. Eigen tekenkeuzes staan erbij: de schaal
 * (14 eenheden per kWh) en hoe vol de bakjes in zomer, winter en met een
 * warmtepomp staan. Daar staat geen getal bij.
 *
 * Getallen die veranderen ({naam:vorm}) komen uit de rekenkern, zie
 * docs/uitleganimaties.md.
 */
(function (root, maak) {
  const def = maak();
  if (typeof module === "object" && module.exports) module.exports = def;
  else (root.Uitleganimaties = root.Uitleganimaties || {})[def.id] = def;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  /* Schaal: alle bakjes en batterijen staan op dezelfde bodem, 14 eenheden
     per kWh. Een bakje is 10 kWh hoog. */
  const KWH = 14;
  const BODEM = 214;
  const BAK = 10 * KWH;
  const ZON = 30, MIDDEN = 170, AVOND = 280; // linkerkant van zonbak, batterij, avondbak
  const y = (kwh) => BODEM - kwh * KWH;

  /* Tekenkeuzes zonder getal in beeld. */
  const ZOMER = 10;      // het gele bakje loopt over
  const WINTER = 1.2;    // klein stukje
  const GEMIDDELD = 8;   // stap 7: zonnebakje gemiddeld over het jaar
  const MET_WARMTEPOMP = 9;

  function scene(h) {
    const { el, kleur } = h;
    const inkt = kleur("inkt");
    const lijn = { stroke: inkt, "stroke-width": 2.5, "stroke-linejoin": "round" };
    const label = (x, yy, tekst, extra, ouder) => el("text", Object.assign({ x, y: yy, "font-size": 22, "text-anchor": "middle", fill: inkt, tekst }, extra || {}), ouder);
    const schaal = (e, oorsprong) => { e.style.transformBox = "fill-box"; e.style.transformOrigin = oorsprong || "50% 100%"; return e; };
    const d = {};

    const defs = el("defs");
    const patroon = el("pattern", { id: "ua-arcering-grootte", width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    el("rect", { width: 8, height: 8, fill: "#fff" }, patroon);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 8, stroke: kleur("licht"), "stroke-width": 3 }, patroon);

    /* Een bakje: open bak met een vulling die van onder groeit. */
    function bakje(x, kleurNaam, regels) {
      const g = el("g");
      regels.forEach((r, i) => label(x + 45, 40 + i * 22 - (regels.length - 1) * 22, r, { fill: kleurNaam === "zon" ? kleur("zon-rand") : kleur("net"), "font-weight": 700 }, g));
      const vulling = schaal(el("rect", { x: x + 3, y: y(10), width: 84, height: BAK - 2, fill: kleur(kleurNaam) }, g));
      el("path", Object.assign({ d: `M${x} ${y(10) - 8} V${BODEM} H${x + 90} V${y(10) - 8}`, fill: "none" }, lijn), g);
      return { g, vulling };
    }
    const zon = bakje(ZON, "zon", ["zon over"]);
    d.zonbak = zon.g; d._zonVul = zon.vulling;
    const avond = bakje(AVOND, "net", ["avond", "en nacht"]);
    d.avondbak = avond.g; d._avondVul = avond.vulling;

    /* Een batterij: neutraal grijs omlijnd vat, inhoud in de kleur van de
       stroom. Hoogte volgt de capaciteit. */
    function batterij(x, kwh, naam) {
      const g = el("g");
      const top = y(kwh);
      el("rect", { x: x + 20, y: top - 7, width: 20, height: 7, fill: kleur("licht") }, g);
      const vulling = schaal(el("rect", { x: x + 3, y: top + 3, width: 54, height: kwh * KWH - 6, fill: kleur("zon") }, g));
      el("rect", { x, y: top, width: 60, height: kwh * KWH, fill: "none", stroke: kleur("licht"), "stroke-width": 3, rx: 4 }, g);
      label(x + 30, BODEM + 26, naam, null, g);
      return { g, vulling, top };
    }
    const bat = batterij(MIDDEN, 6, "6 kWh");
    d.batterij = bat.g; d._batVul = bat.vulling;

    /* Stap 3: de streep in het avondbakje. */
    d.streep = el("g");
    const s = y(h.getallen.dagAvond);
    el("line", { x1: AVOND - 8, y1: s, x2: AVOND + 96, y2: s, stroke: inkt, "stroke-width": 2.5, "stroke-dasharray": "6 4" }, d.streep);
    label(AVOND + 45, s - 10, h.getal("dagAvond", "komma") + " kWh", { "font-weight": 700 }, d.streep);

    d.verbruik = el("g");
    label(190, 26, "bij " + h.getal("jaarverbruik", "heel"), null, d.verbruik);
    label(190, 50, "kWh per jaar", null, d.verbruik);

    /* Stap 2: de waterkoker. */
    d.koker = el("g");
    el("path", Object.assign({ d: "M70 200 L82 112 H148 L160 200 Z", fill: "#fff" }, lijn), d.koker);
    el("path", Object.assign({ d: "M82 112 Q115 90 148 112", fill: "none" }, lijn), d.koker);
    el("path", Object.assign({ d: "M154 128 Q186 132 176 180 L160 186", fill: "none" }, lijn), d.koker);
    el("path", Object.assign({ d: "M78 128 L54 108", fill: "none" }, lijn), d.koker);
    el("path", { d: "M96 84 q6 -10 0 -20 M115 80 q6 -10 0 -20 M134 84 q6 -10 0 -20", fill: "none", stroke: kleur("licht"), "stroke-width": 2.5, "stroke-linecap": "round" }, d.koker);
    label(115, BODEM + 26, "1 uur", null, d.koker);
    /* De teller: twee blokjes van 1 kWh. */
    el("rect", { x: 240, y: 104, width: 120, height: 96, fill: "#fff", stroke: inkt, "stroke-width": 2 }, d.koker);
    d._blok1 = el("rect", { x: 258, y: 160, width: 36, height: 30, rx: 2, fill: kleur("net"), stroke: inkt, "stroke-width": 1.2 }, d.koker);
    d._blok2 = el("rect", { x: 306, y: 160, width: 36, height: 30, rx: 2, fill: kleur("net"), stroke: inkt, "stroke-width": 1.2 }, d.koker);
    d._kokerLabel = label(300, 142, "2 kWh", { "font-weight": 700 }, d.koker);
    label(300, BODEM + 26, "teller", null, d.koker);

    /* Zomer en winter. */
    d.zomer = el("g");
    el("circle", { cx: 150, cy: 30, r: 14, fill: kleur("zon"), stroke: kleur("zon-rand"), "stroke-width": 2 }, d.zomer);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      el("line", { x1: 150 + Math.cos(a) * 19, y1: 30 + Math.sin(a) * 19, x2: 150 + Math.cos(a) * 26, y2: 30 + Math.sin(a) * 26, stroke: kleur("zon-rand"), "stroke-width": 2.5, "stroke-linecap": "round" }, d.zomer);
    }
    d.winter = el("g");
    el("path", { d: "M200 16v36M182 34h36M187 21l26 26M213 21l-26 26", stroke: kleur("licht"), "stroke-width": 2.5, "stroke-linecap": "round" }, d.winter);

    d.netlabel = el("g");
    label(AVOND + 45, 82, "net", { fill: kleur("groen-tekst"), "font-weight": 700 }, d.netlabel);

    /* Stap 6: de grote batterij en wat er overblijft. */
    const groot = batterij(ZON + 15, 10, "10 kWh");
    d.groot = groot.g; d._grootVul = groot.vulling;
    d._grootRest = el("rect", { x: ZON + 18, y: y(10) + 3, width: 54, height: (10 - h.getallen.dagAvond) * KWH - 3, fill: "url(#ua-arcering-grootte)" }, d.groot);
    d.prijskaartje = el("g");
    el("path", { d: "M118 48 h44 l10 12 l-10 12 h-44 Z", fill: "#fff", stroke: kleur("net"), "stroke-width": 2.5, "stroke-linejoin": "round" }, d.prijskaartje);
    el("line", { x1: 118, y1: 60, x2: 92, y2: 86, stroke: kleur("net"), "stroke-width": 2 }, d.prijskaartje);
    label(142, 68, "€", { fill: kleur("net"), "font-weight": 700 }, d.prijskaartje);
    label(160, 28, "zo'n " + h.getal("overGroot", "heel") + " kWh over", { "font-weight": 700 }, d.prijskaartje);

    /* Stap 7: de pijl naar het laagste bakje. */
    d.pijl = el("g");
    const punt = y(h.getallen.dagAvond) + 24;
    el("path", { d: `M${MIDDEN + 92} 96 Q${MIDDEN + 96} ${punt} ${AVOND - 8} ${punt}`, fill: "none", stroke: inkt, "stroke-width": 3, "stroke-linecap": "round" }, d.pijl);
    el("path", { d: `M${AVOND - 18} ${punt - 9} L${AVOND - 7} ${punt} L${AVOND - 18} ${punt + 9}`, fill: "none", stroke: inkt, "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" }, d.pijl);
    d.advies = el("g");
    el("rect", { x: MIDDEN - 30, y: 56, width: 120, height: 56, fill: "#fff", stroke: kleur("groen-tekst"), "stroke-width": 2.5, rx: 4 }, d.advies);
    label(MIDDEN + 30, 80, "vaak 5", { fill: kleur("groen-tekst"), "font-weight": 700 }, d.advies);
    label(MIDDEN + 30, 104, "tot 8 kWh", { fill: kleur("groen-tekst"), "font-weight": 700 }, d.advies);

    /* Stap 8: warmtepomp en laadpaal. */
    d.apparaten = el("g");
    el("rect", Object.assign({ x: 150, y: 140, width: 56, height: 74, fill: "#fff" }, lijn), d.apparaten);
    el("circle", { cx: 178, cy: 170, r: 18, fill: "none", stroke: inkt, "stroke-width": 2.5 }, d.apparaten);
    el("path", { d: "M178 152 V188 M160 170 H196", stroke: inkt, "stroke-width": 2 }, d.apparaten);
    el("rect", Object.assign({ x: 220, y: 130, width: 34, height: 84, fill: "#fff" }, lijn), d.apparaten);
    el("rect", { x: 228, y: 142, width: 18, height: 14, fill: kleur("licht") }, d.apparaten);
    el("path", { d: "M254 170 q20 0 20 22 v22", fill: "none", stroke: inkt, "stroke-width": 2.5 }, d.apparaten);
    label(178, BODEM + 26, "warmtepomp", { "font-size": 22 }, d.apparaten);

    return d;
  }

  const vul = (h, e, van, naar, o) => h.beweeg(e, { transform: `scaleY(${van})` }, { transform: `scaleY(${naar})` }, Object.assign({ duur: 1400 }, o));
  const deel = (kwh) => kwh / 10;          // bakjes zijn 10 kWh hoog
  const BASIS = ["zonbak", "avondbak", "batterij"];

  const stappen = [
    {
      duur: 6, toon: BASIS,
      tekst: "Twee dingen bepalen de maat. Hoeveel zon je overhoudt, en hoeveel je 's avonds en 's nachts gebruikt.",
      beeld(d, h) {
        vul(h, d._zonVul, 0, 0, { duur: 1 });
        vul(h, d._avondVul, 0, 0, { duur: 1 });
        vul(h, d._batVul, 0, 0, { duur: 1 });
        h.beweeg(d.zonbak, { opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(0)" }, { vertraging: 200 });
        h.beweeg(d.avondbak, { opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(0)" }, { vertraging: 900 });
        h.beweeg(d.batterij, { opacity: 0 }, { opacity: 1 }, { vertraging: 1800 });
      },
    },
    {
      duur: 6, toon: ["koker"],
      tekst: "Stroom meet je in kWh (kilowattuur). Een waterkoker die een uur aanstaat, gebruikt zo'n 2 kWh.",
      beeld(d, h) {
        h.beweeg(d._blok1, { opacity: 0, transform: "translateY(-20px)" }, { opacity: 1, transform: "translateY(0)" }, { vertraging: 1200 });
        h.beweeg(d._blok2, { opacity: 0, transform: "translateY(-20px)" }, { opacity: 1, transform: "translateY(0)" }, { vertraging: 2700 });
        h.beweeg(d._kokerLabel, { opacity: 0 }, { opacity: 1 }, { vertraging: 3300 });
      },
    },
    {
      duur: 7, toon: [...BASIS, "streep", "verbruik"],
      tekst: "Een gemiddeld huishouden gebruikt buiten de zonuren zo'n {dagAvond:komma} kWh per dag. Meer haalt een batterij er op een gewone dag niet uit.",
      beeld(d, h) {
        vul(h, d._zonVul, 0, 0, { duur: 1 });
        vul(h, d._batVul, 0, 0, { duur: 1 });
        vul(h, d._avondVul, 0, deel(h.getallen.dagAvond), { vertraging: 400, duur: 2200 });
        h.beweeg(d.streep, { opacity: 0 }, { opacity: 1 }, { vertraging: 2600 });
        h.beweeg(d.verbruik, { opacity: 0 }, { opacity: 1 }, { vertraging: 3200 });
      },
    },
    {
      duur: 7, toon: [...BASIS, "zomer", "netlabel"],
      tekst: "In de zomer hou je vaak veel meer zon over. De batterij is dan vol en de rest gaat het net op.",
      beeld(d, h, laag) {
        d._batVul.style.fill = h.kleur("zon");
        vul(h, d._avondVul, 0, 0, { duur: 1 });
        vul(h, d._zonVul, 0, deel(ZOMER), { duur: 1600, vertraging: 200 });
        h.stroom(laag, { route: [[ZON + 88, y(9)], [MIDDEN + 30, y(9)], [MIDDEN + 30, y(6) + 8]], van: "zon", aantal: 3, duur: 1400, tussen: 500, start: 900, herhaal: false });
        vul(h, d._batVul, 0, 1, { vertraging: 1200, duur: 2200 });
        h.stroom(laag, { route: [[ZON + 88, y(10.4)], [MIDDEN + 30, 64], [AVOND + 45, 92]], van: "zon", naar: "groen", wissel: 0.5, aantal: 3, duur: 2000, start: 3400 });
      },
    },
    {
      duur: 6, toon: [...BASIS, "winter"],
      tekst: "In de winter is er veel minder over. Dan raakt ook een kleine batterij vaak niet vol.",
      beeld(d, h, laag) {
        d._batVul.style.fill = h.kleur("zon");
        vul(h, d._avondVul, 0, 0, { duur: 1 });
        vul(h, d._zonVul, 0, deel(WINTER), { duur: 1200, vertraging: 200 });
        h.stroom(laag, { route: [[ZON + 88, y(WINTER) - 6], [MIDDEN, y(WINTER) - 6]], van: "zon", aantal: 1, duur: 1400, start: 1200, herhaal: false });
        vul(h, d._batVul, 0, 0.2, { vertraging: 2200, duur: 1600 });
      },
    },
    {
      duur: 8, toon: ["avondbak", "batterij", "groot", "streep", "prijskaartje"],
      tekst: "Een batterij van 10 kWh houdt dan elke dag zo'n {overGroot:heel} kWh over. Die opslag betaal je wel, maar hij levert niets op.",
      beeld(d, h) {
        const gebruikt = h.getallen.dagAvond;
        d._batVul.style.fill = h.kleur("groen");
        d._grootVul.style.fill = h.kleur("groen");
        vul(h, d._avondVul, 0, deel(gebruikt), { duur: 1600, vertraging: 1200 });
        h.beweeg(d.groot, { opacity: 0, transform: "translateX(-40px)" }, { opacity: 1, transform: "translateX(0)" }, { duur: 900, vertraging: 200 });
        vul(h, d._batVul, 0, Math.min(1, gebruikt / 6), { duur: 1600, vertraging: 1200 });
        vul(h, d._grootVul, 0, gebruikt / 10, { duur: 1600, vertraging: 1200 });
        h.beweeg(d._grootRest, { opacity: 0 }, { opacity: 1 }, { vertraging: 3200 });
        h.beweeg(d.prijskaartje, { opacity: 0 }, { opacity: 1 }, { vertraging: 4200 });
      },
    },
    {
      duur: 6, toon: [...BASIS, "streep", "pijl", "advies"],
      tekst: "Kies dus niet groter dan het kleinste bakje. Voor veel huizen met 10 panelen is dat 5 tot 8 kWh.",
      beeld(d, h) {
        d._batVul.style.fill = h.kleur("zon");
        vul(h, d._zonVul, 0, deel(GEMIDDELD), { duur: 1200 });
        vul(h, d._avondVul, 0, deel(h.getallen.dagAvond), { duur: 1200 });
        vul(h, d._batVul, 0, 0, { duur: 1 });
        h.beweeg(d.pijl, { opacity: 0 }, { opacity: 1 }, { vertraging: 1400 });
        h.beweeg(d.advies, { opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "scale(1)" }, { vertraging: 2600 });
      },
    },
    {
      duur: 6, toon: ["avondbak", "apparaten"], cta: true,
      tekst: "Met een warmtepomp gebruik je meer, en past een grotere batterij. Vul je eigen verbruik in de keuzehulp in.",
      beeld(d, h) {
        h.beweeg(d.apparaten, { opacity: 0, transform: "translateX(-30px)" }, { opacity: 1, transform: "translateX(0)" }, { duur: 900, vertraging: 200 });
        vul(h, d._avondVul, deel(h.getallen.dagAvond), deel(MET_WARMTEPOMP), { vertraging: 1200, duur: 2200 });
      },
    },
  ];

  return {
    id: "batterij-grootte",
    titel: "Welke grootte past bij jou",
    sites: ["batterijmaatje"],
    viewBox: "24 0 352 250",
    getallen: {
      jaarverbruik: { uit: "STANDAARD.jaarVerbruik", terugval: 2900 },
      buitenZon: { uit: "AANDEEL_BUITEN_ZON", terugval: 0.7 },
      dagAvond: { som: (k) => Math.round(k.STANDAARD.jaarVerbruik * k.AANDEEL_BUITEN_ZON / 365 * 10) / 10, terugval: 5.6 },
      opwekPaneel: { som: (k) => k.STANDAARD.opwek / 10, terugval: 350 },
      eigenVerbruik: { uit: "STANDAARD.eigenVerbruikPct", terugval: 30 },
      overGroot: { van: (g) => Math.round(10 - g.dagAvond) },
    },
    cta: {
      tekst: "Naar de keuzehulp",
      href: { batterijmaatje: "#adviesFormulier", standaard: "https://batterijmaatje.nl/advies.html" },
    },
    bron: 'Rekenvoorbeeld, aannames: {jaarverbruik:heel} kWh stroom per jaar, waarvan {buitenZon:procent}% buiten de zonuren, dus {dagAvond:komma} kWh per dag; een waterkoker van 2.000 watt; 10 zonnepanelen van {opwekPaneel:heel} kWh per jaar, waarvan {eigenVerbruik:kaal}% direct zelf gebruikt. Dat zijn de standaardwaarden van de rekenmodule. In december maken panelen ongeveer 2% van hun jaaropbrengst (<a href="https://www.anwb.nl/energie/zonnepanelen/wat-is-de-opbrengst-van-zonnepanelen">ANWB</a>).',
    tekstversie: "De maat van een thuisbatterij hangt af van twee dingen, namelijk hoeveel zonnestroom je overhoudt en hoeveel stroom je 's avonds en 's nachts gebruikt. Stroom meet je in kWh; een waterkoker die een uur aanstaat gebruikt er ongeveer 2. Een huishouden dat {jaarverbruik:heel} kWh per jaar gebruikt, verbruikt buiten de zonuren zo'n {dagAvond:komma} kWh per dag, en meer haalt een batterij er op een gewone dag niet uit. In de zomer hou je vaak veel meer zon over, in de winter veel minder. Een batterij van 10 kWh houdt bij dit verbruik elke dag zo'n {overGroot:heel} kWh over die je wel betaalt; kies daarom niet groter dan het kleinste van de twee, voor veel huizen 5 tot 8 kWh. Met een warmtepomp of elektrische auto gebruik je meer, en dan past een grotere batterij.",
    scene,
    stappen,
  };
});
