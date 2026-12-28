# Partnerprogramma's: aanmelden en inbouwen

Nagekeken op 22 december 2026. Aanmelden doet de eigenaar van de site zelf,
want daar horen een account, uitbetaalgegevens en een akkoord op voorwaarden bij.

## Volgorde

| programma | waar | wat bekend is |
| --- | --- | --- |
| Anker SOLIX | https://www.ankersolix.com/nl/become-an-affiliate-solix (vragen: affiliate@anker.com) | 5% op alle verkopen, cookie 30 dagen |
| SAMDUO | https://ui.awin.com/merchant-profile/132086 (Awin) | vanaf 5%, cookie 30 dagen; staat al op de site |
| AlphaESS VitaPower | https://ui.awin.com/merchant-profile/131024 (Awin) | cookie 30 dagen, percentage niet openbaar; zoekt vergelijkingssites |
| Zendure | https://www.daisycon.com/nl/campagnes/20779-zendure-nl (Daisycon) | goedgekeurd op 23 december 2026 en ingebouwd: `affiliate_url` met si=20779, li=1881195, wi=464249 en het pad in `dl` |
| HomeWizard | Daisycon, campagne 18407 (HomeWizard INT) | goedgekeurd op 23 december 2026 en ingebouwd: `affiliate_url` op partner.homewizard.com met si=18407, li=1795784, wi=464249 |
| easyEnergy | https://www.daisycon.com/nl/campagnes/19921-easyenergy (Daisycon) | vergoeding niet gevonden; staat in de contractvergelijker |
| NextEnergy | https://www.daisycon.com/nl/campagnes/17689-nextenergy (Daisycon) | € 20 tot € 40 per contract volgens een zoekresultaat; staat in de contractvergelijker |

De Daisycon-pagina's waren vanuit de werkomgeving niet te openen. Kijk
vergoeding en voorwaarden dus na in het account.

## Tekst voor de aanmelding (Nederlands)

> Batterijmaatje.nl is een onafhankelijke vergelijkingssite voor thuisbatterijen
> in Nederland. De site vergelijkt 57 modellen, controleert dagelijks de
> winkelprijzen en heeft een keuzehulp, een rekenmodule voor de terugverdientijd
> en een vergelijking van dynamische energiecontracten. Bezoekers oriënteren zich
> op een aankoop. Links plaats ik op de productpagina's, in de prijstabellen en
> in de contractvergelijker, met rel="sponsored" en een zichtbare vermelding.
> Ik gebruik geen betaalde zoekadvertenties, cashback of e-mailcampagnes.
> De volgorde in de vergelijking is niet te koop.

## Tekst voor de aanmelding (Engels, Anker en Awin)

> Batterijmaatje.nl is an independent Dutch comparison site for home batteries.
> It compares 57 models, checks shop prices daily and offers a buying guide, a
> payback calculator and a comparison of dynamic energy contracts. Visitors are
> researching a purchase. Affiliate links appear on product pages and in price
> tables, marked rel="sponsored" with a visible disclosure. I do not use paid
> search, cashback or email campaigns. Rankings cannot be bought.

Klopt een zin niet (meer), pas hem dan aan voordat je hem verstuurt. Vul
bezoekersaantallen in uit de eigen statistieken, niet uit een schatting.

## Vooraf nakijken in de voorwaarden

- Mag een vergelijkingssite prijzen tonen, en mag er een lagere prijs van een andere winkel naast staan?
- Mag de merknaam in paginatitels? Betaald adverteren op de merknaam mag meestal niet.
- Zijn deeplinks naar een productpagina toegestaan?
- Hoe lang duurt goedkeuring, en vanaf welk bedrag wordt uitbetaald?

## Na goedkeuring

1. Batterijwinkel: zet de link als `affiliate_url` bij de aanbieding, of `affiliate` en `affiliate_param` bij de winkel in `data/batterijen.json`.
2. Energieleverancier: zet `affiliate_url` in `dynamisch` in `data/leveranciers.json`.
3. Noem de partij op `over-ons.html` en `privacy.html`. Voor batterijwinkels faalt `contracten.test.mjs` als dat ontbreekt.
4. Bij de eerste energieleverancier: noem hem ook bij "Commerciële relaties" op `over-ons.html`; de zin bovenaan die pagina houdt daar al rekening mee.

Zet geen wachtwoorden of API-sleutels in deze repository. Een partnerlink zelf is openbaar en mag wel.
