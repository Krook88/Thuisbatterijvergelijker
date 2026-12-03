/**
 * Uitleganimaties, de speler zelf. Wordt door assets/uitleganimatie.js pas
 * geladen als een animatie bijna in beeld is; zie dat bestand en
 * docs/uitleganimaties.md.
 */
(function () {
  "use strict";
  const beweging = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let SITE = "";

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
.uitleganimatie .ua-balk{box-sizing:border-box;min-height:69px;display:flex;align-items:center;gap:var(--ruimte-6);padding:var(--ruimte-10) var(--ruimte-14);border-top:1px solid var(--kleur-rand)}
.uitleganimatie .ua-knop{flex:none;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;color:var(--kleur-inkt);background:transparent;border:0;border-radius:50%;cursor:pointer}
.uitleganimatie .ua-knop svg{width:24px;height:24px}
.uitleganimatie .ua-knop:hover:not(:disabled){background:var(--kleur-achtergrond)}
.uitleganimatie .ua-knop:disabled{opacity:.35;cursor:default}
.uitleganimatie .ua-knop[hidden]{display:none}
.uitleganimatie .ua-speel{width:48px;height:48px;background:var(--kleur-primair);color:var(--kleur-wit)}
.uitleganimatie .ua-speel:hover:not(:disabled){background:var(--kleur-primair-donker)}
.uitleganimatie .ua-speel svg{fill:currentColor}
.uitleganimatie .ua-knop:focus-visible,.uitleganimatie .ua-cta:focus-visible,.uitleganimatie summary:focus-visible{outline:3px solid var(--kleur-primair);outline-offset:3px}
.uitleganimatie .ua-voortgang{flex:1 1 auto;min-width:40px;height:6px;margin:0 var(--ruimte-6);background:var(--kleur-rand);border-radius:var(--radius-mini);overflow:hidden}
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
}
`;

  /* Getallen in tekst: {naam:vorm}. Dezelfde vormen gebruikt de snippet in
     de HTML (data-getal / data-vorm), zodat de tekstversie meeloopt. */
  const TELWOORD = ["nul", "een", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien"];
  const duizend = (n) => String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  function vorm(w, soort) {
    const cent = Math.round(w * 100);
    if (soort === "cent") return String(cent);
    if (soort === "centwoord") return TELWOORD[cent] || String(cent);
    if (soort === "euro") return "€ " + w.toFixed(2).replace(".", ",");
    if (soort === "euroheel") return (w < 0 ? "\u2212 " : "") + "€ " + duizend(Math.round(w));
    if (soort === "heel") return (w < 0 ? "\u2212" : "") + duizend(Math.round(w));
    if (soort === "komma") return w.toFixed(1).replace(".", ",");
    if (soort === "procent") return String(Math.round(w * 100));
    if (soort === "omlaag") return String(Math.floor(w));
    return String(w).replace(".", ",");
  }
  const vul = (tekst, g) => tekst.replace(/\{(\w+):(\w+)\}/g, (_, n, s) => (n in g ? vorm(g[n], s) : _));
  const vast = (x) => x.replace(/'s /g, "'s\u00a0").replace(/€ /g, "€\u00a0").replace(/\u2212 /g, "\u2212\u00a0");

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

  /* Bediening als een mediaspeler. Lijniconen uit Lucide (ISC); de knoppen
     hebben een aria-label en een title, zodat de naam ook zonder icoon te
     lezen is. */
  const svgIcoon = (d, vol) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="${vol ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICOON = {
    vorige: svgIcoon('<path d="M17.97 20.12a1 1 0 0 0 1.53-.85V4.73a1 1 0 0 0-1.53-.85L7.5 10.6a1.6 1.6 0 0 0 0 2.8z"/><path d="M4 21V3"/>'),
    volgende: svgIcoon('<path d="M6.03 3.88a1 1 0 0 0-1.53.85v14.54a1 1 0 0 0 1.53.85L16.5 13.4a1.6 1.6 0 0 0 0-2.8z"/><path d="M20 3v18"/>'),
    speel: svgIcoon('<path d="M6 4.6a1 1 0 0 1 1.5-.86l11.5 7.4a1 1 0 0 1 0 1.72L7.5 20.26A1 1 0 0 1 6 19.4z"/>', true),
    pauze: svgIcoon('<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>', true),
    opnieuw: svgIcoon('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
  };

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
      <button type="button" class="ua-knop ua-vorige" aria-label="Vorige stap" title="Vorige stap">${ICOON.vorige}</button>
      <button type="button" class="ua-knop ua-speel" aria-label="Afspelen" title="Afspelen">${ICOON.speel}</button>
      <button type="button" class="ua-knop ua-volgende" aria-label="Volgende stap" title="Volgende stap">${ICOON.volgende}</button>
      <div class="ua-voortgang" aria-hidden="true"><span></span></div>
      <button type="button" class="ua-knop ua-opnieuw" aria-label="Opnieuw" title="Opnieuw">${ICOON.opnieuw}</button>`;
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
      speel.innerHTML = loopt ? ICOON.pauze : ICOON.speel;
      speel.setAttribute("aria-label", loopt ? "Pauze" : "Afspelen");
      speel.title = loopt ? "Pauze" : "Afspelen";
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

    /* De tekstkolom krijgt de hoogte van de langste stap, zodat het beeld
       niet op en neer springt als de tekst van lengte wisselt. */
    const woord = podium.querySelector(".ua-woord");
    let breedte = 0;
    function maatTekst() {
      if (podium.clientWidth === breedte) return;
      breedte = podium.clientWidth;
      woord.style.minHeight = "";
      woord.style.alignSelf = "start";
      let max = 0;
      def.stappen.forEach((stap) => {
        tekst.textContent = vast(vul(stap.tekst, getallen));
        cta.hidden = !(stap.cta && def.cta);
        if (!cta.hidden) cta.textContent = def.cta.tekst;
        max = Math.max(max, woord.offsetHeight);
      });
      woord.style.alignSelf = "";
      woord.style.minHeight = max + "px";
      const nu = def.stappen[nr];
      tekst.textContent = vast(vul(nu.tekst, getallen));
      cta.hidden = !(nu.cta && def.cta);
      if (!cta.hidden) cta.textContent = def.cta.tekst;
    }
    toon(0);
    zet(false);
    maatTekst();
    if ("ResizeObserver" in window) new ResizeObserver(maatTekst).observe(podium);
    /* Pas afspelen als hij voor minstens de helft in beeld is, en één keer.
       Tot dan staat stap 1 stil op zijn begin. */
    if (beweging && "IntersectionObserver" in window) {
      new IntersectionObserver((items, w) => {
        if (items.some((i) => i.intersectionRatio >= 0.5)) { w.disconnect(); if (nr === 0) toon(0); zet(true); }
      }, { threshold: [0.5] }).observe(figuur);
    }
  }


  self.UitleganimatieSpeler = {
    vorm,
    bouw(figuur, def, getallen, site) {
      SITE = site;
      if (!document.getElementById("ua-stijl")) {
        const stijl = document.createElement("style");
        stijl.id = "ua-stijl";
        stijl.textContent = CSS;
        document.head.appendChild(stijl);
      }
      bouw(figuur, def, getallen);
    },
  };
})();
