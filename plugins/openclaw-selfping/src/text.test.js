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
  assert.ok(fitOneText("\u{1F600}".repeat(200), 100).isWellFormed());
});

test("swaps characters that make a text cost more to carry", () => {
  assert.equal(plainCharacters("\u201CIt\u2019s done\u201D \u2014 9\u201310\u2026"), '"It\'s done", 9-10...');
});

test("removes emoji so a long answer stays at the plain text price", () => {
  assert.equal(plainCharacters("\u2705 Build passed \u{1F1FA}\u{1F1F8}\u{1F44D}\u{1F3FD} 3 of 3 #1"), "Build passed 3 of 3 #1");
  assert.equal(plainCharacters("\u{1F44D}"), "\u{1F44D}");
});

test("cuts text that takes more room sooner", () => {
  assert.equal(fitOneText("\u597D".repeat(300)).length, 198);
  assert.equal(fitOneText("\u597D".repeat(198)), "\u597D".repeat(198));

  const brackets = fitOneText("[a] ".repeat(150));

  assert.ok(brackets.length + brackets.match(/[[\]]/g).length <= DEFAULT_MAX_CHARS);
});

test("keeps the cut stable when it is applied twice", () => {
  for (const text of ["caf\u00EA ".repeat(80), "plain ".repeat(74) + "\u597D".repeat(40), "{x} ".repeat(200)]) {
    assert.equal(fitOneText(fitOneText(text)), fitOneText(text));
  }
});
