/* ==========================================================================
   De batterijkaart - één opmaak, gebruikt door de browser én de generator
   ==========================================================================

   Waarom dit bestand bestaat: de vergelijker op de homepage tekende zijn
   kaarten pas in de browser. In de HTML die een bezoeker (of een zoekmachine)
   binnenkrijgt stond alleen "Batterijen laden...". Geen prijzen, geen
   modelnamen, en geen enkele link naar de 41 batterijpagina's - terwijl juist
   die links bepalen hoe goed die pagina's gevonden worden.

   De oplossing is niet om de opmaak in de generator na te bouwen: dan zijn er
   twee versies die vroeg of laat uit elkaar lopen. In plaats daarvan staat de
   opmaak hier, en gebruiken zowel assets/app.js als
   scripts/genereer-batterijpaginas.mjs deze functies. De generator zet de
   kaarten kant-en-klaar in index.html; de browser vervangt ze zodra iemand
   gaat filteren of sorteren, met exact dezelfde uitkomst.

   Werkt zowel in de browser (window.Kaart) als in Node (require).
   ========================================================================== */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./prijs.js"), require("./iconen.js"), require("./dagmaat.js"), require("./prijsgrafiek.js"));
  } else {
    root.Kaart = factory(root.Prijs, root.Iconen, root.Dagmaat, root.PrijsGrafiek);
  }
})(typeof self !== "undefined" ? self : globalThis, function (Prijs, Iconen, Dagmaat, PrijsGrafiek) {
  "use strict";

  const eurFmt = new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });

  const datumFmt = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric" });

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  }

  // "Sessy" + model "Sessy 5 kWh" zou anders "Sessy Sessy 5 kWh" opleveren
  const naamVan = (b) => (b.model.toLowerCase().startsWith(b.merk.toLowerCase()) ? b.model : `${b.merk} ${b.model}`);

  // ISO-datum (2026-07-13) leesbaar maken als "13 juli 2026"
  function datumNL(iso) {
    const d = new Date(`${iso}T12:00:00`);
    return Number.isNaN(d.getTime()) ? iso : datumFmt.format(d);
  }

  // Een prijs die al weken stilstaat hoort dat te zeggen op de plek waar het
  // bedrag staat. De site belooft "prijzen dagelijks gecontroleerd"; klopt dat
  // voor dit model even niet, dan is dat een mededeling en geen voetnoot in de
  // uitklap. Prijs.prijsOuderdomLabel geeft null zolang het meevalt, dus staat
  // er niets bij de meeste kaarten.
  function ouderdomHtml(item) {
    const oud = Prijs.prijsOuderdomLabel(item);
    if (!oud) return "";
    return `<span class="prijs-ouderdom" title="Dit bedrag is ${oud.dagen} dagen niet bevestigd bij de winkel; controleer het daar voordat je bestelt">prijs van ${escapeHtml(datumNL(oud.datum))}</span>`;
  }

  // true / "tekst" => ondersteund (evt. met kanttekening); false/null => niet
  function driewaardig(v) {
    // Objectvorm {status, tekst}: officiële ondersteuning ("ja") mét uitlegtekst
    if (v && typeof v === "object") return { status: v.status || "deels", tekst: v.tekst || "" };
    if (v === true) return { status: "ja", tekst: "Ja" };
    if (typeof v === "string" && v.trim()) return { status: "deels", tekst: v };
    return { status: "nee", tekst: "Nee" };
  }

  function vierwaardig(v) {
    if (v === undefined || v === null) return { status: "onbekend", tekst: "Onbekend; controleer dit bij de leverancier" };
    return driewaardig(v);
  }

  // De winkelnaam zoals de bezoeker hem leest. In de data staat bij twee
  // groothandels "(prijs excl. btw)" in de naam; die naam is ook de sleutel in
  // prijsverloop.json, dus hij blijft daar staan. Naast een bedrag dat al naar
  // incl. btw is omgerekend las het alsof dat bedrag excl. btw was.
  function winkelNaam(a) {
    const naam = String((a && a.winkel) || "").replace(/\s*\(prijs excl\. btw\)/i, "");
    return Prijs.isOmgerekend(a) ? `${naam} (omgerekend naar incl. btw)` : naam;
  }

  // Cycli en aansluiting staan als getal en vaste waarde in de data, zodat de
  // vergelijker erop kan sorteren en filteren; de toelichting komt erachter.
  const FASE_LABEL = { "1-fase": "1-fase", "3-fase": "3-fase", "beide": "1- of 3-fase" };
  function faseTekst(b) {
    if (!b || !b.fase) return "";
    return (FASE_LABEL[b.fase] || b.fase) + (b.fase_toelichting ? ` (${b.fase_toelichting})` : "");
  }
  function cycliTekst(b) {
    if (!b || !b.cycli) return "";
    return b.cycli_toelichting || new Intl.NumberFormat("nl-NL").format(b.cycli);
  }
  const eurCentFmt = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function perOpgeslagenKwhTekst(b) {
    const v = Prijs.prijsPerOpgeslagenKwh(b);
    return v === null ? "" : `${eurCentFmt.format(v)} slijtage per kWh`;
  }

  // Kooplink: de commissielink (affiliate) als die er is, anders de gewone
  // productlink. De dagelijkse prijscontrole gebruikt altijd de gewone url.
  function koopUrl(a) {
    return (a && (a.affiliate_url || a.url)) || "";
  }

  // rel voor een winkellink. Een commissielink is betaald verkeer en krijgt
  // daarom "sponsored nofollow"; een gewone link alleen "noopener", of
  // "nofollow noopener" als de winkel dat in data.winkels vraagt (nofollow:
  // true, zoals Rebor: geen commissie, dus ook geen "sponsored").
  function koopRel(a) {
    if (a && a.affiliate_url) return "sponsored nofollow noopener";
    const w = a && winkels[a.winkel];
    return w && w.nofollow ? "nofollow noopener" : "noopener";
  }

  // Gegevens per winkel (data/batterijen.json, "winkels"), voor de
  // commissielink en de rel van de link. Verzending, levertijd en retour staan
  // er ook in, maar de site toont ze niet.
  let winkels = {};
  function zetWinkels(w) {
    winkels = w && typeof w === "object" ? w : {};
  }
  /* Commissielink uit de centrale parameter van de winkel (winkels[naam].
     affiliate_param, bv. "sca_ref=..."), achter de gewone productlink: met "?"
     of, als de url al een "?" heeft, met "&". Staat de parameter er al in, dan
     blijft de url zoals hij is. Zo hoeft bij een nieuwe of gewijzigde
     productlink alleen `url` aangepast te worden. Een aanbieding met een
     eigen affiliate_url houdt die. */
  function affiliateUrl(a) {
    if (!a) return "";
    if (a.affiliate_url) return a.affiliate_url;
    const w = winkels[a.winkel];
    if (!w || !w.affiliate || !w.affiliate_param || !a.url) return "";
    const param = String(w.affiliate_param).replace(/^[?&]/, "");
    const [basis, anker] = String(a.url).split("#");
    if (basis.split(/[?&]/).slice(1).includes(param)) return a.url;
    return basis + (basis.includes("?") ? (/[?&]$/.test(basis) ? "" : "&") : "?") + param + (anker !== undefined ? "#" + anker : "");
  }

  /* Tijdelijke actie van een winkel (aanbieding.actie: tekst, tot, en een link
     onder het woord link_tekst). Gewone tekst onder "Goed om te weten": geen
     badge, en prijs en volgorde veranderen er niet door. `van` (mag
     ontbreken) is de eerste dag en `tot` de laatste, Nederlandse tijd; daarbuiten
     geeft dit niets terug. */
  function vandaagNL(nu) {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).format(nu || new Date());
  }
  function actieGeldig(a, vandaag) {
    const dag = vandaag || vandaagNL();
    return !!(a && a.actie && a.actie.tekst && a.actie.tot && dag <= a.actie.tot && dag >= (a.actie.van || ""));
  }
  /* Een code die voor iedereen geldt (actie.code en actie.korting_procent) staat
     bij de winkel zelf in plaats van onder "Goed om te weten". */
  function actieCode(a, vandaag) {
    return actieGeldig(a, vandaag) && a.actie.code ? { code: a.actie.code, procent: a.actie.korting_procent, tot: a.actie.tot } : null;
  }
  const codeTekst = (a) => { const c = actieCode(a); return c ? `code <b>${escapeHtml(c.code)}</b>: ${c.procent}% extra korting` : ""; };
  function actieHtml(a, vandaag) {
    if (!actieGeldig(a, vandaag)) return "";
    const { tekst, link, link_tekst: woord } = a.actie;
    const html = escapeHtml(tekst);
    if (!link || !woord) return html;
    return html.replace(escapeHtml(woord), () => `<a href="${escapeHtml(link)}" target="_blank" rel="nofollow noopener">${escapeHtml(woord)}</a>`);
  }

  // Disclosure onder elk blok met winkellinks waarvan er minstens één een
  // commissielink is. Dezelfde tekst staat op over-ons.html.
  const DISCLOSURE = "batterijmaatje.nl is onafhankelijk. Sommige winkellinks zijn affiliate-links. Koop je via zo'n link, dan ontvang ik een kleine vergoeding, zonder extra kosten voor jou. Dit heeft geen invloed op de volgorde of op mijn advies. Winkels kunnen geen betere plek kopen.";

  // Winkels op prijs, laagste eerst (incl. btw); winkels zonder bedrag erachter.
  function opPrijs(lijst) {
    const sleutel = (a) => { const p = Prijs.vergelijkPrijs(a); return p === null ? Infinity : p; };
    return [...(lijst || [])].sort((x, y) => sleutel(x) - sleutel(y));
  }

  function totaalprijsTekst(b) {
    if (b.totaalprijs_van_eur) {
      return eurFmt.format(b.totaalprijs_van_eur) + (b.totaalprijs_tot_eur ? " tot " + eurFmt.format(b.totaalprijs_tot_eur) : "");
    }
    // Geen bedrag uit een bron, wel een schatting: het toestel plus een
    // marktbreed installatiebedrag. Die staat er met "geschat" bij, want de
    // vergelijking op prijs per kWh doet er niet mee - anders zou een geschat
    // getal meetellen alsof het vaststaat.
    if (b.totaalprijs_geschat_van_eur) {
      return `${eurFmt.format(b.totaalprijs_geschat_van_eur)} tot ${eurFmt.format(b.totaalprijs_geschat_tot_eur)} <small>geschat</small>`;
    }
    return null;
  }

  // Merklogo: toont het officiële logo naast de merknaam zodra het bestand in
  // assets/logos/ staat en is geregistreerd in data/batterijen.json (merk_logos).
  function merkHtml(b, merkLogos) {
    const logo = (merkLogos || {})[b.merk];
    return logo
      ? `<img class="merk-logo" src="${escapeHtml(logo)}" alt="" loading="lazy"> ${escapeHtml(b.merk)}`
      : escapeHtml(b.merk);
  }

  // Koppel-score: unieke Batterijmaatje-score voor slim aansturen (0 tot 6 punten).
  // Homey, Home Assistant en dynamisch contract tellen elk: ja = 2, deels = 1, nee = 0.
  // De formule staat uitgelegd op woordenlijst.html#koppel-score en over-ons.html.
  function koppelScore(b) {
    const punt = (v) => { const s = driewaardig(v).status; return s === "ja" ? 2 : s === "deels" ? 1 : 0; };
    return punt(b.homey) + punt(b.home_assistant) + punt(b.dynamisch_contract);
  }


  /* Waar dat cijfer vandaan komt.

     De Koppel-score is het enige getal op deze site dat wij zelf bedenken, en
     wie erop sorteert laat hem de volgorde bepalen.
     Een cijfer dat de volgorde bepaalt en dat niemand kan narekenen, is
     precies waar een vergelijker zijn geloofwaardigheid verliest: dan is het
     niet te onderscheiden van een cijfer dat zo gewogen is dat er uitkomt wat
     lekker klikt.

     Dus staat de optelsom er nu bij. Dezelfde drie onderdelen die de score
     berekenen, met hun punten - één bron, geen tweede lijst die kan gaan
     afwijken van de rekensom eronder. */
  const KOPPEL_DELEN = [
    { sleutel: "home_assistant", naam: "Home Assistant" },
    { sleutel: "homey", naam: "Homey" },
    { sleutel: "dynamisch_contract", naam: "Dynamisch contract" },
  ];

  function koppelDelen(b) {
    return KOPPEL_DELEN.map((d) => {
      const oordeel = driewaardig(b[d.sleutel]);
      return {
        naam: d.naam,
        status: oordeel.status,
        tekst: oordeel.tekst,
        punten: oordeel.status === "ja" ? 2 : oordeel.status === "deels" ? 1 : 0,
      };
    });
  }

  // Voor het title-attribuut op de regel: de hele som op één regel tekst.
  function koppelSamenvatting(b) {
    return koppelDelen(b).map((d) => `${d.naam} ${d.punten}/2`).join(", ");
  }

  /* De uitsplitsing zoals hij op de productpagina staat, waar de ruimte er is
     en het cijfer het onderwerp is. In de lijst staat de korte vorm: drie
     vakjes die de vorm van de score laten zien, met dezelfde som in de titel. */
  function koppelUitsplitsingHtml(b) {
    const delen = koppelDelen(b);
    const totaal = delen.reduce((n, d) => n + d.punten, 0);
    const regels = delen.map((d) => `<li class="uitsplitsing-regel status-${d.status}">
        <span class="uitsplitsing-naam">${escapeHtml(d.naam)}</span>
        <span class="uitsplitsing-punten"><b>${d.punten}</b><span class="van">/2</span></span>
        <span class="uitsplitsing-uitleg">${escapeHtml(d.tekst)}</span>
      </li>`).join("\n      ");
    return `<div class="koppel-uitsplitsing">
      <b class="uitsplitsing-kop">Zo komt de Koppel-score op ${totaal} van 6</b>
      <ul class="uitsplitsing-lijst">
      ${regels}
      </ul>
      <p class="uitsplitsing-voet">Twee punten per volledige ondersteuning, één per gedeeltelijke, nul als het niet kan. Meer over de weging staat bij <a href="/woordenlijst.html#koppel-score">de uitleg</a>.</p>
    </div>`;
  }

  function koppelScoreBadge(b) {
    const score = koppelScore(b);
    const klasse = score >= 5 ? "niveau-hoog" : score >= 3 ? "niveau-midden" : "niveau-laag";
    return `<span class="badge koppel-score ${klasse}" title="Koppel-score ${score} van 6: punten voor samenwerking met Homey, Home Assistant en een dynamisch energiecontract (2 punten per volledige, 1 per gedeeltelijke ondersteuning). Tik voor de details.">${Iconen.svg("koppeling")} Koppel-score ${score}/6</span>`;
  }

  function badgeHtml(label, waarde, titelJa) {
    const d = driewaardig(waarde);
    const icoon = Iconen.svg(d.status === "ja" ? "ja" : d.status === "deels" ? "deels" : "nee");
    const titel = d.status === "deels" ? d.tekst : d.status === "ja" ? (titelJa || "Ondersteund") : "Niet ondersteund";
    return `<span class="badge ${d.status}" data-uitleg="${escapeHtml(label)}" title="${escapeHtml(titel)}">${icoon} <span class="label">${escapeHtml(label)}</span></span>`;
  }

  function noodstroomBadge(b) {
    const d = vierwaardig(b.noodstroom);
    const icoon = Iconen.svg({ ja: "ja", deels: "deels", nee: "nee", onbekend: "onbekend" }[d.status]);
    return `<span class="badge ${d.status}" data-uitleg="Noodstroom" title="${escapeHtml(b.noodstroom_uitleg || d.tekst)}">${icoon} <span class="label">Noodstroom</span></span>`;
  }


  /* ---- De dagmaat -------------------------------------------------------

     De rekensom en de teksten staan in assets/dagmaat.js, want een
     productpagina laadt dit bestand niet en heeft die uitleg wel nodig. Hier
     alleen de vertaling van een batterij naar de twee getallen die de dagmaat
     nodig heeft: de opgegeven capaciteit, en of vaststaat dat dat de bruikbare
     maat is. */
  const dagmaatMaat = (b) => ({
    capaciteit: b.capaciteit_kwh,
    bevestigd: Prijs.capaciteitBevestigd(b),
    id: b.id,
  });

  /* Het balkje stond er zonder woorden bij, en dan is het een raadsel: is
     dat de lading, de kwaliteit, de levensduur? Er staat nu bij wat het is:
     hoeveel van een gemiddelde dag buiten de zonuren de batterij opvangt. */
  function dagmaatLabel(b, verbruik) {
    const d = Dagmaat.bereken(dagmaatMaat(b), verbruik);
    if (!d) return "";
    const tekst = d.over > 0 ? "dekt een hele dag" : `dekt ${Math.round(d.deel * 100)}% van een dag`;
    return `<span class="dagmaat-label">${tekst}</span>`;
  }
  const dagmaatHtml = (b, verbruik) => Dagmaat.baanHtml(dagmaatMaat(b), verbruik) + dagmaatLabel(b, verbruik);

  function dagmaatUitlegHtml(b, verbruik) {
    const maat = dagmaatMaat(b);
    const d = Dagmaat.bereken(maat, verbruik);
    if (!d) return "";
    return `<div class="dagmaat-uitleg" data-capaciteit="${b.capaciteit_kwh}" data-bevestigd="${d.bevestigd ? "1" : "0"}" data-batterij="${escapeHtml(b.id)}">
      ${Dagmaat.uitlegHtml(maat, verbruik)}
    </div>`;
  }

  /* Niet elke productlink gaat naar de fabrikant. Van HYXi en Voltdeer is er
     geen Nederlandse fabrikantpagina, en dan wijst de link naar StekkerDeal.
     "Officiële productpagina" zou daar niet kloppen, dus de tekst volgt het
     adres. Staat de merknaam in de domeinnaam, dan is het de fabrikant. */
  function productpaginaTekst(b) {
    let host = "";
    try { host = new URL(b.product_url).hostname.replace(/^www\./, ""); } catch { return "productpagina"; }
    // Het eerste woord van het merk is genoeg: "LG Energy Solution" zit op lgessbattery.com.
    const merk = String(b.merk || "").toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, "");
    return merk && host.replace(/[^a-z0-9]/g, "").includes(merk)
      ? `officiële productpagina van ${b.merk}`
      : `productpagina op ${host}`;
  }

  /* Rendement: van elke kWh die je erin stopt, hoeveel er weer uitkomt. Het
     getal betekent niet bij elke fabrikant hetzelfde, en het verschil is groter
     dan het verschil tussen de merken. Zendure geeft 90% "aan de paneelzijde",
     HomeWizard 70 tot 85% van stopcontact tot stopcontact; een accupakket los
     haalt al snel 95%, maar daar zit de omvormer nog niet bij. Daarom staat
     er altijd bij waarover gemeten is (rendement_soort):
       "ac"       stopcontact in, stopcontact uit: wat je echt terugkrijgt
       "zonzijde" laden uit de zonnepanelen, ontladen naar het huis
       "accu"     alleen het accupakket, zonder omvormer
     Alleen "ac" gaat de rekenmodule in; de andere twee liggen hoger dan wat
     er bij een stekkerbatterij uit het stopcontact komt. */
  const RENDEMENT_SOORT = {
    ac: "van stopcontact tot stopcontact",
    zonzijde: "laden uit de zonnepanelen, uit het stopcontact is het minder",
    accu: "alleen het accupakket zonder omvormer, heen en terug is het minder",
  };
  function rendement(b) {
    if (!b || typeof b.rendement_pct !== "number") return null;
    const pct = (x) => String(x).replace(".", ",");
    const tot = typeof b.rendement_tot_pct === "number" && b.rendement_tot_pct > b.rendement_pct ? b.rendement_tot_pct : null;
    return {
      tekst: tot ? `${pct(b.rendement_pct)} tot ${pct(tot)}%` : `${pct(b.rendement_pct)}%`,
      waarover: RENDEMENT_SOORT[b.rendement_soort] || "niet duidelijk waarover gemeten",
      bron: b.rendement_bron || "",
      // Een bereik telt in de rekenmodule met het midden.
      reken: b.rendement_soort === "ac" ? Math.round(tot ? (b.rendement_pct + tot) / 2 : b.rendement_pct) : null,
    };
  }
  function rendementHtml(b) {
    const r = rendement(b);
    if (!r) return null;
    return `${escapeHtml(r.tekst)} <small>(${escapeHtml(r.waarover)}${r.bron ? `; ${escapeHtml(r.bron)}` : ""})</small>`;
  }

  /* Eén vorm voor elk oordeel op een schaal, zie .waardering in de opmaak.
     Eerder stonden hier sterren; die lezen als een recensiecijfer van
     gebruikers, terwijl dit een rekensom is die op uitleg.html staat. */
  function waardering(score, max) {
    const n = Math.max(0, Math.min(max, Math.round(Number(score) || 0)));
    const deel = n / max;
    const niveau = deel >= 0.8 ? "hoog" : deel >= 0.5 ? "midden" : "laag";
    return `<span class="waardering niveau-${niveau}" role="img" aria-label="${n} van ${max}"><b>${n}</b><span class="van">/${max}</span></span>`;
  }

  function sterren(score) {
    const s = Math.max(0, Math.min(5, Math.round(score || 0)));
    const ster = (gevuld) => Iconen.svg("ster", { gevuld });
    return `<span class="sterren-rij" role="img" aria-label="${s} van 5 sterren">${ster(true).repeat(s)}${ster(false).repeat(5 - s)}</span>`;
  }

  // Productfoto van een batterij, als die er is. Twee vormen zijn toegestaan:
  // een bestand in de repository ("assets/producten/sessy-5kwh.webp") of een
  // volledige URL naar een externe bron. Zonder foto blijft de kaart zoals hij
  // was; er komt geen leeg vak.
  //
  // De afmetingen staan vast in de opmaak, zodat de kaart niet verspringt zodra
  // de afbeelding binnenkomt. Alle foto's laden lui: op de vergelijker staan er
  // tientallen onder de vouw.
  //
  // Ook zonder foto komt het kader er. Veertien van de 41 batterijen hebben er
  // geen, en die kaarten waren daardoor 279 px korter dan hun buren. In een rij
  // van drie rekt elke kaart mee met de langste, dus dat verschil werd geen
  // kortere kaart maar een gat onderin. Een leeg kader is eerlijker: je ziet
  // dat er geen foto is in plaats van dat de rij scheef staat.
  function fotoHtml(b) {
    const foto = b.afbeelding;
    if (!foto) {
      return `<div class="kaart-foto leeg" aria-hidden="true">
          ${Iconen.svg("batterij")}
          <span>Geen foto beschikbaar</span>
        </div>`;
    }
    const bron = b.afbeelding_bron ? `<span class="foto-bron">${escapeHtml(b.afbeelding_bron)}</span>` : "";
    return `<div class="kaart-foto">
          <img src="${escapeHtml(foto)}" alt="${escapeHtml(naamVan(b))}" loading="lazy" decoding="async" width="600" height="450">
          ${bron}
        </div>`;
  }

  /* De volgorde waarin de vergelijker begint, en de generator gebruikt hem
     ook, zodat de voorgerenderde lijst gelijk staat aan wat app.js tekent.

     Beste prijs per kWh bovenaan, met onbekende en te oude prijzen achteraan.
     Tot oktober 2026 stond hier de Koppel-score voorop; een journalist en een
     vergelijkingsreviewer vonden allebei dat een leek eerst wil zien wat
     opslag kost, en de Koppel-score blijft een sorteeroptie. */
  function standaardVolgorde(lijst) {
    const sleutel = (b) => { const v = Prijs.prijsPerKwh(b); return (v && Number.isFinite(v) ? v : 1e9) + (Prijs.prijsAchteraan(b) ? 1e6 : 0); };
    return [...lijst].sort((a, b) => sleutel(a) - sleutel(b) || koppelScore(b) - koppelScore(a));
  }

  /* De resultaatregel: dezelfde batterij, maar dan om kolommen te vergelijken
     in plaats van producten.

     Waarom deze naast de kaart bestaat: een kaart is ruim 1.100 px hoog, dus
     op een scherm passen er drie. Wie twintig batterijen tegen elkaar houdt
     scrollt zich suf en moet onthouden wat er drie schermen hoger stond. In
     een regel staan de vier getallen onder elkaar uitgelijnd, met cijfers van
     gelijke breedte, en zie je er vijf tegelijk.

     Dezelfde volgorde als op de zustersites: plek, model, drie feiten, score,
     prijs. Alleen de kolomnamen verschillen per site. */
  /* Een kleine foto voor in de regel. Zonder foto's was de lijst een bord vol
     cijfers in twee kleuren: elk product zag er hetzelfde uit tot je de naam
     las. Een plaatje laat je in een oogopslag een stekkerbatterij van een
     kast aan de muur onderscheiden. Zonder foto blijft het vakje staan, zodat
     de namen onder elkaar blijven beginnen. */
  function regelFoto(b) {
    if (!b.afbeelding) return `<span class="regel-foto leeg" aria-hidden="true"></span>`;
    return `<span class="regel-foto"><img src="${escapeHtml(b.afbeelding)}" alt="" loading="lazy" decoding="async" width="88" height="66"></span>`;
  }

  /* Hooguit een paar kenmerken die iets zeggen over de keuze, en elk met een
     eigen kleur omdat ze iets anders betekenen: groen is iets wat hij kan,
     amber is iets van de winkel op dit moment. Geen versiering: staat er
     niets bijzonders, dan staat er niets. */
  /* Komt er bij deze prijs nog een omvormer? Een losse module van € 125 per kWh
     stond op plek 1, terwijl "laagste prijs per kWh" bij plek 5 stond (€ 217,
     omdat modules niet meededen). Dat las als een fout. De volgorde laat de
     laagste prijs al zien; dit label zegt wat er aan die prijs ontbreekt. */
  function omvormerApart(b) {
    return /alleen batterij|losse batterij|excl\. [^;,]*omvormer|omvormer[^;,]* apart/i.test(b.prijs_omvat || "");
  }

  function regelKenmerken(b) {
    const uit = [];
    if (omvormerApart(b)) uit.push(`<span class="kenmerk kenmerk-prijs" title="Dit is de prijs van de losse batterij. Er moet nog een hybride omvormer bij.">omvormer apart</span>`);
    if (Prijs.heeftKorting(b)) uit.push(`<span class="kenmerk kenmerk-actie">aanbieding</span>`);
    if (vierwaardig(b.noodstroom).status === "ja") uit.push(`<span class="kenmerk kenmerk-kan" title="${escapeHtml(b.noodstroom_uitleg || "Kan noodstroom leveren bij een stroomstoring")}">noodstroom</span>`);
    return uit.length ? `<span class="regel-kenmerken">${uit.join("")}</span>` : "";
  }

  /* Maatkeuze. Een systeem in meerdere maten staat als één regel in de
     vergelijker (REDACTIE.md), met de prijs van de basismaat. Met deze keuze
     zie je in dezelfde regel wat een andere maat kost en per kWh. De keuze
     komt uit opties.maatKeuze ({id: kwh}); zonder keuze en met een
     capaciteitsfilter de kleinste maat die in dat filter past, anders de
     basismaat. Alleen maten met een prijs zijn te kiezen: een maat zonder
     bedrag zou de regel leeg maken. */
  function maatKeuze(b, o) {
    const lijst = Prijs.matenMetPrijs(b);
    if (!lijst) return null;
    const metPrijs = lijst.filter((x) => x.prijs);
    if (metPrijs.length < 2) return null;
    const gewild = o && o.maatKeuze && o.maatKeuze[b.id];
    let gekozen = typeof gewild === "number" ? metPrijs.find((x) => Math.abs(x.maat.kwh - gewild) < 0.005) : null;
    if (!gekozen && o && o.capaciteitFilter) {
      const f = Prijs.maatInFilter(b, o.capaciteitFilter);
      if (f && f.kwh) gekozen = metPrijs.find((x) => Math.abs(x.maat.kwh - f.kwh) < 0.005) || null;
    }
    if (!gekozen) gekozen = metPrijs.find((x) => x.prijs.soort === "regel") || metPrijs[0];
    return { lijst: metPrijs, gekozen, zonderPrijs: lijst.length - metPrijs.length };
  }

  function maatKeuzeHtml(b, k) {
    if (!k) return "";
    const opties = k.lijst.map((x) => {
      const kwh = Math.round(x.maat.kwh * 100) / 100;
      const sel = x === k.gekozen ? " selected" : "";
      return `<option value="${kwh}"${sel}>${escapeHtml(nlKwh(kwh))}</option>`;
    }).join("");
    return `<label class="maat-keuze"><span class="visueel-verborgen">Maat van de ${escapeHtml(naamVan(b))}</span><select class="maat-select" data-id="${escapeHtml(b.id)}" title="Kies een maat: prijs en prijs per kWh passen zich aan">${opties}</select> kWh</label>${k.zonderPrijs ? `<small class="maten" title="Voor deze maten heb ik geen winkelprijs; zie de batterijpagina">+${k.zonderPrijs} ${k.zonderPrijs === 1 ? "maat" : "maten"} zonder prijs</small>` : ""}`;
  }

  // Bedrag, prijs per kWh, kooplink en winkelregel voor de gekozen maat.
  // Bij de basismaat precies wat de regel al toonde.
  function prijsVoorKeuze(b, k) {
    const beste = Prijs.beste(b);
    const basis = { beste, vergelijk: Prijs.vergelijkPrijs(beste), perKwh: Prijs.prijsPerKwh(b), kwh: b.capaciteit_kwh, winkelHtml: null, link: beste };
    if (!k || k.gekozen.prijs.soort === "regel") return basis;
    const p = k.gekozen.prijs;
    const kwh = k.gekozen.maat.kwh;
    const uit = { beste, vergelijk: p.prijs, perKwh: Math.round(p.prijs / kwh), kwh, link: null, winkelHtml: "" };
    if (p.soort === "winkel" && p.aanbieding) {
      uit.link = p.aanbieding;
      uit.winkelHtml = `bij ${escapeHtml(winkelNaam(p.aanbieding))}`;
    } else if (p.soort === "samengesteld") {
      uit.link = beste;
      const uitleg = `Basis ${eurFmt.format(p.basis)}${beste && beste.winkel ? ` bij ${winkelNaam(beste)}` : ""} plus ${p.aantal} × ${p.uitbreiding} à ${eurFmt.format(Prijs.vergelijkPrijs(p.aanbieding))} bij ${winkelNaam(p.aanbieding)}`;
      uit.winkelHtml = `<span title="${escapeHtml(uitleg)}">samengesteld: basis + ${p.aantal}&times; ${escapeHtml(p.uitbreiding)}</span>`;
    } else {
      uit.winkelHtml = "prijs uit een bron, geen winkellink";
    }
    return uit;
  }

  function regelHtml(b, opties, plek) {
    const o = opties || {};
    // vergelijkPrijs neemt de aanbieding, niet de batterij - dezelfde aanroep
    // als in kaartHtml. Met het verkeerde argument komt er null uit en stond er
    // bij elke regel "Op aanvraag".
    const keuze = maatKeuze(b, o);
    const k = prijsVoorKeuze(b, keuze);
    const beste = k.link;
    const vergelijk = k.vergelijk;
    const perKwh = k.perKwh;
    const capaciteit = keuze
      ? maatKeuzeHtml(b, keuze)
      : b.capaciteit_kwh ? `${String(b.capaciteit_kwh).replace(".", ",")} kWh${Prijs.maten(b) ? ` <small class="maten">${Prijs.maten(b).length} maten, tot ${nlKwh(Prijs.capaciteitBereik(b).max)}</small>` : ""}${maatInFilterHtml(b, o.capaciteitFilter)}` : "Onbekend";
    const score = koppelScore(b);
    const geselecteerd = (o.selectie || []).includes(b.id);

    return `
    <article class="resultaat-regel" data-id="${escapeHtml(b.id)}">
      <span class="regel-plek cijfer">${plek}</span>
      <div class="regel-naam">
        ${regelFoto(b)}
        <div class="regel-naam-tekst">
        <h3><a class="kop-link" href="batterij/${encodeURIComponent(b.id)}.html">${b.model.toLowerCase().startsWith(b.merk.toLowerCase()) ? "" : `<span class="regel-merk">${escapeHtml(b.merk)}</span> `}${escapeHtml(b.model)}</a></h3>
        <div class="regel-onder">
        ${regelKenmerken(b)}
        <label class="regel-vergelijk" title="Selecteer om te vergelijken (max. 4)">
          <input type="checkbox" class="vergelijk-check" data-id="${escapeHtml(b.id)}" ${geselecteerd ? "checked" : ""}> vergelijk
        </label>
        </div>
        </div>
      </div>
      <div class="regel-waarde cijfer" data-naam="Capaciteit"><span class="regel-label">Capaciteit</span>${capaciteit}${dagmaatHtml(k.kwh !== b.capaciteit_kwh ? { ...b, capaciteit_kwh: k.kwh } : b, o.verbruik)}</div>
      <div class="regel-waarde cijfer" data-naam="Vermogen"><span class="regel-label">Vermogen</span>${b.vermogen_kw ? String(b.vermogen_kw).replace(".", ",") + " kW" : "Onbekend"}</div>
      <div class="regel-waarde cijfer" data-naam="Installatie"><span class="regel-label">Installatie</span>${b.installatie === "zelf" ? "Zelf" : "Installateur"}</div>
      <div class="regel-verloop" data-naam="Prijsverloop"><span class="regel-label">Prijsverloop 30 dagen</span>${PrijsGrafiek ? PrijsGrafiek.regelGrafiek(b.id) : ""}</div>
      <div class="regel-waarde cijfer" data-naam="Koppel-score">
        <span class="regel-label">Koppel-score</span>${score}<span class="regel-van">/6</span>
        ${/* Drie streepjes zonder namen zeiden niet welk streepje Homey was,
              en een leeg vak in het midden las als een weergavefout. Nu staat
              er per onderdeel de naam bij, met hetzelfde teken als op de
              productpagina: ✓ volledig, ◐ via een omweg, ✗ niet. */ ""}
        <ul class="koppel-delen">${koppelDelen(b).map((d) => `<li class="koppel-deel deel-${d.punten}" title="${escapeHtml(d.naam)}: ${escapeHtml(d.tekst)}">${Iconen.svg({ ja: "ja", deels: "deels", nee: "nee" }[d.status] || "nee")}<span>${escapeHtml(d.naam)}</span><span class="visueel-verborgen"> ${d.status === "ja" ? "volledig" : d.status === "deels" ? "deels" : "niet"}</span></li>`).join("")}</ul>
      </div>
      <div class="regel-slot">
        ${/* De prijs is zelf de link naar de winkel. Eerst stond hier onder elke
              regel een gevulde knop "Naar de winkel", 42 keer onder elkaar: dat
              las als een verkooppagina, en het bedrag was er niet beter
              vindbaar door. Een prijsoverzicht linkt het bedrag. */ ""}
        ${beste && beste.url && vergelijk !== null
          ? `<a class="regel-bedrag cijfer" href="${escapeHtml(koopUrl(beste))}" target="_blank" rel="${koopRel(beste)}" aria-label="${escapeHtml(eurFmt.format(vergelijk))} bij ${escapeHtml(winkelNaam(beste) || "de winkel")}: naar de aanbieding van de ${escapeHtml(naamVan(b))}, opent in een nieuw tabblad">${eurFmt.format(vergelijk)}</a>`
          : `<span class="regel-bedrag cijfer${vergelijk !== null ? "" : " bedrag-onbekend"}">${vergelijk !== null ? eurFmt.format(vergelijk) : "Op aanvraag"}</span>`}
        ${perKwh ? `<span class="regel-per cijfer">${eurFmt.format(perKwh)} per kWh opslag</span>` : ""}
        ${k.winkelHtml === null && perOpgeslagenKwhTekst(b) ? `<span class="regel-per cijfer" title="Wat de batterij zelf kost voor elke kWh die je erin opslaat: de prijs gedeeld door het aantal laadcycli maal de capaciteit">${perOpgeslagenKwhTekst(b)}</span>` : ""}
        ${k.winkelHtml !== null ? (k.winkelHtml ? `<span class="regel-winkel">${k.winkelHtml}</span>` : "") : beste && beste.url && beste.winkel ? `<span class="regel-winkel">${/^richtprijs/i.test(beste.winkel) ? "" : "bij "}${escapeHtml(winkelNaam(beste))}</span>${codeTekst(beste) ? `<span class="regel-winkel actie-code">${codeTekst(beste)}</span>` : ""}` : ""}
        ${ouderdomHtml(b)}
        ${beste && beste.url ? "" : `<a class="regel-details" href="batterij/${encodeURIComponent(b.id)}.html" aria-label="Alle details van de ${escapeHtml(naamVan(b))}">details</a>`}
      </div>
    </article>`;
  }

  /* De kop boven de regels. Staat los van de regel zelf zodat hij een keer in
     de lijst staat en niet 41 keer. */

  /* Lange lijsten tonen eerst de bovenste tien. De rest staat wel in de HTML
     (zoekmachines volgen de links), maar ingeklapt achter één knop. Reviewers
     vonden 40 regels onder elkaar te druk om een keuze te maken; wie verder
     wil kijken klikt door. Pas boven de twaalf, zodat de knop nooit één of
     twee regels verbergt. */
  const TOON_EERST = 10;
  function ingeklaptHtml(stukken, aantal, opties) {
    if (aantal <= TOON_EERST + 2) return stukken.join("");
    const open = opties && opties.alles;
    if (opties && opties.snel && !open) {
      return stukken.slice(0, TOON_EERST).join("") + `<button type="button" class="toon-alle" data-toon-alle>Toon alle ${aantal} thuisbatterijen</button>`;
    }
    return stukken.slice(0, TOON_EERST).join("")
      + `<div class="regel-extra"${open ? "" : " hidden"}>${stukken.slice(TOON_EERST).join("")}</div>`
      + (open ? "" : `<button type="button" class="toon-alle" data-toon-alle>Toon alle ${aantal} thuisbatterijen</button>`);
  }

  /* De maten van een systeem in één korte regel: "4,6 · 9,2 · 13,8 kWh".
     Bij veel maten de eerste twee en de grootste, anders wordt het een rij
     getallen waar niemand meer doorheen leest. */
  const nlKwh = (k) => String(Math.round(k * 100) / 100).replace(".", ",");
  function matenTekst(b) {
    const m = Prijs.maten(b);
    if (!m || m.length < 2) return null;
    const getallen = m.map((x) => nlKwh(x.kwh));
    const kort = getallen.length > 5 ? `${getallen[0]} · ${getallen[1]} … ${getallen[getallen.length - 1]}` : getallen.join(" · ");
    const verder = b.uitbreidbaar_tot_kwh && b.uitbreidbaar_tot_kwh > m[m.length - 1].kwh + 0.005 ? `, tot ${nlKwh(b.uitbreidbaar_tot_kwh)}` : "";
    return `${kort} kWh${verder}`;
  }

  function matenHtml(b) {
    const t = matenTekst(b);
    if (t) return ` <small class="maten" title="Verkrijgbaar in ${Prijs.maten(b).length} maten">maten: ${escapeHtml(t)}</small>`;
    return b.uitbreidbaar_tot_kwh ? ` <small>(tot ${nlKwh(b.uitbreidbaar_tot_kwh)})</small>` : "";
  }

  // Staat een model in de lijst omdat hij in een grotere (of kleinere) maat
  // past bij het capaciteitsfilter, dan zegt de regel welke maat dat is. Anders
  // zie je een batterij van 4,6 kWh onder "groot" en lijkt het filter stuk.
  function maatInFilterHtml(b, filter) {
    const m = Prijs.maatInFilter(b, filter);
    if (!m) return "";
    const tekst = m.kwh ? `in deze maat: ${nlKwh(m.kwh)} kWh${m.opbouw ? ` (${m.opbouw})` : ""}` : `uit te breiden tot deze maat (tot ${nlKwh(b.uitbreidbaar_tot_kwh)} kWh)`;
    return `<span class="maat-in-filter">${escapeHtml(tekst)}</span>`;
  }

  function lijstHtml(lijst, opties) {
    const koppen = ["Model", "Capaciteit", "Vermogen", "Installatie", "Prijsverloop", "Koppel-score", "Prijs"];
    return `<div class="resultaat-lijst">
      <div class="resultaat-regel regel-kop" aria-hidden="true">
        <span></span>${koppen.map((k) => `<span>${k}</span>`).join("")}
      </div>
      ${(() => {
        const o = opties || {};
        // Bij de standaardvolgorde (Koppel-score) een tussenkop per score.
        // Zonder die koppen was het één doorlopend bord van 42 regels; met
        // ze zie je waar de 5'en ophouden en de 4'en beginnen, en hoeveel
        // er in elke groep zitten. Bij een andere sortering hebben groepen
        // geen betekenis, dan blijft het één lijst.
        let vorige = null;
        // Met opties.snel (de lijst in de browser) worden de regels achter
        // "Toon alle" niet opgebouwd zolang ze verborgen zijn: een filter
        // bouwde anders 55 regels op om er 10 van te tonen. De voorgerenderde
        // pagina (zonder snel) krijgt ze wel, voor wie zonder JavaScript leest.
        const inklap = o.snel && !o.alles && lijst.length > TOON_EERST + 2;
        const stukken = (inklap ? lijst.slice(0, TOON_EERST) : lijst).map((b, i) => {
          let kop = "";
          if (o.groepeer) {
            const score = koppelScore(b);
            if (score !== vorige) {
              const aantal = lijst.filter((x) => koppelScore(x) === score).length;
              kop = `<div class="regel-groep"><b>Koppel-score ${score} van 6</b> <span>${aantal} ${aantal === 1 ? "batterij" : "batterijen"}</span></div>`;
              vorige = score;
            }
          }
          return kop + regelHtml(b, o, i + 1);
        });
        return ingeklaptHtml(stukken, lijst.length, o);
      })()}
    </div>${lijst.some((b) => (b.aanbiedingen || []).some((a) => a && a.affiliate_url)) ? `
    <p class="datum-stempel disclosure">${escapeHtml(DISCLOSURE)} <a href="over-ons.html#commissie">Uitleg</a></p>` : ""}`;
  }

  function kaartHtml(b, opties) {
    const o = opties || {};
    const keuze = maatKeuze(b, o);
    const k = prijsVoorKeuze(b, keuze);
    const andereMaat = k.winkelHtml !== null;
    const beste = andereMaat ? k.link : Prijs.beste(b);
    const korting = !andereMaat && Prijs.heeftKorting(b);
    const perKwh = k.perKwh;
    // De prijs die groot in beeld komt is de vergelijkprijs incl. btw. Wijkt die
    // af van wat de winkel toont, dan staat de winkelprijs er zichtbaar bij.
    const vergelijk = k.vergelijk;
    const omgerekend = !andereMaat && Prijs.isOmgerekend(beste);
    const vanPrijs = Prijs.vanPrijs(b);
    // Prijzen excl. btw/installatie krijgen een nadrukkelijker waarschuwing,
    // zodat de kale winkelprijs geen verkeerd prijsbeeld geeft
    const exclPrijs = /excl/i.test(b.prijs_omvat || "");
    const typeLabel = { "plug-in": "Plug-in (stopcontact)", "ac-gekoppeld": "AC-gekoppeld", "hybride": "Hybride omvormer" }[b.type] || b.type;
    const geselecteerd = !!o.geselecteerd;

    const capaciteit = keuze
      ? `${maatKeuzeHtml(b, keuze)}${Prijs.capaciteitLabelHtml(b)}`
      : b.capaciteit_kwh
      ? `${String(b.capaciteit_kwh).replace(".", ",")} kWh${Prijs.capaciteitLabelHtml(b)}${matenHtml(b)}${maatInFilterHtml(b, o.capaciteitFilter)}`
      : "Onbekend";

    return `
    <article class="batterij-kaart" data-id="${escapeHtml(b.id)}">
      <div class="vergelijk-checkbox-wrap">
        <label class="badge" title="Selecteer om te vergelijken (max. 4)">
          <input type="checkbox" class="vergelijk-check" data-id="${escapeHtml(b.id)}" ${geselecteerd ? "checked" : ""}> vergelijk
        </label>
      </div>
      <div class="kaart-kop">
        <div>
          <div class="merk">${merkHtml(b, o.merkLogos)}</div>
          <h3><a class="kop-link" href="batterij/${encodeURIComponent(b.id)}.html" title="Alle details van de ${escapeHtml(naamVan(b))}">${escapeHtml(b.model)}</a></h3>
          <a class="term-link" href="woordenlijst.html#${escapeHtml(b.type)}" title="Wat betekent dit? Lees de uitleg in de woordenlijst"><span class="type-badge type-${escapeHtml(b.type)}">${escapeHtml(typeLabel)}</span></a>
        </div>
        ${korting ? '<span class="aanbieding-vlag">Aanbieding</span>' : ""}
      </div>
      ${fotoHtml(b)}
      <div class="kaart-specs">
        <div class="spec"><span class="spec-label"><a class="term-link" href="woordenlijst.html#capaciteit" title="Wat is capaciteit (kWh)? Lees de uitleg">Capaciteit</a></span><span class="spec-waarde">${capaciteit}${dagmaatHtml(k.kwh !== b.capaciteit_kwh ? { ...b, capaciteit_kwh: k.kwh } : b, o.verbruik)}</span></div>
        <div class="spec"><span class="spec-label"><a class="term-link" href="woordenlijst.html#kw" title="Wat is vermogen (kW)? Lees de uitleg">Vermogen</a></span><span class="spec-waarde">${b.vermogen_kw ? String(b.vermogen_kw).replace(".", ",") + " kW" + Prijs.vermogenLabelHtml(b) : "Onbekend"}</span></div>
        <div class="spec"><span class="spec-label">Installatie</span><span class="spec-waarde">${b.installatie === "zelf" ? "Zelf (stopcontact)" : "Installateur"}</span></div>
        <div class="spec"><span class="spec-label">Garantie</span><span class="spec-waarde">${b.garantie_jaar ? b.garantie_jaar + " jaar" : "Onbekend"}</span></div>
      </div>
      <div class="koppelgemak" title="Aansluitgemak: hoe makkelijk sluit je deze batterij aan op je bestaande zonnepanelensysteem? 5 sterren = plug &amp; play.">
        <span class="spec-label">Aansluitgemak op je zonnepanelen</span><br>
        ${waardering(b.koppeling_gemak, 5)}
        <div class="uitleg">${escapeHtml(b.zonnepanelen_koppeling || "")}</div>
      </div>
      <div class="kaart-badges">
        ${koppelScoreBadge(b)}
        ${badgeHtml("Homey", b.homey)}
        ${badgeHtml("Home Assistant", b.home_assistant)}
        ${badgeHtml("Dynamisch contract", b.dynamisch_contract)}
        ${noodstroomBadge(b)}
      </div>
      <button class="details-toggle" data-id="${escapeHtml(b.id)}" aria-label="Meer details over de ${escapeHtml(naamVan(b))}">Meer details</button>
      <div class="kaart-details" data-details="${escapeHtml(b.id)}" hidden>
        <dt>Homey</dt><dd>${escapeHtml(driewaardig(b.homey).tekst)}</dd>
        <dt>Home Assistant</dt><dd>${escapeHtml(driewaardig(b.home_assistant).tekst)}</dd>
        <dt>Dynamisch contract</dt><dd>${escapeHtml(driewaardig(b.dynamisch_contract).tekst)}</dd>
        <dt>Noodstroom bij stroomuitval</dt><dd>${escapeHtml(b.noodstroom_uitleg || vierwaardig(b.noodstroom).tekst)}</dd>
        ${b.opmerkingen ? `<dt>Goed om te weten</dt><dd>${escapeHtml(b.opmerkingen)}</dd>` : ""}
        ${(b.aanbiedingen || []).filter((a) => !actieCode(a)).map((a) => actieHtml(a)).filter(Boolean).map((t) => `<dd>${t}</dd>`).join("")}
        ${b.cycli ? `<dt>Laadcycli (garantie)</dt><dd>${escapeHtml(cycliTekst(b))}</dd>` : ""}
        ${rendementHtml(b) ? `<dt>Rendement heen en terug</dt><dd>${rendementHtml(b)}</dd>` : ""}
        ${b.fase ? `<dt>Aansluiting</dt><dd>${escapeHtml(faseTekst(b))}</dd>` : ""}
        ${b.app ? `<dt>App</dt><dd>${escapeHtml(b.app)}</dd>` : ""}
        ${(b.aanbiedingen || []).length ? `<dt>Verkrijgbaar bij</dt><dd><ul class="winkel-lijst">${opPrijs(b.aanbiedingen).map((a) => `<li><span>${escapeHtml(winkelNaam(a))}</span><span>${typeof a.prijs_eur === "number" ? `<b>${eurFmt.format(a.prijs_eur)}</b>` : "prijs bij de winkel"}${Prijs.isOmgerekend(a) ? " <small>excl. btw</small>" : ""}${codeTekst(a) ? ` <small class="actie-code">${codeTekst(a)}</small>` : ""}${a.omvat ? ` <small>${escapeHtml(a.omvat)}</small>` : ""} &nbsp;<a href="${escapeHtml(koopUrl(a))}" target="_blank" rel="${koopRel(a)}">bekijk</a></span></li>`).join("")}</ul></dd>` : ""}
        ${b.product_url ? `<dt>Productinformatie</dt><dd><a href="${escapeHtml(b.product_url)}" target="_blank" rel="noopener">${escapeHtml(productpaginaTekst(b))}</a></dd>` : ""}
        ${b.prijs_datum ? `<dd class="datum-stempel prijs-gecontroleerd">Prijs gecontroleerd: ${escapeHtml(datumNL(b.prijs_datum))}</dd>` : ""}
      </div>
      <div class="kaart-prijs">
        <div class="prijs-blok">
          ${vanPrijs && !andereMaat ? `<div class="van-prijs">${eurFmt.format(vanPrijs)}</div>` : ""}
          <div class="prijs${vergelijk !== null ? "" : " prijs-onbekend"}">${vergelijk !== null ? eurFmt.format(vergelijk) : "Prijs op aanvraag"}</div>
          ${perKwh ? `<div class="prijs-per-kwh"${Prijs.capaciteitToelichting(b) ? ` title="Per kWh: ${Prijs.capaciteitToelichting(b)}"` : ""}>${eurFmt.format(perKwh)} per kWh opslag</div>` : ""}
          ${!andereMaat && perOpgeslagenKwhTekst(b) ? `<div class="prijs-per-kwh" title="Wat de batterij zelf kost voor elke kWh die je erin opslaat: de prijs gedeeld door het aantal laadcycli maal de capaciteit">${perOpgeslagenKwhTekst(b)}</div>` : ""}
          ${ouderdomHtml(b)}
          ${andereMaat ? (k.winkelHtml ? `<div class="prijs-winkel">${k.winkelHtml}</div>` : "") : beste && beste.is_richtprijs ? `<div class="prijs-winkel">richtprijs; op dit moment geen winkel met deze batterij</div>` : beste && beste.winkel ? `<div class="prijs-winkel">bij ${escapeHtml(winkelNaam(beste))}</div>` : ""}
          ${omgerekend ? `<div class="prijs-let-op">De winkel toont ${eurFmt.format(beste.prijs_eur)} <b>excl. btw</b>. Hierboven staat het bedrag incl. btw, zodat het te vergelijken is met de andere batterijen.</div>` : ""}
          ${!andereMaat && beste && beste.omvat && b.richtprijs_eur ? `<div class="prijs-let-op">Deze winkelprijs is <b>${escapeHtml(beste.omvat)}</b>; de richtprijs van ${eurFmt.format(b.richtprijs_eur)} dekt meer. Het verschil is dus geen korting.</div>` : ""}
          ${b.prijs_omvat ? `<div class="prijs-winkel prijs-dekt">${escapeHtml(b.prijs_omvat)}</div>` : ""}
          ${andereMaat ? "" : `<div class="prijs-winkel prijs-totaal${exclPrijs ? " nadruk" : ""}" title="${escapeHtml(b.totaalprijs_toelichting || "")}">
            ${beste && b.totaalprijs_van_eur === beste.prijs_eur && !b.totaalprijs_tot_eur
              ? `${Iconen.svg("ja")} Dit is de complete prijs, gebruiksklaar`
              : `Compleet gebruiksklaar (indicatie): <b>${totaalprijsTekst(b) || "op aanvraag"}</b>`}
          </div>`}
        </div>
      </div>
      <div class="kaart-acties">
        ${beste && beste.url ? `<a class="knop" href="${escapeHtml(koopUrl(beste))}" target="_blank" rel="${koopRel(beste)}" aria-label="Bekijk de aanbieding van de ${escapeHtml(naamVan(b))} bij ${escapeHtml(winkelNaam(beste) || "de winkel")}">Bekijk aanbieding ${Iconen.svg("pijl-rechts")}</a>` : (b.product_url ? `<a class="knop" href="${escapeHtml(b.product_url)}" target="_blank" rel="noopener" aria-label="Naar de aanbieder van de ${escapeHtml(naamVan(b))}">Naar aanbieder ${Iconen.svg("pijl-rechts")}</a>` : "")}
        <a class="knop knop-secundair" href="rekenmodule.html?batterij=${encodeURIComponent(b.id)}" title="Bereken de terugverdientijd van deze batterij voor jouw situatie" aria-label="Bereken de terugverdientijd van de ${escapeHtml(naamVan(b))}">Terugverdientijd</a>
      </div>
      ${(b.aanbiedingen || []).some((a) => a && a.affiliate_url) ? `<div class="datum-stempel commissie-melding">${escapeHtml(DISCLOSURE)} <a href="over-ons.html#commissie">Uitleg</a></div>` : ""}
    </article>`;
  }

  return {
    matenTekst,
    matenHtml,
    maatInFilterHtml,
    eurFmt,
    escapeHtml,
    naamVan,
    datumNL,
    driewaardig,
    vierwaardig,
    koopUrl,
    koopRel,
    zetWinkels,
    affiliateUrl,
    vandaagNL,
    actieGeldig,
    actieHtml,
    actieCode,
    opPrijs,
    DISCLOSURE,
    totaalprijsTekst,
    merkHtml,
    koppelScore,
    koppelScoreBadge,
    koppelDelen,
    koppelSamenvatting,
    koppelUitsplitsingHtml,
    dagmaatHtml,
    dagmaatUitlegHtml,
    rendement,
    rendementHtml,
    productpaginaTekst,
    badgeHtml,
    noodstroomBadge,
    sterren,
    waardering,
    standaardVolgorde,
    winkelNaam,
    faseTekst,
    cycliTekst,
    perOpgeslagenKwhTekst,
    fotoHtml,
    kaartHtml,
    regelHtml,
    lijstHtml,
    omvormerApart,
  };
});
