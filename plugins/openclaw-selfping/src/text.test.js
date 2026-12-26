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

const padded = (text) => fitOneText(`${text}\n${"plain words ".repeat(20)}`).split("\nplain")[0];

test("keeps emoji in a short answer", () => {
  assert.equal(fitOneText("Tests \u2705\nDeploy \u274C"), "Tests \u2705\nDeploy \u274C");
});

for (const [from, to] of [
  ["Tests \u2705\nDeploy \u274C", "Tests OK\nDeploy X"],
  ["Tests\u2705\u2705 Deploy\u274C.", "Tests OK Deploy X."],
  ["\u26A0\uFE0F Disk low", "! Disk low"],
  ["API \u{1F7E2}", "API green"],
  ["CI: \u2714\uFE0F\u2714\uFE0F\u274C", "CI: OK X"],
  ["CI: \u274C\uFE0F\u2705", "CI: X OK"],
  ["\u{1F7E2}\u{1F534} Servers", "green red Servers"],
  ["Nice work\u{1F389} See you at 5", "Nice work See you at 5"],
  ["Nice\u{1F389}!", "Nice!"],
  ["a \u{1F389} b \u{1F1FA}\u{1F1F8}\u{1F44D}\u{1F3FD} 3 of 3 #1", "a b 3 of 3 #1"],
  ["1\uFE0F\u20E3 First", "1 First"],
  ["\u{1F468}\u200D\u{1F4BB} Dev", "Dev"],
]) {
  test(`spells out emoji in a long answer: ${JSON.stringify(from)}`, () => assert.equal(padded(from), to));
}

test("keeps joiners that belong to a word", () => {
  const word = "\u0DC1\u0DCA\u200D\u0DBB\u0DD3";

  assert.ok(fitOneText(`${word} \u{1F389} `.repeat(60)).startsWith(`${word} ${word}`));
});

test("writes out symbols that are not emoji", () => {
  assert.equal(plainCharacters("Acme\u2122 5 \u2194 6 \u2265 4"), "Acme(TM) 5 <-> 6 >= 4");
});

test("cuts text that takes more room sooner", () => {
  assert.equal(fitOneText("\u597D".repeat(300)).length, 198);
  assert.equal(fitOneText("\u597D".repeat(198)), "\u597D".repeat(198));

  const brackets = fitOneText("[a] ".repeat(150));

  assert.ok(brackets.length + brackets.match(/[[\]]/g).length <= DEFAULT_MAX_CHARS);
});

test("keeps the cut stable when it is applied twice", () => {
  for (const text of ["caf\u00EA ".repeat(80), "plain ".repeat(74) + "\u597D".repeat(40), "{x} ".repeat(200), "ok \u2705 \u{1F389}".repeat(60), "\u{1F389}".repeat(300)]) {
    assert.equal(fitOneText(fitOneText(text)), fitOneText(text));
  }
});
