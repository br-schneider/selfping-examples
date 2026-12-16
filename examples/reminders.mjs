import { existsSync, realpathSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const tasks = { A1: "Return the library books", B2: "Water the plants" };
const file = fileURLToPath(new URL("./reminders.json", import.meta.url));

function save(state) {
  writeFileSync(file + ".tmp", JSON.stringify(state), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}

export async function run(today, now, read, send) {
  const state = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : { since: now, tasks: {} };
  for (;;) {
    const page = await read({ since: state.since });
    if (!page.replies.length) break;
    if (!page.nextSince || page.nextSince === state.since) {
      throw new Error("Reply cursor did not advance");
    }
    for (const reply of page.replies) {
      const parts = reply.text.trim().toUpperCase().split(/\s+/);
      const [command, key] = parts;
      if (parts.length !== 2 || !Object.hasOwn(state.tasks, key)) continue;
      if (command === "DONE") state.tasks[key].done = true;
      if (command === "SNOOZE") state.tasks[key].skip = true;
    }
    state.since = page.nextSince;
    save(state);
  }
  for (const [key, label] of Object.entries(tasks)) {
    const task = state.tasks[key] ??= {};
    if (task.done || task.day === today) continue;
    task.day = today;
    const skip = task.skip;
    delete task.skip;
    save(state);
    if (!skip) await send(`${label}. Reply DONE ${key} or SNOOZE ${key}.`);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length === 3 && process.argv[2] === "--send") {
    const { getReplies, sendPing } = await import("selfping");
    const now = new Date();
    await run(now.toDateString(), now.toISOString(), getReplies, sendPing);
  } else {
    for (const [key, label] of Object.entries(tasks)) {
      console.log(`${label}. Reply DONE ${key} or SNOOZE ${key}.`);
    }
  }
}
