/* ==========================================================================
   Eén dag zon, batterij en huis: het bewegende beeld boven aan de voorpagina.

   De opening legde in een alinea uit wat een thuisbatterij doet. Dit laat het
   zien, en rekent echt mee: elk getal in beeld komt uit de som hieronder en
   niet uit een vast filmpje. Met de schuif zet je zelf de tijd, met de twee
   knoppen haal je de batterij weg en zie je wat dat scheelt.

   De aannames: een zonnige dag, 2.900 kWh per jaar waarvan 70% buiten de
   zonuren (gelijk aan dagmaat.js en de rekenmodule, een proef bewaakt dat) en
   een batterij met 5 kWh bruikbaar. De zon levert in dit beeld van 9 tot 18
   uur. De dag loopt van 9 uur tot 9 uur de volgende ochtend, dus de avond en
   de nacht staan er als één geheel in.

   Speelt één keer, alleen als het in beeld is, en staat dan stil. Bij "minder
   beweging" in het systeem speelt hij niet vanzelf.

   Werkt in de browser en in Node (require), voor de proeven.
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else { root.Dagscene = api; api.koppel(root.document); }
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  const BEGIN = 9, EIND = 33, ZON_OP = 9, ZON_ONDER = 18;
  const PER_DAG = 2900 / 365;   // kWh
  const BATTERIJ = 5;           // kWh bruikbaar
  const OPWEK = 14;             // kWh op deze zonnige dag
  const STAP = 0.05;            // uur

  /* Verbruik in kW buiten de zonuren, per uur vanaf 18 uur: de avondpiek, de
     nacht en het ontbijt. Alleen de verhouding telt; de som wordt 70% van de dag. */
  const VORM = [0.8, 0.75, 0.6, 0.55, 0.45, 0.35, 0.15, 0.14, 0.14, 0.14, 0.14, 0.15, 0.35, 0.5, 0.35];
  const VORM_SOM = VORM.reduce((a, b) => a + b, 0);

  function verbruik(uur) {
    if (uur < ZON_ONDER) return (PER_DAG * 0.3) / (ZON_ONDER - ZON_OP);
    return (VORM[Math.min(VORM.length - 1, Math.floor(uur - ZON_ONDER))] / VORM_SOM) * PER_DAG * 0.7;
  }

  function opwek(uur) {
    if (uur <= ZON_OP || uur >= ZON_ONDER) return 0;
    const duur = ZON_ONDER - ZON_OP;
    return ((OPWEK * Math.PI) / (2 * duur)) * Math.sin((Math.PI * (uur - ZON_OP)) / duur);
  }

  /** De hele dag in stapjes: vermogens in kW, inhoud en netafname in kWh. */
  function dag(metBatterij) {
    const uit = [];
    let inhoud = 0, vanNet = 0;
    const n = Math.round((EIND - BEGIN) / STAP);
    for (let i = 0; i <= n; i++) {
      const uur = BEGIN + i * STAP;
      const zon = opwek(uur + STAP / 2), huis = verbruik(uur + STAP / 2);
      const over = zon - huis;
      let batterij = 0; // plus is laden, min is ontladen
      if (metBatterij) batterij = over > 0 ? Math.min(over, (BATTERIJ - inhoud) / STAP) : -Math.min(-over, inhoud / STAP);
      const net = huis + batterij - zon; // plus is afnemen, min is terugleveren
      uit.push({ uur, zon, huis, batterij, net, inhoud, vanNet });
      inhoud += batterij * STAP;
      vanNet += Math.max(0, net) * STAP;
    }
    return uit;
  }

  const DAGEN = { met: dag(true), zonder: dag(false) };

  function stand(uur, metBatterij) {
    const lijst = metBatterij ? DAGEN.met : DAGEN.zonder;
    const i = Math.round((Math.min(EIND, Math.max(BEGIN, uur)) - BEGIN) / STAP);
    return lijst[i];
  }

  const komma = (n) => n.toFixed(1).replace(".", ",");

  function klok(uur) {
    const m = Math.round((uur % 24) * 60 / 15) * 15;
    return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  }

  /** Wat er op dit moment gebeurt, in één of twee korte zinnen. */
  function bijschrift(uur, met) {
    const s = stand(uur, met);
    if (uur >= EIND) return `Dit huis haalde ${komma(s.vanNet)} kWh van het net. ${met ? "Zonder" : "Met"} batterij was dat ${komma(stand(EIND, !met).vanNet)} kWh.`;
    if (uur < ZON_ONDER) {
      if (s.zon < s.huis) return uur < 13 ? "De zon komt op gang." : "De zon zakt weg.";
      if (!met) return "De zon levert meer dan je huis gebruikt. De rest gaat meteen het net op.";
      return s.inhoud < BATTERIJ - 0.05
        ? "De zon levert meer dan je huis gebruikt. De rest gaat de batterij in."
        : "De batterij is vol. Wat je nu over hebt, gaat het net op.";
    }
    if (uur < 19.5) return met ? "De zon gaat onder. Je huis draait nu op de batterij." : "De zon gaat onder. Alle stroom komt nu van het net.";
    if (!met) return "De zon is weg. Alle stroom komt nu van het net.";
    if (s.inhoud < 0.05) return "De batterij is leeg. Het laatste beetje komt van het net.";
    if (uur < 23) return "De zon is weg. Je huis draait op de stroom van vanmiddag.";
    if (uur < 30) return "Iedereen slaapt. De koelkast draait op zonnestroom.";
    return "Koffie op de zon van gisteren.";
  }

  /* Kleur van de lucht: overdag licht, daarna via de schemering naar nacht. */
  const LUCHT = [[9, [215, 240, 234]], [16, [215, 240, 234]], [18, [253, 226, 170]], [20, [22, 72, 68]], [22, [10, 55, 51]], [29, [10, 55, 51]], [31, [94, 132, 128]], [33, [215, 240, 234]]];
  function lucht(uur) {
    let i = 1;
    while (i < LUCHT.length - 1 && uur > LUCHT[i][0]) i++;
    const [a, ka] = LUCHT[i - 1], [b, kb] = LUCHT[i];
    const t = Math.min(1, Math.max(0, (uur - a) / (b - a)));
    return `rgb(${ka.map((k, j) => Math.round(k + (kb[j] - k) * t)).join(",")})`;
  }

  function koppel(doc) {
    const el = doc && doc.querySelector(".dagscene");
    if (!el) return;
    const q = (s) => el.querySelector(s);
    const deel = { lucht: q(".ds-lucht"), zon: q(".ds-zon"), nacht: q(".ds-nacht"), raam: q(".ds-raam"), accu: q(".ds-accu"), lading: q(".ds-lading"),
      sZon: q(".ds-s-zon"), sHuis: q(".ds-s-huis"), sAccu: q(".ds-s-accu"), sNet: q(".ds-s-net") };
    const tijd = q(".ds-klok"), vol = q(".ds-vol"), net = q(".ds-net"), ander = q(".ds-ander"), tekst = q(".ds-tekst"), schuif = q("input"), knop = q(".ds-speel");
    const keuzes = [...el.querySelectorAll("[data-batterij]")];
    const DUUR = 12000; // ms voor een heel etmaal
    let uur = BEGIN, met = true, speelt = false, vorige = 0;

    function stroom(lijn, kw) {
      lijn.style.opacity = Math.abs(kw) < 0.02 ? 0 : 1;
      lijn.style.strokeWidth = 3 + Math.min(3, Math.abs(kw) * 1.5);
      lijn.style.strokeDashoffset = -Math.sign(kw) * (uur - BEGIN) * 48;
    }

    function teken() {
      const s = stand(uur, met);
      deel.lucht.style.fill = lucht(uur);
      // De zon beschrijft een boog van links naar rechts en zakt achter de grond.
      const t = (uur - 8.5) / 10, weer = (uur - 32.5) / 10;
      const p = uur > 31 ? weer : t;
      deel.zon.style.transform = `translate(${40 + p * 400}px, ${210 - 175 * Math.sin(Math.PI * p)}px)`;
      deel.zon.style.opacity = p < -0.15 || p > 1.15 ? 0 : 1;
      deel.nacht.style.opacity = Math.max(0, Math.min(1, Math.min(uur - 19, 31 - uur)));
      deel.raam.style.fill = uur > 17.5 && uur < 23.5 || uur > 30 && uur < 32.5 ? "var(--kleur-accent)" : "var(--kleur-rand)";
      deel.accu.style.opacity = met ? 1 : 0;
      deel.lading.style.transform = `scaleY(${s.inhoud / BATTERIJ})`;
      stroom(deel.sZon, s.zon);
      stroom(deel.sHuis, s.huis);
      stroom(deel.sAccu, s.batterij);
      stroom(deel.sNet, s.net);
      const nu = klok(uur), procent = `${Math.round((s.inhoud / BATTERIJ) * 100)}%`;
      const zin = bijschrift(uur, met);
      tijd.textContent = nu;
      vol.textContent = met ? procent : "geen";
      net.textContent = `${komma(s.vanNet)} kWh`;
      ander.textContent = `${met ? "zonder" : "met"} ${komma(stand(uur, !met).vanNet)} kWh`;
      if (tekst.textContent !== zin) tekst.textContent = zin;
      schuif.value = uur;
      schuif.setAttribute("aria-valuetext", `${nu}. ${zin}`);
    }

    function stap(nu) {
      if (!speelt) return;
      // Een tabblad op de achtergrond levert één groot gat op; dat telt niet mee.
      uur = Math.min(EIND, uur + (Math.min(100, nu - vorige) / DUUR) * (EIND - BEGIN));
      vorige = nu;
      if (uur >= EIND) zet(false);
      teken();
      if (speelt) requestAnimationFrame(stap);
    }

    function zet(aan) {
      if (aan === speelt) return;
      speelt = aan;
      knop.textContent = aan ? "Pauze" : uur >= EIND ? "Opnieuw" : "Speel af";
      if (aan) { vorige = performance.now(); requestAnimationFrame(stap); }
    }

    knop.addEventListener("click", () => {
      if (!speelt && uur >= EIND) uur = BEGIN;
      zet(!speelt);
    });
    schuif.addEventListener("input", () => {
      uur = Number(schuif.value);
      zet(false);
      knop.textContent = uur >= EIND ? "Opnieuw" : "Speel af";
      teken();
    });
    keuzes.forEach((k) => k.addEventListener("click", () => {
      met = k.dataset.batterij === "met";
      keuzes.forEach((x) => x.setAttribute("aria-pressed", String(x === k)));
      teken();
    }));
    teken();

    const rustig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!rustig && "IntersectionObserver" in window) {
      const kijker = new IntersectionObserver((items) => {
        if (!items.some((i) => i.isIntersecting)) return;
        kijker.disconnect();
        // Wie de schuif of knop al gebruikte, houdt zijn eigen stand.
        if (uur === BEGIN) zet(true);
      }, { threshold: 0.6 });
      kijker.observe(q("svg"));
    }
  }

  return { BEGIN, EIND, BATTERIJ, stand, bijschrift, klok, koppel };
});
