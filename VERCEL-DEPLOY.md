# Deployen naar Vercel + domein koppelen

Deze site is statisch (geen build-stap). Vercel serveert de bestanden precies zoals ze in
de repository staan; `vercel.json` regelt alleen cache- en beveiligingsheaders.

Dezelfde aanpak geldt voor de zustersites (zonnestroommaatje.nl en warmtepompmaatje.nl):
alle drie staan in deze ene repository, met één Vercel-project per site en één domein
per project. Het verschil zit in de Root Directory (zie §7).

---

## 1. Project aanmaken in Vercel

1. Ga naar <https://vercel.com/new> en kies het team **TheRook**.
2. Kies **Import Git Repository** → `Krook88/Thuisbatterijvergelijker`.
   (De eerste keer moet je de Vercel GitHub-app toegang geven tot de repository.)
3. Instellingen bij het importeren:
   - **Framework Preset**: `Other`
   - **Root Directory**: `sites/batterijmaatje` (of `sites/zonnestroommaatje`,
     `sites/warmtepompmaatje` voor de zustersites)
   - **Build Command**: leeg laten. Batterijmaatje zet hem zelf in `vercel.json`:
     daar haalt `scripts/css-zonder-commentaar.mjs` het commentaar uit de css
     van de deployment (de bestanden in git houden het). De zustersites hebben
     geen build-stap.
   - **Output Directory**: leeg laten
   - **Install Command**: leeg laten
4. **Deploy**. Na ±30 seconden staat de site op `https://<projectnaam>.vercel.app`.

### Let op: productiebranch

De standaardbranch van deze repository is nu `claude/home-battery-comparison-nl-qxolhe`.
Vercel gebruikt de standaardbranch als **productiebranch**. Controleer dit onder
**Settings → Environments → Production → Branch Tracking** (in oudere dashboards stond dit
onder Settings → Git) en zet hem op de branch die je live wilt hebben.

Staat de branch goed maar blijft productie op een oude versie hangen, dan is er simpelweg
nog geen productie-deployment gemaakt: ga naar **Deployments**, kies de bovenste van de
productiebranch en gebruik **Promote to Production**. Elke volgende push gaat daarna
vanzelf.

Aanbevolen opruimactie: hernoem de standaardbranch op GitHub naar `main`, zet Branch
Tracking in Vercel op `main` en pas de branchnaam in
`.github/workflows/kern-gelijk.yml` (`on.push.branches`) aan. `update-prijzen.yml`
noemt geen tak: die draait op de standaardtak.

### Automatisch opnieuw publiceren

Met de Git-integratie deployt Vercel bij elke push naar de productiebranch. De dagelijkse
prijsupdate (`update-prijzen.yml`) commit naar de repository en zet daarmee automatisch een
nieuwe versie live. Er is geen extra workflow of API-token nodig.

---

## 2. Domein koppelen

**Belangrijk: doe stap 2a vóór je de DNS omzet.** Zolang het domein nog als custom domain
aan GitHub Pages hangt, kan Vercel geen SSL-certificaat aanvragen.

### 2a. Domein losmaken van GitHub Pages

1. GitHub → repository → **Settings → Pages**.
2. Maak het veld **Custom domain** leeg en sla op.
3. Verwijder daarna het bestand `CNAME` uit de repository (die is alleen voor Pages).

### 2b. Domein toevoegen in Vercel

1. Vercel → project → **Settings → Domains**.
2. Voeg `batterijmaatje.nl` toe.
3. Voeg ook `www.batterijmaatje.nl` toe en kies **Redirect to batterijmaatje.nl** (308).

**Controleer de richting van de redirect.** Vercel stelt standaard het omgekeerde voor: het
kale domein dat naar `www` doorstuurt, met `www` als productiedomein. Dat botst met de site:
alle pagina's hebben een `<link rel="canonical">` naar de kale domeinnaam en `sitemap.xml`
bevat alleen kale URL's. Staat er bij het kale domein een pijl `↳ 308 www.…`, dan klopt het
niet. Corrigeren:

- bij `www.batterijmaatje.nl` → **Edit** → **Redirect to** `batterijmaatje.nl`, status 308;
- bij `batterijmaatje.nl` → **Edit** → redirect eraf en koppelen aan **Production**.

De vereiste DNS-records veranderen hier niet van.

### 2c. DNS-records bij de registrar zetten

Vercel toont per domein de exacte records die je moet zetten — **neem die waarden letterlijk
over**, ze verschillen per account en per domein. Het patroon is:

| Type  | Naam  | Waarde                                    |
| ----- | ----- | ----------------------------------------- |
| A     | `@`   | het IP-adres dat Vercel toont (bij batterijmaatje.nl: `216.198.79.1`) |
| CNAME | `www` | de hostnaam die Vercel toont, per domein uniek (bijv. `2a491db5428b0710.vercel-dns-017.com.`) |

Verwijder de oude GitHub Pages-records (de vier A-records `185.199.108–111.153` en het
`www`-CNAME naar `krook88.github.io`).

DNS-wijzigingen zijn meestal binnen enkele minuten actief; reken op maximaal 24 uur.
Vercel vraagt automatisch een Let's Encrypt-certificaat aan zodra de records kloppen.
Controleren kan in **Settings → Domains** (moet "Valid Configuration" tonen).

#### Bij TransIP

1. Bedieningspaneel → **Domein & hosting** → klik op de domeinnaam → tabblad **DNS**.
2. **Laat de MX-records en de bijbehorende TXT-records (SPF, DKIM, DMARC) staan.** Die
   regelen de e-mail op het domein (bijvoorbeeld `info@batterijmaatje.nl`). Raak alleen de
   records aan die naar de website wijzen.
3. Verwijder de oude GitHub Pages-records:
   - de vier A-records op `@` met `185.199.108.153`, `185.199.109.153`, `185.199.110.153`
     en `185.199.111.153`;
   - het CNAME-record `www` naar `krook88.github.io`.
4. Voeg toe wat Vercel toont:
   - **A** · naam `@` · TTL `300` · waarde: het IP-adres uit het Vercel-dashboard;
   - **CNAME** · naam `www` · TTL `300` · waarde: de hostnaam uit het Vercel-dashboard.
5. **Let op de punt.** TransIP plakt er anders je eigen domein achter. Vul de CNAME-waarde
   in als `cname.vercel-dns-0.com.` — mét de punt op het eind. Zonder punt wordt het
   `cname.vercel-dns-0.com.batterijmaatje.nl` en werkt het niet.
6. Opslaan. TTL op 300 houdt de omzetting snel; die kun je later terugzetten naar de
   standaardwaarde.

Draait het domein op een TransIP-webhostingpakket, dan staan de DNS-velden mogelijk op
slot. Ontkoppel dan eerst het hostingpakket van het domein (of zet de DNS op
"eigen instellingen") voordat je de records aanpast.

#### E-mail op het domein blijft werken

TransIP zet standaard `@ MX 10 @` neer: mail wordt dan bezorgd op het IP van het
A-record van het domein. Zodra dat A-record naar Vercel wijst, komt inkomende mail bij
Vercel terecht en bounct alles, want Vercel doet geen SMTP. Zet het MX-record dus los van
het A-record:

| Naam | TTL   | Type | Waarde                                  |
| ---- | ----- | ---- | --------------------------------------- |
| `@`  | 1 Uur | MX   | `10 mx.transip.email.`                  |
| `@`  | 1 Uur | TXT  | `v=spf1 include:_spf.transip.email ~all` |

Een SPF-record als `v=spf1 ~all` machtigt niemand om namens het domein te verzenden en
schaadt de bezorging; vervang die door de include hierboven. De DKIM-records
(`transip-a/b/c._domainkey` → `_dkim-A/B/C.transip.email.`) en het DMARC-record kunnen
blijven staan.

Controleer de inkomende mailserver voor je eigen pakket in het TransIP-paneel onder
**Mail**; gebruikt jouw pakket een andere hostnaam, houd die dan aan. Zorg er ook voor dat
er daadwerkelijk een mailbox of doorstuuradres bestaat voor het adres dat op de site staat
(`info@…`), anders bounct mail ondanks kloppende records.

**Gebruik nooit de knop "standaard DNS-instellingen herstellen".** Die zet het A-record
terug naar TransIP en haalt de site op Vercel offline.

---

## 3. Dev-omgeving

Gebruik hiervoor de **preview-deployments van Vercel**, niet GitHub Pages.

Reden: de site linkt overal naar rootpaden (`/assets/style.css`, `/index.html`,
`/uitleg.html` — 60 van de 63 HTML-bestanden). Zonder eigen domein staat Pages op
`krook88.github.io/Thuisbatterijvergelijker/`, dus onder een submap. Daar breken de
stylesheet, `nav.js` en vrijwel alle interne links. Pages is alleen bruikbaar op een
domein dat in de root staat.

Met Vercel krijg je dat gratis:

- Previews staan standaard uit, om binnen de daglimiet van Vercel te blijven. Zet je branch
  tijdelijk op `true` bij `git.deploymentEnabled` in `vercel.json` van de site.
- Elke push naar zo'n branch krijgt een eigen preview-URL op de root van een
  `*.vercel.app`-hostnaam. Alles werkt daar identiek aan productie.
- Wil je een vaste dev-URL: voeg in **Settings → Domains** bijvoorbeeld
  `dev.batterijmaatje.nl` toe en koppel die aan een branch (`dev`). DNS: `CNAME dev` naar
  de waarde die Vercel toont.
- `vercel.json` zet op zowel `*.vercel.app` als `dev.*` de header `X-Robots-Tag: noindex`,
  zodat Google alleen het echte domein indexeert.

## 4. Na de overstap

- Controleer: `https://batterijmaatje.nl/`, een batterijpagina, de rekenmodule, de
  keuzehulp en een niet-bestaande URL (moet `404.html` tonen).
- Zet GitHub Pages uit: **Settings → Pages** → bron op *None*. Blijft Pages aan staan, dan
  is er een tweede, half werkende kopie op `krook88.github.io` die Google kan indexeren.
  Het bestand `CNAME` en de workflow `deploy-pages.yml` zijn in deze repository al
  verwijderd; publiceren gebeurt volledig via Vercel.
- Verwijder bij de registrar het TXT-record `_github-pages-challenge`; dat heeft geen
  functie meer.

---

## 5. Contactformulier instellen

Het formulier op `contact.html` post naar `api/contact.js`, een serverloze functie die
Vercel automatisch oppakt omdat het bestand in de map `api/` staat.

Verzenden gaat via de mailserver van TransIP, dezelfde die de mailbox van het domein
bedient. Daardoor is er geen externe maildienst nodig en **hoeft er niets aan de DNS te
veranderen**: het SPF-record dat de mail van het domein regelt dekt deze verzending al.

Zonder inloggegevens accepteert het formulier niets en krijgt de bezoeker het mailadres
te zien. Het is dus nooit stuk, alleen niet actief. Aanzetten gaat zo:

1. Zet in Vercel onder **Settings → Environment Variables** deze waarden, voor de omgeving
   *Production* (en desgewenst *Preview*):

   | Naam | Waarde | Toelichting |
   | --- | --- | --- |
   | `SMTP_GEBRUIKER` | `info@batterijmaatje.nl` | de mailbox die verstuurt |
   | `SMTP_WACHTWOORD` | het wachtwoord van die mailbox | zie de waarschuwing hieronder |
   | `CONTACT_AAN` | `info@batterijmaatje.nl` | optioneel; standaard gelijk aan SMTP_GEBRUIKER |
   | `CONTACT_VAN` | `info@batterijmaatje.nl` | optioneel; TransIP staat alleen verzenden toe namens de eigen mailbox |
   | `SMTP_HOST` | `smtp.transip.email` | optioneel; dit is de standaard |
   | `SMTP_POORT` | `465` | optioneel; dit is de standaard |

2. Deploy opnieuw. Omgevingsvariabelen gelden pas vanaf de volgende deployment.

De bezoeker komt in `Reply-To` te staan, dus "beantwoorden" gaat rechtstreeks naar degene
die het formulier invulde. In je postvak staat als afzender "Naam via het contactformulier",
zodat je meteen ziet waar het bericht vandaan komt.

**Over dat wachtwoord.** Deze waarde geeft toegang tot de mailbox, niet alleen tot
versturen. Maak er daarom bij voorkeur een aparte mailbox voor aan (bijvoorbeeld
`formulier@batterijmaatje.nl`) die alleen dit doet, en laat die doorsturen naar je gewone
postbus. Lekt de waarde ooit, dan is de schade beperkt tot die ene postbus.

**Tegen misbruik** zitten er drie eenvoudige remmen in: een veld dat onzichtbaar is voor
bezoekers maar dat bots vaak invullen, een controle of het formulier niet binnen enkele
milliseconden werd verstuurd, en een grens van vijf berichten per tien minuten per
IP-adres. Regeleindes in de naam en het onderwerp worden verwijderd, zodat niemand extra
kopregels in de mail kan smokkelen. Loopt er ooit toch een spamgolf binnen, dan is de
firewall van Vercel de volgende stap; die staat los van deze code.

**Let op bij de zustersites:** wil je daar ooit wél een externe maildienst gebruiken, dan
mag een domein maar één SPF-record hebben. Voeg de include dan tóe aan het bestaande
record in plaats van er een tweede TXT-regel bij te zetten; twee SPF-records maken ze
allebei ongeldig.

## 6. Linkcontrole

Winkels halen productpagina's weg of hernoemen ze zonder iets te zeggen. De bezoeker
klikt dan op "Bekijk aanbieding" en landt op een foutpagina, terwijl de site nog een
prijs toont. Dat wordt op twee plekken opgevangen, en allebei draaien ze in dezelfde
dagelijkse workflow.

**De prijsupdate meldt de winkels.** `scripts/update-prices.mjs` bezoekt elke ochtend al
precies de URL's waar de "Bekijk aanbieding"-knoppen naartoe wijzen. Geeft zo'n pagina
404 of 410, dan komt dat nu in de samenvatting van de run te staan in plaats van in het
logboek te verdwijnen. Datzelfde geldt voor prijzen die al 21 dagen of langer niet
bevestigd konden worden: die kloppen misschien nog, maar niemand weet het.

**`scripts/controleer-links.mjs` doet de rest.** Interne links worden tegen de bestanden
in de repository gehouden; klopt er één niet, dan faalt de run, want dat is altijd onze
eigen fout. Externe links (fabrikantpagina's, bronnen uit `leveranciers.json`, links in
de teksten) worden opgehaald en gerapporteerd. Die maken de run niet rood: een site die
even plat ligt is geen fout van ons.

De workflow draait dit met `--zonder-winkels`, zodat de winkelpagina's niet twee keer per
dag worden opgehaald. Adressen die 401, 403 of 429 geven komen apart te staan als "niet te
controleren": dat betekent meestal dat de server bots weert, niet dat de pagina verdwenen
is.

Handmatig draaien:

```
node scripts/controleer-links.mjs                   alles, inclusief winkels
node scripts/controleer-links.mjs --intern          alleen interne links, zonder internet
node scripts/controleer-links.mjs --zonder-winkels  wat de workflow doet
```

## 7. Zustersites

De drie sites staan inmiddels in één repository, elk met een eigen
Vercel-project dat via **Root Directory** naar zijn map in `sites/` wijst. Er
zijn dus geen losse repositories `Krook88/Zonnemaatje` en
`Krook88/Warmtepompmaatje` meer; `vercel.json` staat per site in zijn eigen map
en komt mee met die Root Directory.

De projecten heten sinds 2 oktober 2026 naar hun site - `batterijmaatje`,
`zonnestroommaatje`, `warmtepompmaatje` - in plaats van naar het domein waar ze
ooit mee begonnen.
