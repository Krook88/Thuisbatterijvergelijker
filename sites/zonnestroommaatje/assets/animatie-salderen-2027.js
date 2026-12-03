/**
 * Uitleganimatie "Salderen nu en vanaf 2027".
 *
 * Bron: docs/animaties-storyboards.md, animatie salderen-2027. Tekst, volgorde
 * en duur komen daaruit en worden hier niet herschreven. Wat hier wel een
 * eigen keuze is, staat erbij: de tekening en de verhouding van de prijsbalk
 * in stap 6.
 *
 * Getallen die veranderen ({naam:vorm} in de tekst) komen uit de rekenkern;
 * 'terugval' is wat er nu staat en wordt in scripts/uitleganimatie.test.mjs
 * tegen de rekenkern gehouden.
 */
(function (root, maak) {
  const def = maak();
  if (typeof module === "object" && module.exports) module.exports = def;
  else (root.Uitleganimaties = root.Uitleganimaties || {})[def.id] = def;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  /* Coördinaten van de tekening (viewBox 400 x 260). */
  const PANEEL = [140, 124];
  const UIT = 168;   // rijstrook naar het net
  const IN = 188;    // rijstrook van het net
  const MUUR = 186;  // net buiten de rechtermuur van het huis
  const MAST = 360;

  /* Verhouding van de prijsbalk in stap 6. Het storyboard geeft geen bedragen
     voor kale prijs en belasting; 40 procent kale prijs is een tekenkeuze die
     uitkomt op een vergoeding van ongeveer 6 cent vóór terugleverkosten, wat
     past bij de 4 tot 6 cent op regelgeving.html. Er staat geen getal bij. */
  const KAAL = 0.4;

  function scene(h) {
    const { el, kleur } = h;
    const inkt = kleur("inkt");
    const lijn = { stroke: inkt, "stroke-width": 2.5, "stroke-linejoin": "round" };
    const label = (x, y, tekst, extra, ouder) => el("text", Object.assign({ x, y, "font-size": 22, "text-anchor": "middle", fill: inkt, tekst }, extra || {}), ouder);
    const d = {};

    /* Decor: grond en namen. */
    d.decor = el("g");
    el("line", { x1: 30, y1: 222, x2: 390, y2: 222, stroke: inkt, "stroke-width": 2 }, d.decor);
    label(115, 250, "huis", null, d.decor);
    label(244, 250, "meter", null, d.decor);
    label(MAST + 5, 250, "net", null, d.decor);

    d.nacht = el("g");
    el("rect", { x: 0, y: 0, width: 400, height: 222, fill: inkt, opacity: ".14" }, d.nacht);
    el("path", { d: "M70 30 a18 18 0 1 0 14 30 a14 14 0 1 1 -14 -30 Z", fill: kleur("licht") }, d.nacht);

    d.zon = el("g");
    el("circle", { cx: 60, cy: 45, r: 16, fill: kleur("zon"), stroke: kleur("zon-rand"), "stroke-width": 2 }, d.zon);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      el("line", { x1: 60 + Math.cos(a) * 22, y1: 45 + Math.sin(a) * 22, x2: 60 + Math.cos(a) * 30, y2: 45 + Math.sin(a) * 30, stroke: kleur("zon-rand"), "stroke-width": 2.5, "stroke-linecap": "round" }, d.zon);
    }

    d.winter = el("g");
    el("circle", { cx: 60, cy: 70, r: 12, fill: kleur("zon"), stroke: kleur("zon-rand"), "stroke-width": 2, opacity: ".6" }, d.winter);
    el("path", { d: "M112 30v36M94 48h36M99 35l26 26M125 35l-26 26", stroke: kleur("licht"), "stroke-width": 2.5, "stroke-linecap": "round" }, d.winter);
    label(146, 56, "winter", { "text-anchor": "start" }, d.winter);

    d.draad = el("g");
    for (const y of [UIT, IN]) {
      el("line", { x1: 170, y1: y, x2: 228, y2: y, stroke: kleur("licht"), "stroke-width": 1.5 }, d.draad);
      el("line", { x1: 260, y1: y, x2: MAST, y2: y, stroke: kleur("licht"), "stroke-width": 1.5 }, d.draad);
    }

    d.huis = el("g");
    el("rect", Object.assign({ x: 60, y: 150, width: 110, height: 72, fill: "#fff" }, lijn), d.huis);
    el("polygon", Object.assign({ points: "50,152 115,98 180,152", style: "fill:var(--kleur-primair-licht)" }, lijn), d.huis);
    el("polygon", { points: "121,104 168,142 158,149 112,111", fill: inkt }, d.huis);
    el("rect", Object.assign({ x: 100, y: 184, width: 22, height: 38, fill: "#fff" }, lijn), d.huis);
    el("rect", Object.assign({ x: 70, y: 164, width: 20, height: 18, style: "fill:var(--kleur-accent-licht)" }, lijn), d.huis);

    d.meter = el("g");
    el("rect", Object.assign({ x: 228, y: 156, width: 32, height: 50, fill: "#fff" }, lijn), d.meter);
    el("rect", { x: 234, y: 163, width: 20, height: 10, fill: kleur("licht") }, d.meter);

    d.mast = el("g");
    el("path", { d: `M${MAST - 15} 222 L${MAST + 5} 150 L${MAST + 25} 222 M${MAST - 5} 186 L${MAST + 15} 186 M${MAST - 10} 204 L${MAST + 20} 204 M${MAST - 15} 160 L${MAST + 25} 160`, fill: "none", stroke: inkt, "stroke-width": 2.5, "stroke-linejoin": "round" }, d.mast);

    /* De batterij staat in het huis. Zijn inhoud krijgt de kleur van waar de
       stroom vandaan komt. */
    d.batterij = el("g");
    el("rect", { x: 141, y: 171, width: 12, height: 5, fill: inkt }, d.batterij);
    el("rect", Object.assign({ x: 134, y: 176, width: 26, height: 44, fill: "#fff" }, lijn), d.batterij);
    d._lading = el("rect", { x: 137, y: 179, width: 20, height: 38, fill: kleur("zon") }, d.batterij);
    d._lading.style.transformBox = "fill-box";
    d._lading.style.transformOrigin = "50% 100%";

    d.prijskaartje = el("g");
    el("path", { d: "M184 128 h40 l10 12 l-10 12 h-40 Z", fill: "#fff", stroke: kleur("net"), "stroke-width": 2.5, "stroke-linejoin": "round" }, d.prijskaartje);
    el("line", { x1: 184, y1: 146, x2: 160, y2: 176, stroke: kleur("net"), "stroke-width": 2 }, d.prijskaartje);
    label(206, 148, "€", { fill: kleur("net"), "font-weight": 700 }, d.prijskaartje);

    /* Stap 3: het wegstrepen. */
    d.boek = el("g");
    el("rect", { x: 196, y: 6, width: 192, height: 134, fill: "#fff", stroke: kleur("licht"), "stroke-width": 1.5 }, d.boek);
    label(292, 32, "tot en met 2026", null, d.boek);
    d._strepen = [];
    for (let i = 0; i < 4; i++) {
      const y = 48 + i * 16;
      el("rect", { x: 236, y, width: 13, height: 13, rx: 2, fill: kleur("groen"), stroke: inkt, "stroke-width": 1.2 }, d.boek);
      el("rect", { x: 326, y, width: 13, height: 13, rx: 2, fill: kleur("net"), stroke: inkt, "stroke-width": 1.2 }, d.boek);
      const s = el("line", { x1: 226, y1: y + 6.5, x2: 349, y2: y + 6.5, stroke: inkt, "stroke-width": 2.5, "stroke-linecap": "round" }, d.boek);
      s.style.transformBox = "fill-box";
      s.style.transformOrigin = "0 50%";
      d._strepen.push(s);
    }
    label(292, 130, "betalen: 0 kWh", { "font-weight": 700 }, d.boek);

    /* Stap 4: uitlenen. Handdruk uit Lucide (ISC). */
    d.hand = el("g", { transform: "translate(262 24) scale(3.2)" });
    el("path", { d: "m11 17 2 2a1 1 0 1 0 3-3M14 14l2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4M21 3l1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8", fill: "none", stroke: kleur("groen-tekst"), "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round" }, d.hand);

    /* Stap 5: de datum en de prijskaartjes op de draad. */
    d.kalender = el("g");
    el("rect", { x: 250, y: 8, width: 140, height: 86, fill: "#fff", stroke: inkt, "stroke-width": 2 }, d.kalender);
    el("rect", { x: 250, y: 8, width: 140, height: 16, fill: inkt }, d.kalender);
    label(320, 54, "1 januari", null, d.kalender);
    label(320, 82, "2027", { "font-weight": 700 }, d.kalender);

    d.prijzen = el("g");
    label(295, UIT - 10, h.getal("teruglever", "euro"), { fill: kleur("groen-tekst"), "font-weight": 700 }, d.prijzen);
    label(295, IN + 28, h.getal("stroomprijs", "euro"), { fill: kleur("net"), "font-weight": 700 }, d.prijzen);

    /* Stap 6: de prijsbalk. */
    d.prijsbalk = el("g");
    const b = 320, kaal = b * KAAL, helft = kaal / 2;
    const over = Math.max(4, b * h.getallen.teruglever / h.getallen.stroomprijs);
    el("text", { x: 40, y: 30, "font-size": 22, fill: inkt, tekst: "stroomprijs " + h.getal("stroomprijs", "euro"), "font-weight": 700 }, d.prijsbalk);
    el("rect", { x: 40, y: 40, width: kaal, height: 40, fill: kleur("licht") }, d.prijsbalk);
    el("rect", { x: 40 + kaal, y: 40, width: b - kaal, height: 40, fill: "#fff", stroke: kleur("licht"), "stroke-width": 2 }, d.prijsbalk);
    el("text", { x: 40 + kaal / 2, y: 67, "font-size": 22, "text-anchor": "middle", fill: "#fff", tekst: "kale prijs" }, d.prijsbalk);
    el("text", { x: 40 + kaal + (b - kaal) / 2, y: 67, "font-size": 22, "text-anchor": "middle", fill: inkt, tekst: "belasting" }, d.prijsbalk);
    el("text", { x: 40, y: 114, "font-size": 22, fill: kleur("groen-tekst"), tekst: "minstens de helft" }, d.prijsbalk);
    d._helft = el("rect", { x: 40, y: 124, width: helft, height: 40, fill: kleur("groen") }, d.prijsbalk);
    d._helft.style.transformBox = "fill-box";
    d._helft.style.transformOrigin = "0 50%";
    d._kosten = el("rect", { x: 40 + over, y: 124, width: helft - over, height: 40, fill: kleur("net") }, d.prijsbalk);
    d._kosten.style.transformBox = "fill-box";
    d._kosten.style.transformOrigin = "100% 50%";
    d._naLabel = el("text", { x: 40, y: 196, "font-size": 22, fill: inkt, tekst: "na terugleverkosten: " + h.getal("teruglever", "euro") }, d.prijsbalk);
    d._kostenLabel = el("text", { x: 40 + helft + 10, y: 152, "font-size": 22, fill: kleur("net"), tekst: "terugleverkosten" }, d.prijsbalk);
    return d;
  }

  /* Hulpjes per stap. */
  const strook = (h, laag, o) => h.stroom(laag, o);
  const vul = (h, e, van, naar, o) => h.beweeg(e, { transform: `scaleY(${van})` }, { transform: `scaleY(${naar})` }, o);

  const stappen = [
    {
      duur: 6, toon: ["decor", "zon", "huis", "draad", "meter", "mast"],
      tekst: "Overdag maken je panelen vaak meer stroom dan je gebruikt. Wat over is, gaat het net op.",
      beeld(d, h, laag) {
        strook(h, laag, { route: [PANEEL, [128, 160], [96, 200]], van: "zon", naar: "groen", wissel: 0.35, aantal: 2, tussen: 1300, duur: 2000 });
        strook(h, laag, { route: [[156, 128], [MUUR, 128], [MUUR, UIT], [MAST, UIT]], van: "zon", naar: "groen", wissel: 0.3, aantal: 4, duur: 2800, start: 400 });
      },
    },
    {
      duur: 6, toon: ["decor", "nacht", "huis", "draad", "meter", "mast"],
      tekst: "'s Avonds is de zon weg. Dan haal je stroom van het net.",
      beeld(d, h, laag) {
        strook(h, laag, { route: [[MAST, IN], [150, IN]], van: "net", aantal: 4, duur: 2600 });
      },
    },
    {
      duur: 7, toon: ["decor", "huis", "draad", "meter", "mast", "boek"],
      tekst: "Tot en met 2026 streep je die twee tegen elkaar weg. Dat heet salderen.",
      beeld(d, h) {
        d._strepen.forEach((s, i) => h.beweeg(s, { transform: "scaleX(0)" }, { transform: "scaleX(1)" }, { vertraging: 900 + i * 800, duur: 600 }));
      },
    },
    {
      duur: 6, toon: ["decor", "zon", "huis", "draad", "meter", "mast", "hand"],
      tekst: "Het is alsof je stroom uitleent aan het net. 's Avonds haal je diezelfde hoeveelheid weer terug.",
      beeld(d, h, laag) {
        strook(h, laag, { route: [[172, UIT], [MAST, UIT]], van: "groen", aantal: 1, duur: 2200, start: 300, herhaal: false });
        h.zicht(d.zon, 0, 2700);
        h.zicht(d.nacht, 1, 2700);
        strook(h, laag, { route: [[MAST, IN], [172, IN]], van: "groen", aantal: 1, duur: 2200, start: 3200, herhaal: false });
      },
    },
    {
      duur: 8, toon: ["decor", "zon", "huis", "draad", "meter", "mast", "kalender", "prijzen"],
      tekst: "Vanaf 1 januari 2027 stopt het salderen. Je verkoopt je stroom voor een paar cent en koopt hem terug voor zo'n {stroomprijs:cent} cent.",
      beeld(d, h, laag) {
        strook(h, laag, { route: [[MUUR, UIT], [MAST, UIT]], van: "groen", aantal: 3, duur: 2600, start: 600 });
        strook(h, laag, { route: [[MAST, IN], [MUUR, IN]], van: "net", aantal: 3, duur: 2600, start: 1800 });
      },
    },
    {
      duur: 7, toon: ["prijsbalk"],
      tekst: "Tot 2030 krijg je minstens de helft van de kale prijs, de prijs zonder belasting. Na terugleverkosten blijft er vaak {teruglever:centwoord} cent over.",
      beeld(d, h) {
        h.beweeg(d._helft, { transform: "scaleX(0)" }, { transform: "scaleX(1)" }, { vertraging: 700, duur: 900 });
        h.beweeg(d._kosten, { transform: "scaleX(0)" }, { transform: "scaleX(1)" }, { vertraging: 3200, duur: 900 });
        h.beweeg(d._kostenLabel, { opacity: 0 }, { opacity: 1 }, { vertraging: 3200 });
        h.beweeg(d._naLabel, { opacity: 0 }, { opacity: 1 }, { vertraging: 4300 });
      },
    },
    {
      duur: 7, toon: ["decor", "zon", "huis", "draad", "meter", "mast", "batterij"],
      tekst: "Een thuisbatterij bewaart je stroom van overdag voor de avond. Zo hoef je minder terug te kopen.",
      beeld(d, h, laag) {
        d._lading.style.fill = h.kleur("zon");
        strook(h, laag, { route: [PANEEL, [147, 178]], van: "zon", aantal: 3, duur: 1400, tussen: 600, start: 200, herhaal: false });
        /* Overdag vol, 's avonds half leeg. */
        h.verloop(d._lading, [[0, "scaleY(.1)"], [0.45, "scaleY(.9)"], [0.55, "scaleY(.9)"], [0.85, "scaleY(.45)"], [1, "scaleY(.45)"]], "transform", 7000);
        h.zicht(d.zon, 0, 3500);
        h.zicht(d.nacht, 1, 3500);
        strook(h, laag, { route: [[134, 200], [80, 200]], van: "groen", aantal: 3, duur: 1500, tussen: 600, start: 3900, herhaal: false });
        strook(h, laag, { route: [[MAST, IN], [MUUR, IN]], van: "net", aantal: 1, duur: 2000, start: 4300, herhaal: false });
      },
    },
    {
      duur: 7, toon: ["decor", "winter", "huis", "draad", "meter", "mast", "batterij", "prijskaartje"], cta: true,
      tekst: "Een batterij kost wel geld en raakt in de winter vaak niet vol. Reken eerst uit of hij voor jou loont.",
      beeld(d, h, laag) {
        d._lading.style.fill = h.kleur("zon");
        vul(h, d._lading, 0.1, 0.4, { duur: 3000, vertraging: 300 });
        strook(h, laag, { route: [PANEEL, [147, 178]], van: "zon", aantal: 2, duur: 2400, tussen: 2400 });
      },
    },
  ];

  return {
    id: "salderen-2027",
    titel: "Salderen nu en vanaf 2027",
    sites: ["batterijmaatje", "zonnestroommaatje"],
    viewBox: "30 0 360 260",
    getallen: {
      stroomprijs: { uit: "STANDAARD.stroomprijs", terugval: 0.30 },
      teruglever: { uit: "TERUGLEVERING.vast.terugleverVergoeding", terugval: 0.01 },
    },
    cta: {
      tekst: "Reken het uit",
      href: { batterijmaatje: "rekenmodule.html", standaard: "https://batterijmaatje.nl/rekenmodule.html" },
    },
    bron: 'Bron: <a href="https://www.rijksoverheid.nl/onderwerpen/energie-thuis/salderingsregeling">Rijksoverheid, salderingsregeling</a> (einde salderen per 1 januari 2027, terugleververgoeding tot 2030). Rekenvoorbeeld, aannames: {stroomprijs:euro} per kWh voor stroom van het net en netto {teruglever:euro} per kWh terug bij een vast of variabel contract, vergoeding min terugleverkosten. Dat zijn de standaardwaarden van de rekenmodule.',
    tekstversie: "Overdag maken je zonnepanelen vaak meer stroom dan je gebruikt, en dat deel gaat het net op. 's Avonds haal je stroom van het net. Tot en met 2026 mag je die twee tegen elkaar wegstrepen; dat heet salderen, en het werkt alsof je stroom uitleent en later weer terughaalt. Vanaf 1 januari 2027 stopt dat. Je krijgt dan een terugleververgoeding van minstens de helft van de kale stroomprijs (tot 2030), en na terugleverkosten blijft daar vaak {teruglever:centwoord} cent per kWh van over, terwijl je voor stroom van het net zo'n {stroomprijs:cent} cent betaalt. Een thuisbatterij bewaart je stroom voor de avond, maar kost geld en raakt in de winter vaak niet vol, dus reken eerst uit of hij voor jou loont.",
    scene,
    stappen,
  };
});
