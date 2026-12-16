import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

test("daily reminders apply replies once across scheduled runs", async t => {
  const dir = mkdtempSync(join(tmpdir(), "reminders-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = join(dir, "reminders.mjs");
  copyFileSync("examples/reminders.mjs", script);
  const { run } = await import(pathToFileURL(script));
  const sent = [];
  const replies = [];
  const read = ({ since }) => ({ replies: replies.slice(Number(since)), nextSince: String(replies.length) });
  const daily = day => run(day, "0", read, message => sent.push(message));
  await daily("Mon");
  await daily("Mon");
  assert.equal(sent.length, 2);
  replies.push({ text: "DONE" }, { text: "done A1" }, { text: "SNOOZE B2" });
  await daily("Tue");
  assert.equal(sent.length, 2);
  await daily("Wed");
  assert.equal(sent.length, 3);
  assert.match(sent.at(-1), /DONE B2/);
});
