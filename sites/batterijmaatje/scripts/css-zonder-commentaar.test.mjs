import { test } from "node:test";
import assert from "node:assert/strict";
import { zonderCommentaar } from "./css-zonder-commentaar.mjs";

test("haalt commentaar en lege regels weg", () => {
  assert.equal(zonderCommentaar("/* uitleg */\na { color: red; } /* nog */\n\n\nb{}\n"), "a { color: red; }\nb{}\n");
});
test("laat strings met commentaartekens staan", () => {
  const css = 'a::before { content: "/* geen commentaar */"; }\nb { background: url("x/*y*/.png"); }\n';
  assert.equal(zonderCommentaar(css), css);
});
test("commentaar over meerdere regels", () => {
  assert.equal(zonderCommentaar("a{}\n/*\n regel 1\n regel 2\n*/\nb{}\n"), "a{}\nb{}\n");
});
