/**
 * Uitleganimatie "Noodstroom bij een storing".
 *
 * Bron: docs/animaties-storyboards.md, animatie noodstroom-storing. Tekst,
 * volgorde en duur komen daaruit.
 *
 * Getallen. De storingsminuten staan in data/animatie-getallen.json; de proef
 * houdt ze gelijk aan uitleg.html.
 */
(function (root, maak) {
  const def = maak();
  if (typeof module === "object" && module.exports) module.exports = def;
  else (root.Uitleganimaties = root.Uitleganimaties || {})[def.id] = def;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  const HUIS = { x: 30, y: 104, b: 150, h: 116 };
  const KABEL = 204;
  const TRAFO = { x: 300, y: 140, b: 64, h: 80 };
  const LAMPEN = [[70, 132], [140, 132]];
  const BAT = { x: 98, y: 160, b: 26, h: 56 };

  function scene(h) {
    const { el, kleur } = h;
    const inkt = kleur("inkt");
    const lijn = { stroke: inkt, "stroke-width": 2.5, "stroke-linejoin": "round" };
    const label = (x, y, tekst, extra, ouder) => el("text", Object.assign({ x, y, "font-size": 22, "text-anchor": "middle", fill: inkt, tekst }, extra || {}), ouder);
    const d = {};

    /* Het huis, de straat en het transformatorhuisje. */
    d.decor = el("g");
    el("line", { x1: 14, y1: 220, x2: 380, y2: 220, stroke: inkt, "stroke-width": 2 }, d.decor);
    el("rect", Object.assign({ x: HUIS.x, y: HUIS.y, width: HUIS.b, height: HUIS.h, fill: "#fff" }, lijn), d.decor);
    el("polygon", Object.assign({ points: `${HUIS.x - 10},${HUIS.y + 2} ${HUIS.x + HUIS.b / 2},${HUIS.y - 56} ${HUIS.x + HUIS.b + 10},${HUIS.y + 2}`, style: "fill:var(--kleur-primair-licht)" }, lijn), d.decor);
    el("rect", Object.assign({ x: TRAFO.x, y: TRAFO.y, width: TRAFO.b, height: TRAFO.h, fill: "#fff" }, lijn), d.decor);
    el("path", { d: `M${TRAFO.x + 36} ${TRAFO.y + 14} l-12 24 h14 l-10 24`, fill: "none", stroke: inkt, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }, d.decor);
    label(TRAFO.x + TRAFO.b / 2, 246, "net", null, d.decor);
    d._lampen = LAMPEN.map(([x, y]) => {
      el("line", { x1: x, y1: HUIS.y, x2: x, y2: y - 10, stroke: inkt, "stroke-width": 2 }, d.decor);
      return el("circle", { cx: x, cy: y, r: 10, fill: kleur("zon"), stroke: inkt, "stroke-width": 2 }, d.decor);
    });

    /* De kabel naar het net. */
    d.kabel = el("g");
    d._kabel = el("line", { x1: HUIS.x + HUIS.b, y1: KABEL, x2: TRAFO.x, y2: KABEL, stroke: inkt, "stroke-width": 3 }, d.kabel);

    /* De batterij in huis, met een uit-teken als hij stopt. */
    d.batterij = el("g");
    el("rect", { x: BAT.x + 8, y: BAT.y - 5, width: 10, height: 5, fill: kleur("licht") }, d.batterij);
    el("rect", { x: BAT.x, y: BAT.y, width: BAT.b, height: BAT.h, rx: 3, fill: "#fff", stroke: kleur("licht"), "stroke-width": 3 }, d.batterij);
    d._lading = el("rect", { x: BAT.x + 3, y: BAT.y + 3, width: BAT.b - 6, height: BAT.h - 6, fill: kleur("groen") }, d.batterij);
    d._uit = el("g", null, d.batterij);
    el("circle", { cx: BAT.x + BAT.b / 2, cy: BAT.y + BAT.h / 2, r: 9, fill: "none", stroke: "#fff", "stroke-width": 2.5 }, d._uit);
    el("line", { x1: BAT.x + BAT.b / 2, y1: BAT.y + BAT.h / 2 - 13, x2: BAT.x + BAT.b / 2, y2: BAT.y + BAT.h / 2 - 2, stroke: "#fff", "stroke-width": 2.5, "stroke-linecap": "round" }, d._uit);

    d.donker = el("rect", { x: HUIS.x + 2, y: HUIS.y + 2, width: HUIS.b - 4, height: HUIS.h - 4, fill: inkt, "fill-opacity": ".35" });

    /* Stap 3: de monteur en het schild. */
    d.monteur = el("g");
    el("circle", { cx: 244, cy: 160, r: 9, fill: "#fff", stroke: inkt, "stroke-width": 2.5 }, d.monteur);
    el("path", { d: "M233 156 a11 11 0 0 1 22 0 Z", fill: kleur("zon"), stroke: inkt, "stroke-width": 2 }, d.monteur);
    el("path", { d: "M244 169 V194 M244 194 L234 218 M244 194 L254 218 M244 176 L230 196 M244 176 L258 192", fill: "none", stroke: inkt, "stroke-width": 2.5, "stroke-linecap": "round" }, d.monteur);
    label(244, 246, "monteur", null, d.monteur);
    d.schild = el("g");
    el("path", { d: "M200 176 l16 -6 l16 6 v14 c0 12 -8 20 -16 24 c-8 -4 -16 -12 -16 -24 Z", fill: kleur("groen"), stroke: inkt, "stroke-width": 2 }, d.schild);
    el("path", { d: "M209 192 l5 5 l10 -11", fill: "none", stroke: "#fff", "stroke-width": 2.5, "stroke-linecap": "round", "stroke-linejoin": "round" }, d.schild);

    /* Stap 4: stekkerbatterij met eigen stopcontact en de koelkast. */
    d.stekker = el("g");
    el("rect", { x: 52, y: 150, width: 46, height: 68, rx: 4, fill: "#fff", stroke: kleur("licht"), "stroke-width": 3 }, d.stekker);
    el("rect", { x: 56, y: 178, width: 38, height: 36, fill: kleur("groen") }, d.stekker);
    el("rect", { x: 63, y: 156, width: 24, height: 18, rx: 3, fill: "#fff", stroke: inkt, "stroke-width": 2 }, d.stekker);
    el("circle", { cx: 71, cy: 165, r: 2, fill: inkt }, d.stekker);
    el("circle", { cx: 79, cy: 165, r: 2, fill: inkt }, d.stekker);
    d.koelkast = el("g");
    el("rect", { x: 132, y: 150, width: 34, height: 68, rx: 3, fill: "#fff", stroke: kleur("groen-tekst"), "stroke-width": 3 }, d.koelkast);
    el("line", { x1: 132, y1: 174, x2: 166, y2: 174, stroke: kleur("groen-tekst"), "stroke-width": 2 }, d.koelkast);
    el("path", { d: "M87 165 C110 165 110 196 132 196", fill: "none", stroke: inkt, "stroke-width": 2.5 }, d.koelkast);
    label(150, 246, "koelkast", null, d.koelkast);

    /* Stap 5: vaste batterij met back-upkast. */
    d.backup = el("g");
    el("rect", Object.assign({ x: 196, y: 120, width: 96, height: 46, fill: "#fff" }, lijn), d.backup);
    label(244, 150, "back-up", { "font-weight": 700 }, d.backup);
    el("rect", { x: 217, y: 176, width: 54, height: 42, rx: 4, fill: "#fff", stroke: kleur("licht"), "stroke-width": 3 }, d.backup);
    el("rect", { x: 221, y: 180, width: 46, height: 34, fill: kleur("groen") }, d.backup);
    el("line", { x1: 244, y1: 166, x2: 244, y2: 176, stroke: inkt, "stroke-width": 2.5 }, d.backup);
    el("path", { d: `M196 143 H194 M184 143 H${HUIS.x + HUIS.b}`, fill: "none", stroke: inkt, "stroke-width": 2.5 }, d.backup);
    d._schakelaar = el("line", { x1: 182, y1: 143, x2: 194, y2: 130, stroke: inkt, "stroke-width": 3, "stroke-linecap": "round" }, d.backup);
    d._schakelaar.style.transformBox = "fill-box"; d._schakelaar.style.transformOrigin = "0 100%";
    d.deelLicht = el("rect", { x: HUIS.x + 2, y: HUIS.y + 2, width: HUIS.b / 2 - 2, height: HUIS.h - 4, fill: kleur("zon"), "fill-opacity": ".35" });

    /* Stap 6: een jaar met 24 minuten zonder stroom. */
    d.jaar = el("g");
    el("rect", { x: 30, y: 20, width: 220, height: 200, rx: 4, fill: "#fff", stroke: inkt, "stroke-width": 2 }, d.jaar);
    el("rect", { x: 30, y: 20, width: 220, height: 22, fill: inkt }, d.jaar);
    for (let m = 0; m < 12; m++) {
      const x = 44 + (m % 4) * 50, y = 56 + Math.floor(m / 4) * 54;
      el("rect", { x, y, width: 42, height: 44, rx: 2, fill: kleur("licht"), "fill-opacity": ".15", stroke: kleur("licht"), "stroke-width": 1 }, d.jaar);
    }
    d._klok = el("g", null, d.jaar);
    el("circle", { cx: 316, cy: 100, r: 30, fill: "#fff", stroke: kleur("net"), "stroke-width": 3 }, d._klok);
    el("path", { d: "M316 100 V80 M316 100 L330 108", stroke: kleur("net"), "stroke-width": 3, "stroke-linecap": "round" }, d._klok);
    el("path", { d: "M316 100 L316 70 A30 30 0 0 1 340 82 Z", fill: kleur("net"), "fill-opacity": ".35" }, d._klok);
    label(316, 160, "± " + h.getal("minuten", "heel"), { fill: kleur("net"), "font-weight": 700 }, d._klok);
    label(316, 184, "minuten", { fill: kleur("net") }, d._klok);
    el("rect", { x: 220, y: 192, width: 9, height: 9, fill: kleur("net") }, d._klok);

    /* Stap 7: het filter in de vergelijker. */
    d.filter = el("g");
    el("rect", { x: 22, y: 92, width: 350, height: 60, rx: 4, fill: "#fff", stroke: inkt, "stroke-width": 2 }, d.filter);
    d._vinkje = el("g", null, d.filter);
    el("rect", { x: 36, y: 108, width: 28, height: 28, rx: 4, fill: kleur("groen-tekst") }, d._vinkje);
    el("path", { d: "M42 122 l6 6 l11 -12", fill: "none", stroke: "#fff", "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" }, d._vinkje);
    el("rect", { x: 36, y: 108, width: 28, height: 28, rx: 4, fill: "none", stroke: inkt, "stroke-width": 2 }, d.filter);
    label(76, 130, "Noodstroom bij stroomuitval", { "text-anchor": "start" }, d.filter);

    return d;
  }

  const verschijn = (h, e, vertraging) => h.beweeg(e, { opacity: 0 }, { opacity: 1 }, { vertraging });
  function stand(d, h, aan) {
    /* Lampen en batterij aan of uit, zonder beweging. */
    d._lampen.forEach((l) => { l.style.fill = aan ? h.kleur("zon") : "#fff"; });
    d._lading.style.fill = aan ? h.kleur("groen") : h.kleur("licht");
    d._uit.style.opacity = aan ? "0" : "1";
    d._kabel.style.stroke = aan ? h.kleur("inkt") : h.kleur("licht");
    d._kabel.style.strokeDasharray = aan ? "" : "8 6";
  }
  const HUISJE = ["decor", "kabel", "batterij"];

  const stappen = [
    {
      duur: 6, toon: HUISJE,
      tekst: "Normaal werkt je batterij samen met het stroomnet. Hij vult aan wat je huis vraagt.",
      beeld(d, h, laag) {
        stand(d, h, true);
        h.stroom(laag, { route: [[BAT.x + BAT.b / 2, BAT.y - 6], [BAT.x + BAT.b / 2, 146], [LAMPEN[0][0], 146]], van: "groen", aantal: 2, duur: 1600, start: 300 });
        h.stroom(laag, { route: [[TRAFO.x, KABEL], [HUIS.x + HUIS.b + 4, KABEL], [LAMPEN[1][0], KABEL], [LAMPEN[1][0], 146]], van: "net", aantal: 3, duur: 2400, start: 900 });
      },
    },
    {
      duur: 6, toon: [...HUISJE, "donker"],
      tekst: "Valt het net uit, dan schakelt een gewone batterij zichzelf meteen uit. Ook als hij vol is.",
      beeld(d, h) {
        stand(d, h, false);
        h.verloop(d._kabel, [[0, "1"], [0.2, ".2"], [0.4, "1"], [0.6, ".2"], [1, "1"]], "opacity", 1600);
        verschijn(h, d.donker, 1600);
        verschijn(h, d._uit, 2200);
      },
    },
    {
      duur: 7, toon: [...HUISJE, "donker", "monteur", "schild"],
      tekst: "Dat is een veiligheidsregel. Een monteur die het net repareert, mag geen stroom uit jouw huis krijgen.",
      beeld(d, h) {
        stand(d, h, false);
        h.beweeg(d.monteur, { opacity: 0, transform: "translateX(30px)" }, { opacity: 1, transform: "translateX(0)" }, { vertraging: 300, duur: 900 });
        h.beweeg(d.schild, { opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }, { vertraging: 2400 });
      },
    },
    {
      duur: 7, toon: ["decor", "kabel", "donker", "stekker", "koelkast"],
      tekst: "Bij de meeste stekkerbatterijen zit de noodstroom in een stopcontact op het apparaat. Alleen wat je daarin steekt, blijft werken.",
      beeld(d, h, laag) {
        stand(d, h, false);
        verschijn(h, d.stekker, 300);
        verschijn(h, d.koelkast, 1400);
        h.stroom(laag, { route: [[88, 165], [108, 165], [110, 196], [130, 196]], van: "groen", aantal: 2, duur: 1600, start: 2200 });
      },
    },
    {
      duur: 8, toon: ["decor", "kabel", "donker", "backup", "deelLicht"],
      tekst: "Een vaste batterij kan met een aparte back-upkast een deel van je huis voeden. Die kast plaatst de installateur, vaak tegen meerprijs.",
      beeld(d, h) {
        stand(d, h, false);
        d._lampen[0].style.fill = h.kleur("zon");
        verschijn(h, d.backup, 300);
        h.beweeg(d._schakelaar, { transform: "rotate(0deg)" }, { transform: "rotate(43deg)" }, { vertraging: 2400, duur: 500 });
        verschijn(h, d.deelLicht, 3000);
        h.beweeg(d._lampen[0], { opacity: 0.3 }, { opacity: 1 }, { vertraging: 3000 });
      },
    },
    {
      duur: 7, toon: ["jaar"],
      tekst: "In Nederland zit je gemiddeld zo'n {minuten:heel} minuten per jaar zonder stroom. Noodstroom is fijn, maar zelden een reden om te kopen.",
      beeld(d, h) {
        h.beweeg(d._klok, { opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1)" }, { vertraging: 1200, duur: 900 });
      },
    },
    {
      duur: 5, toon: ["filter"], cta: true,
      tekst: "Wil je het toch? Zet in de vergelijker het filter noodstroom aan.",
      beeld(d, h) {
        h.beweeg(d._vinkje, { opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "scale(1)" }, { vertraging: 900, duur: 500 });
      },
    },
  ];

  return {
    id: "noodstroom-storing",
    titel: "Noodstroom bij een storing",
    sites: ["batterijmaatje"],
    viewBox: "14 0 366 256",
    getallen: {
      minuten: { data: "storing.minutenPerJaar" },
    },
    cta: {
      tekst: "Naar de vergelijker",
      href: { batterijmaatje: "/?noodstroom=1", standaard: "https://batterijmaatje.nl/?noodstroom=1" },
    },
    bron: 'Bron: <a href="https://www.netbeheernederland.nl/veiligheid-en-infrastructuur/betrouwbaarheid">Netbeheer Nederland</a>, betrouwbaarheid van elektriciteitsnetten (gemiddelde tijd zonder stroom per aansluiting in 2024). Welke batterijen noodstroom geven, staat per model in de vergelijker.',
    tekstversie: "Normaal werkt een thuisbatterij samen met het stroomnet en vult hij aan wat je huis vraagt. Valt het net uit, dan schakelt een gewone batterij zichzelf meteen uit, ook als hij vol is. Dat is een veiligheidsregel, want een monteur die het net repareert, mag geen stroom uit jouw huis krijgen. Bij de meeste stekkerbatterijen zit noodstroom in een stopcontact op het apparaat zelf, en alleen wat je daarin steekt blijft werken. Een vaste batterij kan met een aparte back-upkast een deel van je huis voeden; die kast plaatst de installateur, vaak tegen meerprijs. In Nederland zit je gemiddeld zo'n {minuten:heel} minuten per jaar zonder stroom, dus noodstroom is fijn maar zelden een reden om een batterij te kopen.",
    scene,
    stappen,
  };
});
