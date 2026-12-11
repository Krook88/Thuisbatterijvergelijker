import { test } from "node:test";
import assert from "node:assert/strict";
import { metKruimelpad, kruimelNaam, isNoindex } from "./kruimelpad.mjs";

const SITE = "https://batterijmaatje.nl";
const pagina = (kop, extra = "") => `<html><head>${extra}</head><body><h1>${kop}</h1></body></html>`;

test("zet een kruimelpad met de H1 als naam", () => {
  const uit = metKruimelpad(pagina("Sessy &amp; <em>Marstek</em>"), SITE, "vergelijk/a-vs-b.html");
  const ld = JSON.parse(uit.match(/id="kruimelpad">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld["@type"], "BreadcrumbList");
  assert.equal(ld.itemListElement[1].name, "Sessy & Marstek");
  assert.equal(ld.itemListElement[1].item, `${SITE}/vergelijk/a-vs-b.html`);
});
test("een vaste naam gaat voor de H1", () => {
  assert.equal(kruimelNaam("advies.html", pagina("Welke thuisbatterij past bij jou?")), "Keuzehulp");
});
test("tweemaal draaien geeft hetzelfde", () => {
  const een = metKruimelpad(pagina("X"), SITE, "x.html");
  assert.equal(metKruimelpad(een, SITE, "x.html"), een);
});
test("laat een pagina met een eigen BreadcrumbList met rust", () => {
  const eigen = pagina("X", '<script type="application/ld+json">{"@type": "BreadcrumbList"}</script>');
  assert.equal(metKruimelpad(eigen, SITE, "x.html"), eigen);
});
test("herkent noindex", () => {
  assert.ok(isNoindex('<meta name="robots" content="noindex, follow">'));
  assert.ok(!isNoindex('<meta name="robots" content="index">'));
});
