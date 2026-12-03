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
 * de ruimte vasthouden, zodat er niets verspringt. De speler
 * (uitleganimatie-speler.js), de definitie en de rekenkern komen pas als de
 * animatie bijna in beeld is.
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

  /* Alleen wat de maat van de figure bepaalt; de rest van de stijl komt met
     de speler. Zo verspringt er niets als die binnenkomt. */
  const CSS = `
.uitleganimatie{container-type:inline-size;margin:var(--ruimte-28) 0;border:1px solid var(--kleur-rand);border-radius:var(--radius);background:var(--kleur-wit)}
.uitleganimatie[hidden]{display:none}
.uitleganimatie .ua-podium{display:grid;aspect-ratio:4/5;padding:var(--ruimte-14)}
.uitleganimatie .ua-wacht{margin:auto;font-size:var(--tekst-15);color:var(--kleur-tekst-licht)}
@container (min-width: 560px){.uitleganimatie .ua-podium{aspect-ratio:16/9;padding:var(--ruimte-20)}}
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
        await Promise.all([laad("uitleganimatie-speler.js"), laad("animatie-" + id + ".js")]);
        const def = (self.Uitleganimaties || {})[id];
        if (!def || !self.UitleganimatieSpeler) throw new Error("geen definitie voor " + id);
        self.UitleganimatieSpeler.bouw(figuur, def, await getallenVoor(def), SITE);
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
