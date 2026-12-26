import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "./client.js";

function answer(status, body) {
  const requests = [];

  const fetch = async (url, init) => {
    requests.push({ url, init });

    return Response.json(body, { status });
  };

  return Object.assign(fetch, { requests });
}

const withFetch = (fetch) => createClient({ apiKey: "sp_test", fetch });

test("sends one text with the key and the plugin's own name", async () => {
  const fetch = answer(200, { ok: true, remaining: 9 });

  assert.deepEqual(await withFetch(fetch).send("hi"), { remaining: 9 });

  const [{ url, init }] = fetch.requests;

  assert.equal(url, "https://www.selfping.com/api/sms");
  assert.deepEqual(JSON.parse(init.body), { message: "hi" });
  assert.equal(init.headers.Authorization, "Bearer sp_test");
  assert.equal(init.headers["User-Agent"], "selfping-openclaw/1.0.0");
  assert.equal(init.headers["X-SelfPing-Operation"], "send");
});

test("keeps the exact cursor when reading replies", async () => {
  const since = "2026-12-26T14:00:00.123456+00:00";
  const fetch = answer(200, { replies: [{ id: "rep_1", text: "yes", received_at: since }], next_since: since });

  assert.deepEqual(await withFetch(fetch).replies({ since }), {
    replies: [{ id: "rep_1", text: "yes", receivedAt: since }],
    nextSince: since,
  });
  assert.equal(new URL(fetch.requests[0].url).searchParams.get("since"), since);
});

for (const [status, code, keyRejected, definitelyNotSent, worthRetrying] of [
  [401, "invalid_key", true, true, false],
  [429, "out_of_credits", false, true, false],
  [429, "rate_limited", false, true, true],
  [502, "delivery_failed", false, true, false],
  [500, "internal_error", false, false, false],
]) {
  test(`sorts a ${status} ${code} answer`, async () => {
    const error = await withFetch(answer(status, { error: { code, message: "Why" } })).send("hi").catch((e) => e);

    assert.equal(error.message, "Why");
    assert.deepEqual(
      [error.status, error.code, error.keyRejected, error.definitelyNotSent, error.worthRetrying],
      [status, code, keyRejected, definitelyNotSent, worthRetrying],
    );
  });
}

test("refuses a badly pasted key without contacting SelfPing", async () => {
  const fetch = answer(200, {});
  const error = await createClient({ apiKey: "sp_te\nst", fetch }).send("hi").catch((e) => e);

  assert.deepEqual([error.keyRejected, error.definitelyNotSent, error.worthRetrying], [true, true, false]);
  assert.equal(fetch.requests.length, 0);
});

test("only calls a dropped connection unsent when SelfPing was never reached", async () => {
  const failing = (code) => withFetch(async () => { throw new TypeError("fetch failed", { cause: { code } }); });

  await assert.rejects(failing("ECONNREFUSED").send("hi"), (error) => error.definitelyNotSent && error.worthRetrying);
  await assert.rejects(failing("ECONNRESET").send("hi"), (error) => !error.definitelyNotSent && !error.worthRetrying);
});
