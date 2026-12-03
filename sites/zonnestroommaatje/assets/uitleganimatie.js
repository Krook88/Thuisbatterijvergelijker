/**
 * Uitleganimaties: één speler voor alle korte uitlegfilmpjes op de drie sites.
 *
 * Wat een animatie zegt, staat in een eigen definitie
 * (assets/animatie-<id>.js), afgeleid van docs/animaties-storyboards.md. Dit
 * bestand speelt hem af. Hoe je er een toevoegt staat in
 * docs/uitleganimaties.md.
 *
 * Insluiten (de snippet maak je met: node scripts/animatie-html.mjs <id>):
 *
 *   <figure class="uitleganimatie" data-animatie="salderen-2027"> ... </figure>
 *   <script src="assets/uitleganimatie.js?v=..." defer></script>
 *
 * Wat in de figure staat, is wat een bezoeker zonder javascript of een
 * zoekmachine leest: een bronregel en de tekstversie. Het script zet de
 * speler ervoor en laat die twee staan.
 *
 * Laden. Dit bestand doet bij het openen van de pagina alleen het hoognodige:
 * stijl erin en de ruimte vasthouden, zodat er niets verspringt. De definitie
 * en de rekenkern komen pas als de animatie bijna in beeld is.
 *
 * Getallen. Een getal dat kan veranderen staat niet in de definitie maar komt
 * uit assets/rekenkern.js, dezelfde bron als de rekenmodule. De definitie
 * geeft per getal alleen aan waar het staat en wat het nu is (terugval);
 * scripts/uitleganimatie.test.mjs faalt zodra die terugval afwijkt van de
 * rekenkern, zodat animatie en rekenmodule nooit iets anders zeggen.
 *
 * Sites. Een definitie noemt de sites waar hij mag verschijnen. Staat de
 * figure op een andere site, dan blijft hij verborgen.
 *
 * Opmaak volgt de maatlat: alleen tekstmaten en rondingen van de ladder.
 * Geen tracking, geen cookies, geen verzoeken buiten de eigen site.
 */
(function () {
  "use strict";

  const houders = document.querySelectorAll("figure.uitleganimatie[data-animatie]");
  if (!houders.length) return;

  const CSS = `
.uitleganimatie{container-type:inline-size;margin:var(--ruimte-28) 0;border:1px solid var(--kleur-rand);border-radius:var(--radius);background:var(--kleur-wit);
  --ua-zon:var(--kleur-accent,#f59e0b);--ua-zon-rand:var(--kleur-accent-donker,#b45309);
  --ua-groen:var(--kleur-groen,#16a34a);--ua-groen-tekst:var(--kleur-groen-donker,#15803d);
  --ua-net:var(--kleur-rood,#dc2626);--ua-vast:var(--kleur-blauw,#2563eb);--ua-dynamisch:#7c3aed;
  --ua-inkt:var(--kleur-inkt,#0a3733);--ua-licht:var(--kleur-tekst-licht,#5d6d6a)}
.uitleganimatie[hidden]{display:none}
.uitleganimatie .ua-podium{display:grid;grid-template-rows:auto 1fr;gap:var(--ruimte-14);aspect-ratio:4/5;padding:var(--ruimte-14)}
.uitleganimatie .ua-beeld{min-width:0;display:flex;align-items:center;justify-content:center}
.uitleganimatie .ua-beeld svg{display:block;width:100%;height:auto}
.uitleganimatie .ua-woord{min-width:0;display:grid;align-content:start;gap:var(--ruimte-10)}
.uitleganimatie .ua-teller{margin:0;font-size:var(--tekst-15);font-weight:700;color:var(--kleur-tekst-licht)}
.uitleganimatie .ua-tekst{margin:0;font-size:var(--tekst-19);line-height:1.5;color:var(--kleur-inkt)}
.uitleganimatie .ua-cta{justify-self:start;display:inline-flex;align-items:center;min-height:44px;padding:var(--ruimte-10) var(--ruimte-20);border-radius:var(--radius-klein);background:var(--kleur-primair);color:var(--kleur-wit);font-size:var(--tekst-17);font-weight:700;text-decoration:none}
.uitleganimatie .ua-cta[hidden]{display:none}
.uitleganimatie .ua-balk{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ruimte-10);padding:var(--ruimte-14);border-top:1px solid var(--kleur-rand)}
.uitleganimatie .ua-knop{min-height:44px;min-width:44px;padding:var(--ruimte-10) var(--ruimte-14);font:inherit;font-size:var(--tekst-17);font-weight:700;color:var(--kleur-inkt);background:var(--kleur-wit);border:2px solid var(--kleur-inkt);border-radius:var(--radius-klein);cursor:pointer}
.uitleganimatie .ua-knop:disabled{opacity:.45;cursor:default}
.uitleganimatie .ua-knop[hidden]{display:none}
.uitleganimatie .ua-speel{background:var(--kleur-primair);border-color:var(--kleur-primair);color:var(--kleur-wit)}
.uitleganimatie .ua-knop:focus-visible,.uitleganimatie .ua-cta:focus-visible,.uitleganimatie summary:focus-visible{outline:3px solid var(--kleur-primair);outline-offset:3px}
.uitleganimatie .ua-voortgang{flex:1 1 100%;height:6px;background:var(--kleur-rand);border-radius:var(--radius-mini);overflow:hidden}
.uitleganimatie .ua-voortgang span{display:block;height:100%;width:0;background:var(--kleur-primair)}
.uitleganimatie .ua-bron{margin:0;padding:var(--ruimte-10) var(--ruimte-14) 0;font-size:var(--tekst-15);line-height:1.5;color:var(--kleur-tekst-licht)}
.uitleganimatie .ua-tekstversie{padding:var(--ruimte-10) var(--ruimte-14) var(--ruimte-14)}
.uitleganimatie .ua-tekstversie summary{display:inline-flex;align-items:center;min-height:44px;font-size:var(--tekst-17);font-weight:700;color:var(--kleur-inkt);cursor:pointer}
.uitleganimatie .ua-tekstversie p{margin:var(--ruimte-6) 0 0;line-height:1.6}
.uitleganimatie .ua-zonderjs{margin:0;padding:var(--ruimte-14);font-size:var(--tekst-15);color:var(--kleur-tekst-licht)}
.uitleganimatie .ua-wacht{margin:auto;font-size:var(--tekst-15);color:var(--kleur-tekst-licht)}
@container (min-width: 560px){
  .uitleganimatie .ua-podium{aspect-ratio:16/9;grid-template-columns:minmax(0,3fr) minmax(0,2fr);grid-template-rows:minmax(0,1fr);align-items:center;padding:var(--ruimte-20);gap:var(--ruimte-20)}
  .uitleganimatie .ua-woord{align-content:center}
  .uitleganimatie .ua-voortgang{flex:1 1 120px}
}
`;

  /* Waar de rekenkern staat, per site. Op zonnestroommaatje heet de kopie van
     de batterijrekenkern anders (zie UITGELEEND in scripts/kern-verdelen.mjs). */
  const REKENKERN = {
    batterijmaatje: ["oordeel.js", "rekenkern.js"],
    zonnestroommaatje: ["oordeel.js", "rekenkern-batterij.js"],
  };

  const eigen = document.currentScript;
  const bron = eigen ? eigen.src : "";
  const MAP = bron.replace(/uitleganimatie\.js.*$/, "");
  const STEMPEL = (bron.match(/\?v=([A-Za-z0-9]+)/) || [])[1];
  const metStempel = (naam) => MAP + naam + (STEMPEL ? "?v=" + STEMPEL : "");

  /* Welke site is dit? De canonieke link klopt ook op een preview of lokaal. */
  function welkeSite() {
    const c = document.querySelector('link[rel="canonical"]');
    let host = location.hostname;
    try { if (c) host = new URL(c.href).hostname; } catch (e) { /* host blijft */ }
    return host.replace(/^www\./, "").replace(/\.nl$/, "");
  }
  const SITE = welkeSite();

  const beweging = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const geladen = {};
  function laad(naam) {
    if (!geladen[naam]) {
      geladen[naam] = new Promise((klaar, mis) => {
        const s = document.createElement("script");
        s.src = metStempel(naam);
        s.onload = klaar;
        s.onerror = mis;
        document.head.appendChild(s);
      });
    }
    return geladen[naam];
  }

  /* De rekenkern van de batterij, als die er is. Op de rekenmodule staat hij
     al op de pagina; elders laden we hem pas als een animatie getallen nodig
     heeft. Lukt dat niet, dan blijft de terugval staan, en die is getoetst. */
  async function rekenkern() {
    if (self.RekenkernBatterij) return self.RekenkernBatterij;
    const lijst = REKENKERN[SITE];
    if (!lijst) return null;
    try {
      for (const naam of lijst) await laad(naam);
    } catch (e) { return null; }
    return self.RekenkernBatterij || null;
  }

  function opPad(obj, pad) {
    return pad.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
  }

  async function getallenVoor(def) {
    const uit = {};
    const nodig = Object.keys(def.getallen || {});
    for (const k of nodig) uit[k] = def.getallen[k].terugval;
    if (!nodig.length) return uit;
    const kern = await rekenkern();
    if (!kern) return uit;
    for (const k of nodig) {
      const w = opPad(kern, def.getallen[k].uit);
      if (typeof w === "number" && isFinite(w)) uit[k] = w;
    }
    return uit;
  }

  /* Getallen in tekst: {naam:vorm}. Dezelfde vormen gebruikt de snippet in
     de HTML (data-getal / data-vorm), zodat de tekstversie meeloopt. */
  const TELWOORD = ["nul", "een", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien"];
  function vorm(w, soort) {
    const cent = Math.round(w * 100);
    if (soort === "cent") return String(cent);
    if (soort === "centwoord") return TELWOORD[cent] || String(cent);
    if (soort === "euro") return "€ " + w.toFixed(2).replace(".", ",");
    return String(w).replace(".", ",");
  }
  const vul = (tekst, g) => tekst.replace(/\{(\w+):(\w+)\}/g, (_, n, s) => (n in g ? vorm(g[n], s) : _));
  const vast = (x) => x.replace(/'s /g, "'s ");

  /* ---------------------------------------------------------------- tekenen
     Hulpjes voor de definities. Alles is SVG in gebruikerseenheden; kleuren
     komen als CSS-variabelen uit de site. */
  const NS = "http://www.w3.org/2000/svg";
  function maakHulp(figuur, svg, getallen) {
    const stijl = getComputedStyle(figuur);
    const kleur = (n) => stijl.getPropertyValue("--ua-" + n).trim() || n;
    const lopend = [];
    const DUUR = 650;
    const EASE = "cubic-bezier(.4,0,.2,1)";

    function el(tag, attrs, ouder) {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs || {})) {
        if (k === "tekst") e.textContent = v;
        else e.setAttribute(k, v);
      }
      (ouder || svg).appendChild(e);
      return e;
    }

    /* Een groep in- of uitfaden naar een eindtoestand. */
    function zicht(e, doel, vertraging) {
      const nu = e.style.opacity === "" ? 1 : Number(e.style.opacity);
      e.style.opacity = String(doel);
      if (!beweging || nu === doel) return;
      lopend.push(e.animate([{ opacity: nu }, { opacity: doel }], { duration: DUUR, delay: vertraging || 0, easing: EASE, fill: "backwards" }));
    }

    /* Een transformatie van begin naar eind (bijvoorbeeld een balk die
       groeit). Zonder beweging staat meteen het eind. */
    function beweeg(e, van, naar, opties) {
      const o = Object.assign({ duur: DUUR, vertraging: 0 }, opties);
      for (const [k, v] of Object.entries(naar)) e.style[k] = v;
      if (!beweging) return;
      lopend.push(e.animate([van, naar], { duration: o.duur, delay: o.vertraging, easing: EASE, fill: "backwards" }));
    }

    /* Een verloop met tussenstappen: [[deel van de tijd, waarde], ...].
       Zonder beweging staat meteen de laatste waarde. */
    function verloop(e, punten, eigenschap, duur) {
      e.style[eigenschap] = punten[punten.length - 1][1];
      if (!beweging) return;
      lopend.push(e.animate(punten.map(([f, w]) => ({ [eigenschap]: w, offset: f })), { duration: duur, easing: EASE, fill: "backwards" }));
    }

    function lengtes(p) {
      const l = [0];
      for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      return l;
    }
    function puntOp(p, l, f) {
      const doel = f * l[l.length - 1];
      for (let i = 1; i < p.length; i++) {
        if (doel <= l[i]) {
          const t = (doel - l[i - 1]) / (l[i] - l[i - 1] || 1);
          return [p[i - 1][0] + t * (p[i][0] - p[i - 1][0]), p[i - 1][1] + t * (p[i][1] - p[i - 1][1])];
        }
      }
      return p[p.length - 1];
    }

    /* Blokjes stroom langs een route. Een blokje is 1 kWh. Wissel: vanaf welk
       deel van de route het blokje van kleur verandert (zon wordt eigen
       stroom zodra hij het huis in gaat). Zonder beweging liggen de blokjes
       stil langs de route, met een pijlpunt voor de richting. */
    function stroom(laag, o) {
      const p = o.route;
      const l = lengtes(p);
      const van = kleur(o.van), naar = kleur(o.naar || o.van);
      const wissel = o.wissel == null ? 1 : o.wissel;
      const aantal = o.aantal || 4;
      el("polyline", { points: p.map((x) => x.join(",")).join(" "), fill: "none", stroke: naar, "stroke-width": 2, "stroke-dasharray": "3 6", opacity: ".55" }, laag);
      const eind = p[p.length - 1], voor = p[p.length - 2];
      const hoek = Math.atan2(eind[1] - voor[1], eind[0] - voor[0]) * 180 / Math.PI;
      el("path", { d: "M-7 -6 L3 0 L-7 6 Z", fill: naar, transform: `translate(${eind[0]},${eind[1]}) rotate(${hoek})` }, laag);
      for (let i = 0; i < aantal; i++) {
        const b = el("rect", { x: -7, y: -7, width: 14, height: 14, rx: 2, stroke: kleur("inkt"), "stroke-width": 1.2 }, laag);
        if (!beweging || o.stil) {
          const f = (i + 1) / (aantal + 1);
          const [x, y] = puntOp(p, l, f);
          b.setAttribute("transform", `translate(${x},${y})`);
          b.style.fill = f >= wissel ? naar : van;
          continue;
        }
        const frames = [];
        const stappen = 24;
        for (let s = 0; s <= stappen; s++) {
          const f = s / stappen;
          const [x, y] = puntOp(p, l, f);
          frames.push({ transform: `translate(${x}px,${y}px)`, fill: f >= wissel ? naar : van, opacity: s === stappen ? 0 : 1, offset: f });
        }
        b.style.opacity = "0";
        lopend.push(b.animate(frames, {
          duration: o.duur || 2600,
          delay: (o.start || 0) + i * (o.tussen || 650),
          iterations: o.herhaal === false ? 1 : Infinity,
          fill: o.herhaal === false ? "forwards" : "none",
          easing: "linear",
        }));
      }
    }

    return {
      el, zicht, beweeg, verloop, stroom, kleur, getallen,
      getal: (naam, soort) => vorm(getallen[naam], soort),
      beweging,
      lopend,
    };
  }

  /* ------------------------------------------------------------- de speler */
  function bouw(figuur, def, getallen) {
    if (!(def.sites || ["batterijmaatje"]).includes(SITE)) {
      figuur.hidden = true;
      return;
    }
    const totaal = def.stappen.reduce((a, s) => a + s.duur, 0);
    const n = def.stappen.length;
    const podium = figuur.querySelector(".ua-podium");
    podium.innerHTML = `
      <div class="ua-beeld"></div>
      <div class="ua-woord">
        <p class="ua-teller"></p>
        <p class="ua-tekst"></p>
        <a class="ua-cta" hidden></a>
      </div>`;
    const balk = figuur.querySelector(".ua-balk");
    balk.innerHTML = `
      <button type="button" class="ua-knop ua-vorige">Vorige stap</button>
      <button type="button" class="ua-knop ua-speel">Afspelen</button>
      <button type="button" class="ua-knop ua-volgende">Volgende stap</button>
      <button type="button" class="ua-knop ua-opnieuw">Opnieuw</button>
      <div class="ua-voortgang" aria-hidden="true"><span></span></div>`;
    balk.hidden = false;

    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", def.viewBox || "0 0 400 260");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    podium.querySelector(".ua-beeld").appendChild(svg);

    const h = maakHulp(figuur, svg, getallen);
    const delen = def.scene(h);
    const laag = h.el("g", { class: "ua-laag" });

    const teller = podium.querySelector(".ua-teller");
    const tekst = podium.querySelector(".ua-tekst");
    const cta = podium.querySelector(".ua-cta");
    const vorige = balk.querySelector(".ua-vorige");
    const volgende = balk.querySelector(".ua-volgende");
    const speel = balk.querySelector(".ua-speel");
    const opnieuw = balk.querySelector(".ua-opnieuw");
    const voortgang = balk.querySelector(".ua-voortgang span");
    if (!beweging) { speel.hidden = true; balk.querySelector(".ua-voortgang").hidden = true; }

    let nr = 0, t = 0, loopt = false, vorigeTijd = 0;

    function toon(i) {
      nr = i; t = 0;
      h.lopend.splice(0).forEach((a) => a.cancel());
      laag.replaceChildren();
      const stap = def.stappen[i];
      const aan = new Set(stap.toon || []);
      for (const [naam, e] of Object.entries(delen)) {
        if (naam.startsWith("_")) continue;
        h.zicht(e, aan.has(naam) ? 1 : 0);
      }
      if (stap.beeld) stap.beeld(delen, h, laag);
      teller.textContent = `Stap ${i + 1} van ${n}`;
      tekst.textContent = vast(vul(stap.tekst, getallen));
      if (stap.cta && def.cta) {
        cta.hidden = false;
        cta.textContent = def.cta.tekst;
        cta.href = def.cta.href[SITE] || def.cta.href.standaard;
      } else cta.hidden = true;
      vorige.disabled = i === 0;
      volgende.disabled = i === n - 1;
      teken();
    }
    function teken() {
      const gedaan = def.stappen.slice(0, nr).reduce((a, s) => a + s.duur, 0) + t;
      voortgang.style.width = (gedaan / totaal * 100) + "%";
    }
    function zet(aan) {
      if (aan && nr === n - 1 && t >= def.stappen[nr].duur) toon(0);
      loopt = aan && beweging;
      speel.textContent = loopt ? "Pauze" : "Afspelen";
      speel.setAttribute("aria-pressed", String(loopt));
      /* Tijdens het afspelen niet elke stap voorlezen; wie zelf bladert, hoort
         de nieuwe tekst wel. */
      tekst.setAttribute("aria-live", loopt ? "off" : "polite");
      h.lopend.forEach((a) => (loopt ? a.play() : a.pause()));
      if (loopt) { vorigeTijd = performance.now(); requestAnimationFrame(tik); }
    }
    /* Pauze bevriest het beeld. Wie daarna zelf bladert, ziet de stap gewoon
       bewegen, alleen schuift hij niet vanzelf door. */
    function tik(nu) {
      if (!loopt) return;
      t += Math.min((nu - vorigeTijd) / 1000, 0.25);
      vorigeTijd = nu;
      if (t >= def.stappen[nr].duur) {
        if (nr < n - 1) toon(nr + 1);
        else { t = def.stappen[nr].duur; teken(); zet(false); return; }
      }
      teken();
      requestAnimationFrame(tik);
    }
    function naar(i) {
      toon(Math.max(0, Math.min(n - 1, i)));
    }

    vorige.addEventListener("click", () => naar(nr - 1));
    volgende.addEventListener("click", () => naar(nr + 1));
    speel.addEventListener("click", () => zet(!loopt));
    opnieuw.addEventListener("click", () => { loopt = false; toon(0); zet(beweging); });
    figuur.addEventListener("keydown", (e) => {
      if (e.target.closest("summary, a")) return;
      if (e.key === "ArrowLeft") { naar(nr - 1); e.preventDefault(); }
      if (e.key === "ArrowRight") { naar(nr + 1); e.preventDefault(); }
    });

    figuur.querySelectorAll("[data-getal]").forEach((s) => {
      if (s.dataset.getal in getallen) s.textContent = vorm(getallen[s.dataset.getal], s.dataset.vorm);
    });

    toon(0);
    zet(false);
    /* Pas afspelen als hij voor minstens de helft in beeld is, en één keer.
       Tot dan staat stap 1 stil op zijn begin. */
    if (beweging && "IntersectionObserver" in window) {
      new IntersectionObserver((items, w) => {
        if (items.some((i) => i.intersectionRatio >= 0.5)) { w.disconnect(); if (nr === 0) toon(0); zet(true); }
      }, { threshold: [0.5] }).observe(figuur);
    }
  }

  /* ------------------------------------------------------------ opstarten */
  const stijl = document.createElement("style");
  stijl.textContent = CSS;
  document.head.appendChild(stijl);

  houders.forEach((figuur) => {
    const id = figuur.dataset.animatie;
    /* Meteen de ruimte vasthouden, zodat de pagina niet verspringt als de
       animatie later binnenkomt. */
    const houder = figuur.querySelector(".ua-houder");
    houder.innerHTML = `<div class="ua-podium"><p class="ua-wacht">De animatie wordt geladen.</p></div><div class="ua-balk" hidden></div>`;
    figuur.setAttribute("role", "region");
    figuur.setAttribute("tabindex", "-1");

    async function start() {
      try {
        await laad("animatie-" + id + ".js");
        const def = (self.Uitleganimaties || {})[id];
        if (!def) throw new Error("geen definitie voor " + id);
        bouw(figuur, def, await getallenVoor(def));
      } catch (e) {
        houder.innerHTML = `<p class="ua-zonderjs">De animatie kon niet laden. De tekstversie staat hieronder.</p>`;
      }
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((items, w) => {
        if (items.some((i) => i.isIntersecting)) { w.disconnect(); start(); }
      }, { rootMargin: "300px 0px" }).observe(figuur);
    } else start();
  });
})();
