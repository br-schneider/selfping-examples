import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_MAX_CHARS, fitOneText, plainCharacters } from "./text.js";

test("leaves a short reply alone", () => {
  assert.equal(fitOneText("  All green.  "), "All green.");
});

test("cuts a long reply at a word and says how to get the rest", () => {
  const cut = fitOneText("word ".repeat(400));

  assert.ok(cut.length <= DEFAULT_MAX_CHARS);
  assert.match(cut, /word\.\.\. \(reply "more"\)$/);
  assert.equal(fitOneText(cut), cut);
});

test("does not split an emoji", () => {
  assert.ok(fitOneText("😀".repeat(200), 100).isWellFormed());
});

test("swaps characters that make a text cost more to carry", () => {
  assert.equal(plainCharacters("\u201CIt\u2019s done\u201D \u2014 9\u201310\u2026"), '"It\'s done", 9-10...');
});
