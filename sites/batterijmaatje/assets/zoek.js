/* ==========================================================================
   Zoeken, op elke pagina.

   Het zoekveld zat alleen op de voorpagina, op een telefoon weggeklapt achter
   "Filters", en vond alleen letterlijke merk- en modelnamen: "Venus E3",
   "marstec", "noodstroom" en "saldering" gaven alle vier nul resultaten.

   Twee delen in één bestand, zodat ze niet uiteen kunnen lopen:
     1. het vergelijken van een zoekterm met een tekst. app.js gebruikt dat
        ook voor het zoekveld boven de lijst.
     2. het zoekvenster achter het vergrootglas in de kop. De index
        (data/zoekindex.json, gemaakt door scripts/zoekindex.mjs) wordt pas
        opgehaald als iemand het venster opent. Er gaat niets naar een server.

   Werkt in de browser (window.Zoek) en in Node (require), voor de proeven.
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else { root.Zoek = api; api.koppel(root.document); }
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  /* Woorden die in een vraag staan maar niets zeggen over wat je zoekt. */
  const VULWOORDEN = new Set("een de het der van voor met bij op is zijn er ik mij mijn je jou jouw na vs versus en of wat welke hoe hoeveel kan moet heb te in aan dat die".split(" "));

  /* Andere woorden voor hetzelfde. De sleutel is wat iemand typt, de waarde
     wat er op de site staat. */
  const SYNONIEMEN = {
    saldering: ["salderen", "salderingsregeling"], salderen: ["saldering"], salderingsregeling: ["saldering", "salderen"],
    thuisaccu: ["thuisbatterij"], huisbatterij: ["thuisbatterij"], huisaccu: ["thuisbatterij"], accu: ["batterij"], accus: ["batterijen"],
    balkonbatterij: ["stekkerbatterij", "stekker"], stekkeraccu: ["stekkerbatterij", "stekker"], stopcontact: ["stekker"], plugin: ["stekker"],
    kosten: ["kost", "prijs"], prijs: ["kost"], prijzen: ["kost", "prijs"],
    stroomuitval: ["noodstroom"], stroomstoring: ["noodstroom"], backup: ["noodstroom"],
    ha: ["home assistant"], homeassistant: ["home assistant"],
    terugverdienen: ["terugverdientijd"], rendabel: ["terugverdientijd", "loont"],
    terugleverboete: ["terugleverkosten"], btw: ["belasting", "subsidies"], isde: ["subsidies"], subsidie: ["subsidies"],
    brand: ["veilig"], brandveiligheid: ["veilig"], brandgevaar: ["veilig"],
    einde: ["stopt", "gestopt"], eindigt: ["stopt", "gestopt"], afgeschaft: ["stopt", "gestopt"], stoppen: ["stopt", "gestopt"], stopt: ["gestopt"],
    veiligheid: ["veilig"], driefase: ["3 fase"], eenfase: ["1 fase"], goedkoopste: ["prijs", "kost"], goedkoop: ["prijs", "kost"], goedkope: ["prijs", "kost"],
    installatie: ["installateur"], installeren: ["installateur"], levensduur: ["cycli"],
    zonnepaneel: ["zonnepanelen"], monteur: ["installateur"], p1: ["slimme meter"],
  };

  /* Kleine letters, geen accenten, en een spatie tussen letters en cijfers:
     "Venus E3" en "Venus E 3.0" worden zo dezelfde woorden. */
  function normaal(tekst) {
    return String(tekst || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/([a-z])(\d)/g, "$1 $2").replace(/(\d)([a-z])/g, "$1 $2")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  /** De woorden van een zoekterm die ertoe doen. */
  function termen(vraag) {
    const alle = normaal(vraag).split(" ").filter(Boolean);
    const nuttig = alle.filter((w) => !VULWOORDEN.has(w));
    return nuttig.length ? nuttig : alle;
  }

  /* Hoeveel typefouten zitten ertussen? Een letter anders, te veel, te weinig
     of twee omgedraaid telt als één. */
  function typefouten(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }

  /* `vaag` is hoeveel typefouten er mogen: 0, 1 of 2. Twee alleen vanaf zeven
     letters, want "mastrek" is Marstek. */
  function bijnaGelijk(a, b, vaag) {
    const mag = a.length > 6 ? vaag : 1;
    return Math.abs(a.length - b.length) <= mag && typefouten(a, b) <= mag;
  }

  /* Hoe goed past één zoekwoord op een genormaliseerde tekst? 0 is niet. */
  function woordScore(woord, tekst, vaag) {
    const vol = ` ${tekst} `;
    if (vol.includes(` ${woord} `)) return 4;
    // Een losse letter of cijfer moet een heel woord zijn, anders past "e" overal op.
    if (woord.length > 1 && vol.includes(` ${woord}`)) return 3;
    if (woord.length > 2 && !/^\d+$/.test(woord) && vol.includes(woord)) return 2;
    // Typefouten alleen vanaf vijf letters; korter lijkt alles op elkaar.
    if (vaag && woord.length > 4 && /^[a-z]+$/.test(woord)) {
      const past = tekst.split(" ").some((t) => t.length > 3 && (bijnaGelijk(woord, t, vaag) || bijnaGelijk(woord, t.slice(0, woord.length), vaag)));
      if (past) return 1;
    }
    return 0;
  }

  function metSynoniemen(woord, tekst, vaag) {
    let beste = woordScore(woord, tekst, vaag);
    // Object.hasOwn: "constructor" is ook een zoekwoord.
    const anders = Object.prototype.hasOwnProperty.call(SYNONIEMEN, woord) ? SYNONIEMEN[woord] : [];
    for (const s of anders) {
      // Een heel woord gaat vóór een woordbegin: "ha" is Home Assistant en niet Halo.
      if (` ${tekst} `.includes(` ${s} `)) beste = Math.max(beste, 3.5);
      else if (` ${tekst}`.includes(` ${s}`)) beste = Math.max(beste, 2.5);
    }
    return beste;
  }

  /** Past elk woord van de vraag op deze tekst? */
  function past(vraag, tekst, vaag) {
    const woorden = termen(vraag);
    if (!woorden.length) return true;
    const t = normaal(tekst);
    return woorden.every((w) => metSynoniemen(w, t, vaag) > 0);
  }

  /** Filter een lijst: eerst letterlijk, en alleen bij nul treffers met een of twee typefouten. */
  function filter(vraag, lijst, tekstVan) {
    for (const vaag of [0, 1, 2]) {
      const uit = lijst.filter((x) => past(vraag, tekstVan(x), vaag));
      if (uit.length) return uit;
    }
    return [];
  }

  /** Zoek in de index. De titel weegt drie keer zo zwaar als de omschrijving,
      een trefwoord dat niet in beeld staat de helft. Past nergens elk woord,
      dan komt wat op de meeste woorden past: een hele vraag intypen mag. */
  function zoek(index, vraag) {
    const woorden = termen(vraag);
    if (!woorden.length) return [];
    const ronde = (vaag, deels) => index.map((item, i) => {
      const titel = normaal(item.t), rest = normaal(item.x), extra = normaal(item.w);
      let score = 0, raak = 0;
      for (const w of woorden) {
        const s = Math.max(3 * metSynoniemen(w, titel, vaag), metSynoniemen(w, rest, vaag), metSynoniemen(w, extra, vaag) / 2);
        if (s) raak++;
        else if (!deels) return null;
        score += s;
      }
      if (!raak) return null;
      if (deels) score += raak * 100;
      // Bij gelijke stand de kortste titel: "Marstek Venus A" vóór "Marstek Venus A vs ...".
      return { item, score: score - titel.length / 100, i };
    }).filter(Boolean)
      // Een vergelijking noemt twee batterijen en past dus snel; de batterij zelf gaat voor.
      .sort((a, b) => (a.item.s === "v") - (b.item.s === "v") || b.score - a.score || a.i - b.i).map((r) => r.item);
    for (const vaag of [0, 1, 2]) {
      const uit = ronde(vaag);
      if (uit.length) return uit;
    }
    return ronde(1, true);
  }

  /* ------------------------------------------------------------------
     Het venster
     ------------------------------------------------------------------ */

  const GROEPEN = [["p", "Uitleg en hulp"], ["b", "Batterijen"], ["w", "Woorden uitgelegd"], ["v", "Naast elkaar"]];
  const PER_GROEP = { p: 5, b: 6, w: 3, v: 3 };
  const BEGIN = ["advies.html", "rekenmodule.html", "wat-kost-een-thuisbatterij.html", "saldering-stopt.html", "thuisbatterij-met-stekker.html"];

  const ontsnap = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const itemHtml = (i) => `<li><a class="zoek-item" href="/${ontsnap(i.u)}"><b>${ontsnap(i.t)}</b>${i.x ? `<span>${ontsnap(i.x)}</span>` : ""}</a></li>`;
  const groepHtml = (kop, items) => `<h3>${kop}</h3><ul>${items.map(itemHtml).join("")}</ul>`;

  function resultaatHtml(index, vraag) {
    const begin = groepHtml("Vaak bekeken", BEGIN.map((u) => index.find((i) => i.u === u)).filter(Boolean));
    if (!vraag.trim()) return begin;
    const treffers = zoek(index, vraag);
    if (!treffers.length) return `<p class="zoek-leeg">Niets gevonden voor "${ontsnap(vraag.trim())}". Probeer een merk, een model of een woord als noodstroom.</p>${begin}`;
    // De groep met de beste treffer staat bovenaan.
    const volgorde = [...GROEPEN].sort((a, b) => plek(a[0]) - plek(b[0]));
    function plek(s) { const n = treffers.findIndex((t) => t.s === s); return n < 0 ? Infinity : n; }
    return volgorde.map(([s, kop]) => {
      const items = treffers.filter((t) => t.s === s).slice(0, PER_GROEP[s]);
      return items.length ? groepHtml(kop, items) : "";
    }).join("");
  }

  function koppel(doc) {
    const knop = doc && doc.querySelector(".zoek-knop");
    if (!knop || !("HTMLDialogElement" in window)) { if (knop) knop.hidden = true; return; }
    let venster, veld, lijst, melding, index = null;

    function teken() {
      if (!index) return;
      lijst.innerHTML = resultaatHtml(index, veld.value);
      const n = lijst.querySelector(".zoek-leeg") ? 0 : lijst.querySelectorAll(".zoek-item").length;
      melding.textContent = veld.value.trim() ? `${n} ${n === 1 ? "resultaat" : "resultaten"}` : "";
    }

    function haalIndex() {
      lijst.innerHTML = '<p class="zoek-leeg">Laden…</p>';
      fetch("/data/zoekindex.json").then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then((d) => { index = d; teken(); })
        .catch(() => { lijst.innerHTML = '<p class="zoek-leeg">Zoeken lukt nu niet. In het menu staan alle pagina\'s.</p>'; });
    }

    function bouw() {
      venster = doc.createElement("dialog");
      venster.className = "zoek-venster";
      venster.setAttribute("aria-label", "Zoeken op deze site");
      venster.innerHTML = `<form class="zoek-balk" role="search">
          <input type="search" id="zoekAlles" aria-label="Zoek een batterij of onderwerp" placeholder="Merk of onderwerp" autocomplete="off" enterkeyhint="go">
          <button type="button" class="zoek-sluit">Sluiten</button>
        </form>
        <p class="visueel-verborgen" role="status"></p>
        <div class="zoek-lijst"></div>`;
      doc.body.appendChild(venster);
      veld = venster.querySelector("input");
      lijst = venster.querySelector(".zoek-lijst");
      melding = venster.querySelector("[role=status]");
      veld.addEventListener("input", teken);
      // Enter opent de bovenste treffer.
      venster.querySelector("form").addEventListener("submit", (e) => {
        e.preventDefault();
        const eerste = veld.value.trim() && !lijst.querySelector(".zoek-leeg") && lijst.querySelector(".zoek-item");
        if (eerste) eerste.click();
      });
      venster.querySelector(".zoek-sluit").addEventListener("click", () => venster.close());
      venster.addEventListener("click", (e) => {
        // Een klik naast het venster, of een link naar een plek op deze pagina.
        if (e.target === venster || e.target.closest(".zoek-item")) venster.close();
      });
      // Pijltje omlaag en omhoog lopen door de treffers.
      venster.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        const rij = [veld, ...lijst.querySelectorAll(".zoek-item")];
        const nu = rij.indexOf(doc.activeElement);
        const doel = rij[nu + (e.key === "ArrowDown" ? 1 : -1)];
        if (doel) { e.preventDefault(); doel.focus(); }
      });
    }

    knop.addEventListener("click", () => {
      if (!venster) bouw();
      venster.showModal();
      veld.focus();
      veld.select();
      if (index) teken(); else haalIndex();
    });
  }

  return { normaal, termen, past, filter, zoek, resultaatHtml, koppel };
});
