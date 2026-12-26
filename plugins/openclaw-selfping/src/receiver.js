const PAGE_SIZE = 20;
const TICK_MS = 5000;
const IDLE_MS = 30000;
const CHATTING_MS = 5 * 60 * 1000;
const MAX_BACKOFF_MS = 5 * 60 * 1000;
const STALE_MS = 24 * 60 * 60 * 1000;

function pause(ms, signal) {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();

    const timer = setTimeout(done, ms);

    function done() {
      clearTimeout(timer);

      signal.removeEventListener("abort", done);

      resolve();
    }

    signal.addEventListener("abort", done, { once: true });
  });
}

export function createActivity(now = Date.now) {
  let last = -Infinity;

  return {
    touch: () => { last = now(); },
    pollEvery: () => (now() - last < CHATTING_MS ? TICK_MS : IDLE_MS),
  };
}

export async function receive({
  client,
  cursors,
  admit,
  activity,
  signal,
  log,
  onHealthy = () => {},
  onTrouble = () => {},
  now = Date.now,
  sleep = pause,
}) {
  let cursor = await cursors.load();

  let skippingHistory = !cursor;
  let failures = 0;

  while (!signal.aborted) {
    let page;

    try {
      page = await client.replies({ since: cursor, signal });

      if (!skippingHistory) {
        for (const reply of page.replies) {
          if (now() - Date.parse(reply.receivedAt) > STALE_MS) {
            log?.warn?.("Skipped a text that arrived more than 24 hours ago.");
          } else {
            await admit(reply);

            activity.touch();
          }
        }
      }

      if (page.nextSince !== cursor) await cursors.save(page.nextSince);
    } catch (error) {
      if (signal.aborted) return;

      if (error?.keyRejected) throw error;

      const wait = error?.retryAfter != null
        ? error.retryAfter * 1000
        : TICK_MS * 2 ** Math.min(failures, 6);

      failures += 1;

      onTrouble(error);

      await sleep(Math.min(MAX_BACKOFF_MS, wait), signal);

      continue;
    }

    cursor = page.nextSince;

    failures = 0;

    if (page.replies.length >= PAGE_SIZE) continue;

    skippingHistory = false;

    onHealthy();

    const checkedAt = now();

    do {
      await sleep(TICK_MS, signal);
    } while (!signal.aborted && now() - checkedAt < activity.pollEvery());
  }
}
