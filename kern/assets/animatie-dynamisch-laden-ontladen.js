/**
 * Uitleganimatie "Dynamisch contract: goedkoop laden, duur gebruiken".
 *
 * Bron: docs/animaties-storyboards.md, animatie dynamisch-laden-ontladen.
 * Tekst, volgorde en duur komen daaruit.
 *
 * Getallen. De voorbeelddag is dezelfde als de prijsgrafiek op uitleg.html
 * (via data/animatie-getallen.json). Stroomprijs, rendement en de opbrengst
 * zonder zonnepanelen rekent de rekenkern, zoals de tabel op
 * thuisbatterij-dynamisch-contract.html.
 *
 * Eigen tekenkeuze: de vlakkere lijn in stap 7 is de voorbeelddag met een
 * derde van de uitslag. Daar staat geen getal bij.
 */
(function (root, maak) {
  const def = maak();
  if (typeof module === "object" && module.exports) module.exports = def;
  else (root.Uitleganimaties = root.Uitleganimaties || {})[def.id] = def;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  const X = (u) => 44 + u * 10.5;          // uur 0 tot 24
  const Y = (p) => 210 - p * 400;          // prijs per kWh
  const BAT = { x: 322, y: 112, b: 46, h: 92 };
  const VOORBEELD_KWH = 4.6;               // batterij zonder zonnepanelen, zoals thuisbatterij-zonder-zonnepanelen.html
  const VLAKKER = 1 / 3;

  function scene(h) {
    const { el, kleur, getallen: g } = h;
    const inkt = kleur("inkt");
    const lijn = { stroke: inkt, "stroke-width": 2.5, "stroke-linejoin": "round" };
    const label = (x, y, tekst, extra, ouder) => el("text", Object.assign({ x, y, "font-size": 22, "text-anchor": "middle", fill: inkt, tekst }, extra || {}), ouder);
    const d = {};
    const prijzen = g.prijzen;
    const lijnVan = (rij) => rij.map((p, u) => `${X(u + 0.5)},${Y(p)}`).join(" ");

    /* Assen. */
    d.assen = el("g");
    el("line", { x1: X(0), y1: Y(0), x2: X(24), y2: Y(0), stroke: inkt, "stroke-width": 2 }, d.assen);
    for (const [u, t] of [[0, "0"], [12, "12"], [24, "24 uur"]]) {
      el("line", { x1: X(u), y1: Y(0), x2: X(u), y2: Y(0) + 6, stroke: inkt, "stroke-width": 2 }, d.assen);
      label(X(u), Y(0) + 28, t, u === 24 ? { "text-anchor": "end" } : null, d.assen);
    }

    /* Huis en batterij rechts. */
    d.huis = el("g");
    el("rect", Object.assign({ x: 320, y: 46, width: 52, height: 40, fill: "#fff" }, lijn), d.huis);
    el("polygon", Object.assign({ points: "314,48 346,18 378,48", style: "fill:var(--kleur-primair-licht)" }, lijn), d.huis);
    d._panelen = el("polygon", { points: "349,22 372,42 366,46 343,26", fill: inkt }, d.huis);
    el("rect", { x: BAT.x + 15, y: BAT.y - 6, width: 16, height: 6, fill: kleur("licht") }, d.huis);
    el("rect", { x: BAT.x, y: BAT.y, width: BAT.b, height: BAT.h, rx: 4, fill: "#fff", stroke: kleur("licht"), "stroke-width": 3 }, d.huis);
    const vul = (y, hoogte, k) => {
      const r = el("rect", { x: BAT.x + 4, y, width: BAT.b - 8, height: hoogte, fill: kleur(k) }, d.huis);
      r.style.transformBox = "fill-box"; r.style.transformOrigin = "50% 100%";
      return r;
    };
    const binnen = BAT.h - 8;
    d._vulNet = vul(BAT.y + 4 + binnen / 2, binnen / 2, "net");
    d._vulZon = vul(BAT.y + 4, binnen / 2, "zon");
    d._vulGroen = vul(BAT.y + 4, binnen, "groen");
    d._verlies = el("g", null, d.huis);
    el("rect", { x: BAT.x - 26, y: BAT.y + 30, width: 18, height: 18, rx: 2, fill: "#fff", stroke: kleur("licht"), "stroke-width": 2, "stroke-dasharray": "3 3" }, d._verlies);

    /* Vast: één prijs. */
    d.vast = el("g");
    el("line", { x1: X(0), y1: Y(g.stroomprijs), x2: X(24), y2: Y(g.stroomprijs), stroke: kleur("vast"), "stroke-width": 3 }, d.vast);
    label(X(0) + 2, Y(g.stroomprijs) - 10, h.getal("stroomprijs", "euro"), { "text-anchor": "start", fill: kleur("vast"), "font-weight": 700 }, d.vast);

    /* Dynamisch: de voorbeelddag. */
    d.dynamisch = el("g");
    d._dyn = el("polyline", { points: lijnVan(prijzen), fill: "none", stroke: kleur("dynamisch"), "stroke-width": 3.5, "stroke-linejoin": "round", pathLength: 1, "stroke-dasharray": "1 1" }, d.dynamisch);
    const uLaag = prijzen.indexOf(g.laag), uHoog = prijzen.indexOf(g.hoog);
    d.prijsLabels = el("g");
    label(X(uLaag + 0.5), Y(g.laag) + 28, h.getal("laag", "euro"), { fill: kleur("dynamisch"), "font-weight": 700 }, d.prijsLabels);
    label(X(uHoog + 0.5), Y(g.hoog) - 12, h.getal("hoog", "euro"), { fill: kleur("dynamisch"), "font-weight": 700 }, d.prijsLabels);

    /* Stap 3: morgen. */
    d.morgen = el("g");
    el("rect", { x: 96, y: 4, width: 120, height: 66, fill: "#fff", stroke: inkt, "stroke-width": 2 }, d.morgen);
    el("rect", { x: 96, y: 4, width: 120, height: 12, fill: inkt }, d.morgen);
    label(156, 38, "morgen", { "font-weight": 700 }, d.morgen);
    el("polyline", { points: prijzen.map((p, u) => `${104 + u * 4.4},${70 - p * 60}`).join(" "), fill: "none", stroke: kleur("dynamisch"), "stroke-width": 2 }, d.morgen);

    /* Stap 4 en 5: de goedkope en de dure uren. */
    const band = (van, tot, k, ouder) => el("rect", { x: X(van), y: 20, width: X(tot) - X(van), height: Y(0) - 20, fill: kleur(k), "fill-opacity": ".16" }, ouder);
    d.goedkoop = el("g");
    d._nacht = band(1, 6, "dynamisch", d.goedkoop);
    d._middag = band(11, 16, "dynamisch", d.goedkoop);
    d.duur = el("g");
    band(17, 21, "net", d.duur);

    /* Stap 6: het sommetje. */
    d.som = el("g");
    el("rect", { x: 38, y: 20, width: 264, height: 176, rx: 4, fill: "#fff", stroke: inkt, "stroke-width": 2 }, d.som);
    d._som1 = label(56, 56, `${h.getal("hoog", "cent")} − ${h.getal("laag", "cent")} = ${h.getal("verschil", "cent")} cent`, { "text-anchor": "start", "font-weight": 700 }, d.som);
    d._som2 = label(56, 92, "× 5 kWh", { "text-anchor": "start" }, d.som);
    d._som3 = label(56, 128, `− ${h.getal("verlies", "kaal")}% verlies`, { "text-anchor": "start" }, d.som);
    d._som4 = label(56, 172, "≈ € 1 per dag", { "text-anchor": "start", "font-weight": 700, fill: kleur("groen-tekst") }, d.som);

    /* Stap 7: een vlakke dag. */
    const gemiddeld = prijzen.reduce((a, b) => a + b, 0) / prijzen.length;
    d.vlak = el("g");
    el("polyline", { points: lijnVan(prijzen.map((p) => gemiddeld + (p - gemiddeld) * VLAKKER)), fill: "none", stroke: kleur("dynamisch"), "stroke-width": 3.5, "stroke-linejoin": "round" }, d.vlak);
    d.krimp = el("g");
    label(X(0) + 2, 34, "per dag", { "text-anchor": "start" }, d.krimp);
    d._geld = el("rect", { x: X(0) + 90, y: 18, width: 120, height: 20, fill: kleur("groen") }, d.krimp);
    d._geld.style.transformBox = "fill-box"; d._geld.style.transformOrigin = "0 50%";
    label(BAT.x + 23, BAT.y + BAT.h + 26, "verlies", { fill: kleur("licht") }, d.krimp);

    /* Stap 8: zonder zonnepanelen. */
    d.zonder = el("g");
    const kaart = (x, naam, k, bedrag, bedragKleur, rij) => {
      el("rect", { x, y: 72, width: 166, height: 170, rx: 4, fill: "#fff", stroke: kleur(k), "stroke-width": 2.5 }, d.zonder);
      label(x + 83, 100, naam, { fill: kleur(k), "font-weight": 700 }, d.zonder);
      el("polyline", { points: rij.map((p, u) => `${x + 14 + u * 6},${170 - p * 120}`).join(" "), fill: "none", stroke: kleur(k), "stroke-width": 3 }, d.zonder);
      label(x + 83, 200, bedrag, { fill: kleur(bedragKleur), "font-weight": 700 }, d.zonder);
      label(x + 83, 226, "per jaar", null, d.zonder);
    };
    kaart(22, "vast", "vast", h.getal("zonderVast", "euroheel"), "net", prijzen.map(() => g.stroomprijs));
    kaart(204, "dynamisch", "dynamisch", h.getal("zonderDyn", "euroheel"), "groen-tekst", prijzen);
    d.dakZonder = el("g");
    el("rect", Object.assign({ x: 174, y: 32, width: 52, height: 30, fill: "#fff" }, lijn), d.dakZonder);
    el("polygon", Object.assign({ points: "168,34 200,6 232,34", style: "fill:var(--kleur-primair-licht)" }, lijn), d.dakZonder);
    d._dakPanelen = el("polygon", { points: "203,10 226,28 220,32 197,14", fill: inkt }, d.dakZonder);

    return d;
  }

  const verschijn = (h, e, vertraging) => h.beweeg(e, { opacity: 0 }, { opacity: 1 }, { vertraging });
  const vul = (h, e, van, naar, o) => h.beweeg(e, { transform: `scaleY(${van})` }, { transform: `scaleY(${naar})` }, Object.assign({ duur: 1400 }, o));
  const GRAFIEK = ["assen", "huis", "vast"];
  const MET_DYN = [...GRAFIEK, "dynamisch", "prijsLabels"];
  function batterij(d, stand) {
    /* Welke vulling zichtbaar is: 'leeg', 'geladen' of 'groen'. */
    d._vulNet.style.opacity = d._vulZon.style.opacity = stand === "geladen" ? "1" : "0";
    d._vulGroen.style.opacity = stand === "groen" ? "1" : "0";
    for (const e of [d._vulNet, d._vulZon, d._vulGroen]) e.style.transform = "";
    d._verlies.style.opacity = "0";
    d._dyn.style.strokeDashoffset = "0";
  }

  const stappen = [
    {
      duur: 6, toon: GRAFIEK,
      tekst: "Bij een vast contract kost stroom elk uur hetzelfde. In dit voorbeeld {stroomprijs:cent} cent per kWh.",
      beeld(d, h) {
        batterij(d, "leeg");
        h.beweeg(d.vast, { opacity: 0, transform: "scaleX(.2)" }, { opacity: 1, transform: "scaleX(1)" }, { vertraging: 400, duur: 1200 });
      },
    },
    {
      duur: 7, toon: MET_DYN,
      tekst: "Bij een dynamisch contract verandert de prijs elk kwartier. Midden op de dag en 's nachts is stroom goedkoop, rond etenstijd duur.",
      beeld(d, h) {
        batterij(d, "leeg");
        h.beweeg(d._dyn, { strokeDashoffset: 1 }, { strokeDashoffset: 0 }, { vertraging: 300, duur: 3600 });
        verschijn(h, d.prijsLabels, 3800);
      },
    },
    {
      duur: 6, toon: [...MET_DYN, "morgen"],
      tekst: "De prijzen voor morgen staan elke middag vast. Een slimme batterij plant daarop vooruit.",
      beeld(d, h) {
        batterij(d, "leeg");
        h.beweeg(d.morgen, { opacity: 0, transform: "translateY(-20px)" }, { opacity: 1, transform: "translateY(0)" }, { vertraging: 400, duur: 900 });
      },
    },
    {
      duur: 7, toon: [...MET_DYN, "goedkoop"],
      tekst: "In de goedkope uren laadt de batterij. Met zonnepanelen is dat vaak je eigen zonnestroom.",
      beeld(d, h, laag) {
        batterij(d, "geladen");
        verschijn(h, d._nacht, 200);
        vul(h, d._vulNet, 0, 1, { vertraging: 600, duur: 1800 });
        h.stroom(laag, { route: [[X(3.5), Y(0.18) + 14], [X(3.5), Y(0) - 10], [BAT.x - 4, Y(0) - 10], [BAT.x - 4, BAT.y + 60]], van: "net", aantal: 2, duur: 1600, start: 400, herhaal: false });
        verschijn(h, d._middag, 2800);
        vul(h, d._vulZon, 0, 1, { vertraging: 3300, duur: 1800 });
        h.stroom(laag, { route: [[346, 30], [346, BAT.y + 10]], van: "zon", aantal: 2, duur: 1400, start: 3200, herhaal: false });
      },
    },
    {
      duur: 7, toon: [...MET_DYN, "duur"],
      tekst: "In de dure uren gebruik je de batterij. Dan hoef je geen dure stroom van het net te halen.",
      beeld(d, h, laag) {
        batterij(d, "groen");
        vul(h, d._vulGroen, 1, 0.15, { vertraging: 900, duur: 4200 });
        h.stroom(laag, { route: [[BAT.x + 23, BAT.y + 2], [BAT.x + 23, 70]], van: "groen", aantal: 3, duur: 1200, tussen: 700, start: 900 });
      },
    },
    {
      duur: 7, toon: [...GRAFIEK, "dynamisch", "som"],
      tekst: "Het verschil is hier {verschil:cent} cent per kWh. Een batterij van 5 kWh haalt zo grofweg een euro per dag.",
      beeld(d, h) {
        batterij(d, "leeg");
        h.beweeg(d.som, { opacity: 0, transform: "translateX(-20px)" }, { opacity: 1, transform: "translateX(0)" }, { vertraging: 200 });
        verschijn(h, d._som2, 1800);
        verschijn(h, d._som3, 3000);
        verschijn(h, d._som4, 4300);
      },
    },
    {
      duur: 7, toon: ["assen", "huis", "vast", "vlak", "krimp"],
      tekst: "Op veel dagen is het verschil kleiner. En bij laden en ontladen gaat zo'n {verlies:kaal} procent van de stroom verloren.",
      beeld(d, h) {
        batterij(d, "groen");
        verschijn(h, d.vlak, 200);
        h.beweeg(d._geld, { transform: "scaleX(1)" }, { transform: "scaleX(.35)" }, { vertraging: 1200, duur: 1800 });
        d._verlies.style.opacity = "1";
        h.beweeg(d._verlies, { opacity: 0, transform: "translateX(30px)" }, { opacity: 1, transform: "translateX(0)" }, { vertraging: 3600, duur: 1200 });
      },
    },
    {
      duur: 7, toon: ["zonder", "dakZonder"],
      tekst: "Zonder zonnepanelen verdient een batterij alleen iets met een dynamisch contract. Met een vast contract kost hij je alleen stroom.",
      beeld(d, h) {
        batterij(d, "leeg");
        h.beweeg(d._dakPanelen, { opacity: 1 }, { opacity: 0 }, { vertraging: 400, duur: 900 });
        verschijn(h, d.zonder, 1200);
      },
    },
  ];

  const zonderPv = (contract) => (k) => Math.round(k.bereken({ heeftPv: false, contract, capaciteit: VOORBEELD_KWH }).totaal);

  return {
    id: "dynamisch-laden-ontladen",
    titel: "Dynamisch contract: goedkoop laden, duur gebruiken",
    sites: ["batterijmaatje"],
    viewBox: "14 0 366 250",
    getallen: {
      stroomprijs: { uit: "STANDAARD.stroomprijs", terugval: 0.30 },
      laadprijs: { uit: "STANDAARD.laadprijs", terugval: 0.15 },
      ontlaadwaarde: { uit: "STANDAARD.ontlaadwaarde", terugval: 0.30 },
      rendement: { uit: "STANDAARD.rendement", terugval: 90 },
      standby: { uit: "STANDAARD.standbyWatt", terugval: 10 },
      jaarverbruik: { uit: "STANDAARD.jaarVerbruik", terugval: 2900 },
      verlies: { som: (k) => 100 - k.STANDAARD.rendement, terugval: 10 },
      zonderVast: { som: zonderPv("vast"), terugval: -26 },
      zonderDyn: { som: zonderPv("dynamisch"), terugval: 148 },
      prijzen: { data: "voorbeelddag.prijzen" },
      laag: { van: (g) => Math.min(...g.prijzen) },
      hoog: { van: (g) => Math.max(...g.prijzen) },
      verschil: { van: (g) => Math.round((g.hoog - g.laag) * 100) / 100 },
      kostVast: { van: (g) => -g.zonderVast },
    },
    bron: 'Rekenvoorbeeld, aannames: een voorbeelddag met uurprijzen inclusief belastingen, dezelfde als de grafiek op <a href="/uitleg.html">uitleg</a>; echte prijzen verschillen per dag. Vast contract {stroomprijs:euro} per kWh, {rendement:kaal}% rendement bij laden en ontladen, {standby:kaal} watt sluipverbruik. Zonder zonnepanelen rekent het voorbeeld met een batterij van 4,6 kWh die laadt voor {laadprijs:euro} en ontlaadt tegen {ontlaadwaarde:euro} per kWh, bij {jaarverbruik:heel} kWh verbruik. Dat zijn de standaardwaarden van de rekenmodule.',
    tekstversie: "Bij een vast contract kost stroom elk uur hetzelfde, in dit voorbeeld {stroomprijs:cent} cent per kWh. Bij een dynamisch contract verandert de prijs elk kwartier. Midden op de dag en 's nachts is stroom goedkoop, rond etenstijd duur, en de prijzen voor morgen staan elke middag vast. Een slimme batterij laadt in de goedkope uren, met je eigen zonnestroom of goedkoop van het net, en levert in de dure uren aan je huis. In deze voorbeelddag is het verschil {verschil:cent} cent per kWh, en een batterij van 5 kWh haalt daarmee grofweg een euro per dag; op veel dagen is het verschil kleiner en gaat zo'n {verlies:kaal} procent verloren bij laden en ontladen. Zonder zonnepanelen verdient een batterij alleen iets met een dynamisch contract; met een vast contract kost hij je alleen stroom, zo'n {kostVast:euroheel} per jaar.",
    scene,
    stappen,
  };
});
