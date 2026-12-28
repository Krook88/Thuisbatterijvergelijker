import { test } from "node:test";
import assert from "node:assert/strict";
import { externeLinks, zonderCommissielinks } from "./controleer-links.mjs";

test("de linkcontrole opent geen commissielinks", () => {
  const adressen = [...externeLinks().keys()];
  assert.ok(adressen.length > 50, "er blijven gewone links over om na te kijken");
  const fout = adressen.filter((u) => /partner\.bol\.com\/click|[?&;](ref|sca_ref)=/.test(u));
  assert.deepEqual(fout, []);
});
test("alleen links met rel=sponsored vallen weg", () => {
  const html = '<a href="https://a.nl/x" rel="sponsored nofollow noopener">A</a><a href="https://b.nl/" rel="nofollow noopener">B</a>';
  const over = zonderCommissielinks(html);
  assert.ok(!over.includes("a.nl") && over.includes("https://b.nl/"));
});
