import assert from "node:assert/strict";
import test from "node:test";
import { sendAnswer } from "./answer.js";

const failure = (retryable, retryAfter = null) => Object.assign(new Error("Not sent", { cause: { retryAfter } }), { retryable });

function run(outcomes, { stopDuringWait = false } = {}) {
  const stop = new AbortController();
  const waits = [];
  let tries = 0;

  const done = sendAnswer({
    send: async () => {
      const outcome = outcomes[Math.min(tries++, outcomes.length - 1)];

      if (outcome instanceof Error) throw outcome;

      return outcome;
    },
    giveUp: () => failure(false),
    signal: stop.signal,
    sleep: async (ms) => {
      waits.push(ms);

      if (stopDuringWait) stop.abort();
    },
  });

  return { done, waits, tries: () => tries };
}

test("sends the same answer again once SelfPing has room", async () => {
  const { done, waits, tries } = run([failure(true, 60), failure(true), "sent"]);

  assert.equal(await done, "sent");
  assert.equal(tries(), 3);
  assert.deepEqual(waits, [60000, 10000]);
});

test("never repeats a send that may have gone through", async () => {
  const lost = new Error("Connection dropped");
  const { done, tries } = run([lost, "sent"]);

  await assert.rejects(done, lost);
  assert.equal(tries(), 1);
});

test("gives up for good after a few minutes", async () => {
  const { done, waits } = run([failure(true)]);

  await assert.rejects(done, { retryable: false });
  assert.ok(waits.reduce((sum, ms) => sum + ms, 0) <= 200000);
});

test("stops waiting when OpenClaw shuts down", async () => {
  const { done, tries } = run([failure(true)], { stopDuringWait: true });

  await assert.rejects(done, { retryable: false });
  assert.equal(tries(), 1);
});
