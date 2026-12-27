import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

test("alerts require opt-in and treat timeouts as uncertain", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "selfping-alerts-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const sdk = join(root, "node_modules", "selfping");
  await mkdir(sdk, { recursive: true });
  await writeFile(join(root, "package.json"), '{"type":"module"}');
  await writeFile(join(sdk, "package.json"), '{"type":"module","exports":"./index.js"}');
  await writeFile(join(sdk, "index.js"), `
    export const calls = [];
    export const balance = { planRemaining: 0, extraRemaining: 0 };
    export async function checkSetup() { calls.push("check"); return balance; }
    export async function sendPing(message) {
      calls.push(message);
      if (message === "timeout") throw new Error("timeout");
    }
  `);
  const file = join(root, "alerts.ts");
  await copyFile(new URL("../examples/alerts.ts", import.meta.url), file);
  const { checkAlerts, notify } = await import(pathToFileURL(file));
  const { balance, calls } = await import(pathToFileURL(join(sdk, "index.js")));
  const previous = process.env;
  t.after(() => { process.env = previous; });
  process.env = { SELFPING_API_KEY: "fixture" };
  assert.equal(await notify("off"), "off");
  process.env.SELFPING_ALERTS = "1";
  process.env.SELFPING_API_KEY = " ";
  assert.equal(await notify("missing"), "missing key");
  assert.equal(await checkAlerts(), "Set your key");
  assert.deepEqual(calls, []);
  process.env.SELFPING_API_KEY = "fixture";
  assert.equal(await checkAlerts(), "Connected · No texts left");
  balance.extraRemaining = 2;
  assert.equal(await checkAlerts(), "Connected · 2 left");
  balance.planRemaining = null;
  assert.equal(await checkAlerts(), "Connected · Unlimited");
  assert.equal(await notify("test"), "accepted");
  assert.equal(await notify("timeout"), "unconfirmed");
  assert.deepEqual(calls, ["check", "check", "check", "test", "timeout"]);
});
