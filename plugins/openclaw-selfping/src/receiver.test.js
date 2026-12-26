import assert from "node:assert/strict";
import test from "node:test";
import { SelfPingError } from "./client.js";
import { createActivity, receive } from "./receiver.js";

const START = Date.parse("2026-12-26T12:00:00Z");
const at = (seconds) => new Date(START + seconds * 1000).toISOString();
const reply = (id, seconds = 0) => ({ id, text: id, receivedAt: at(seconds) });

function run(pages, { saved, failingSaves = 0, polls = pages.length } = {}) {
  const stop = new AbortController();
  const asked = [];
  const waits = [];
  const savedCursors = [];
  const admitted = [];
  let savesToFail = failingSaves;
  let clock = START;

  const done = receive({
    client: {
      replies: async ({ since }) => {
        asked.push(since);

        const page = pages[asked.length - 1];

        if (asked.length >= polls) stop.abort();

        if (page instanceof Error) throw page;

        return page;
      },
    },
    cursors: { load: async () => saved, save: async (cursor) => { savedCursors.push(cursor); } },
    admit: async ({ id }) => {
      if (savesToFail-- > 0) throw new Error("disk full");

      admitted.push(id);
    },
    activity: createActivity(() => clock),
    signal: stop.signal,
    now: () => clock,
    clock: () => clock,
    sleep: async (ms) => { waits.push(ms);

    clock += ms; },
  });

  return { done, asked, waits, admitted, savedCursors };
}

test("ignores texts from before the plugin was set up", async () => {
  const history = Array.from({ length: 20 }, (_, i) => reply(`old${i}`));

  const { done, admitted, asked, savedCursors } = run([
    { replies: history, nextSince: at(1) },
    { replies: [reply("old20")], nextSince: at(2) },
    { replies: [reply("new")], nextSince: at(3) },
  ]);

  await done;

  assert.deepEqual(admitted, ["new"]);
  assert.deepEqual(asked, [undefined, at(1), at(2)]);
  assert.equal(savedCursors.at(-1), at(3));
});

test("picks up texts sent while OpenClaw was off, but not day-old ones", async () => {
  const { done, admitted } = run([{ replies: [reply("stale", -90000), reply("missed", -60)], nextSince: at(0) }], { saved: at(-90001) });

  await done;

  assert.deepEqual(admitted, ["missed"]);
});

test("asks again from the same place when a text could not be saved", async () => {
  const page = { replies: [reply("a")], nextSince: at(1) };
  const { done, asked, savedCursors } = run([page, page], { saved: at(-1), failingSaves: 1 });

  await done;

  assert.deepEqual(asked, [at(-1), at(-1)]);
  assert.deepEqual(savedCursors, [at(1)]);
});

test("checks every 30 seconds when quiet and every 5 seconds while texting", async () => {
  const quiet = { replies: [], nextSince: at(0) };
  const idle = run([quiet, quiet], { saved: at(0) });
  const chatting = run([{ replies: [reply("hi")], nextSince: at(1) }, { replies: [], nextSince: at(1) }], { saved: at(0) });

  await Promise.all([idle.done, chatting.done]);

  const between = ({ waits }) => waits.slice(0, -1).reduce((sum, ms) => sum + ms, 0);

  assert.equal(between(idle), 30000);
  assert.equal(between(chatting), 5000);
});

test("waits as long as SelfPing asks, and backs off on its own otherwise", async () => {
  const limited = new SelfPingError("Slow down", { status: 429, code: "rate_limited", retryAfter: 60 });
  const down = new SelfPingError("Down", { status: 500 });
  const { done, waits } = run([limited, down, down, { replies: [], nextSince: at(0) }], { saved: at(0) });

  await done;

  assert.deepEqual(waits.slice(0, 3), [60000, 10000, 20000]);
});

test("stops when the key is rejected", async () => {
  const { done } = run([new SelfPingError("Rejected", { status: 401, code: "invalid_key" })], { saved: at(0), polls: 2 });

  await assert.rejects(done, { code: "invalid_key" });
});
