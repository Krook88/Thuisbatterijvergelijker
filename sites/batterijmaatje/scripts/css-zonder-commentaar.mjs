#!/usr/bin/env node
/**
 * Haalt het commentaar uit de stylesheets, alleen in de deployment.
 *
 * Waarom. De css op deze site is rijk becommentarieerd, en dat is bewust: het
 * commentaar legt uit waarom een regel er staat. Maar de bezoeker downloadt
 * het mee, en css blokkeert de eerste weergave. Gemeten op 11 december 2026
 * was commentaar ongeveer 60 procent van wat style.css, vergelijker.css en
 * maatlat.css samen gecomprimeerd over de lijn sturen (38 kB, zonder
 * commentaar 16 kB). Op een trage 4G-verbinding scheelt dat bij elke eerste
 * paginaweergave.
 *
 * Hoe. Vercel draait dit als buildCommand (zie vercel.json) op zijn eigen
 * kopie van de repository, vlak voor het serveren. De bestanden in git
 * houden hun commentaar; lokaal verandert er niets. De ?v=-stempels blijven
 * kloppen, want die volgen de bron.
 *
 * Alleen commentaar en lege regels gaan eruit, geen andere tekens. Tekst
 * tussen aanhalingstekens (content: "...", url("...")) blijft onaangeroerd.
 *
 * Gebruik: node scripts/css-zonder-commentaar.mjs [map]   (standaard assets/)
 *          node scripts/css-zonder-commentaar.mjs --proef  (schrijft niets)
 */

import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/** Haalt /* ... *\/ weg, maar niet binnen een string. */
export function zonderCommentaar(css) {
  let uit = "";
  let i = 0;
  while (i < css.length) {
    const c = css[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < css.length && css[j] !== c) j += css[j] === "\\" ? 2 : 1;
      uit += css.slice(i, j + 1);
      i = j + 1;
    } else if (c === "/" && css[i + 1] === "*") {
      const eind = css.indexOf("*/", i + 2);
      i = eind === -1 ? css.length : eind + 2;
    } else {
      uit += c;
      i++;
    }
  }
  // Regels die na het weghalen alleen nog witruimte bevatten.
  return uit.split("\n").map((r) => r.replace(/\s+$/, "")).filter((r) => r !== "").join("\n") + "\n";
}

function cssBestanden(map) {
  const uit = [];
  for (const naam of readdirSync(map)) {
    const pad = join(map, naam);
    if (statSync(pad).isDirectory()) uit.push(...cssBestanden(pad));
    else if (naam.endsWith(".css")) uit.push(pad);
  }
  return uit;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const proef = process.argv.includes("--proef");
  const map = process.argv.slice(2).find((a) => !a.startsWith("--")) || resolve(dirname(fileURLToPath(import.meta.url)), "..", "assets");
  let voor = 0, na = 0;
  for (const pad of cssBestanden(map)) {
    const oud = readFileSync(pad, "utf8");
    const nieuw = zonderCommentaar(oud);
    voor += oud.length; na += nieuw.length;
    if (!proef && nieuw !== oud) writeFileSync(pad, nieuw, "utf8");
  }
  console.log(`css zonder commentaar: ${Math.round(voor / 1024)} kB -> ${Math.round(na / 1024)} kB${proef ? " (proef, niets geschreven)" : ""}`);
}
