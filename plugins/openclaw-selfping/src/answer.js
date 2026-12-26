import { pause } from "./pause.js";

const FIRST_WAIT_MS = 5000;
const LONGEST_WAIT_MS = 200000;

export async function sendAnswer({ send, giveUp, signal, sleep = pause }) {
  let waited = 0;
  let next = FIRST_WAIT_MS;

  while (true) {
    try {
      return await send();
    } catch (error) {
      if (error?.retryable !== true) throw error;

      const { retryAfter } = error.cause ?? {};
      const wait = Math.max(next, (retryAfter ?? 0) * 1000);

      if (signal?.aborted || waited + wait > LONGEST_WAIT_MS) throw giveUp(error);

      await sleep(wait, signal);

      if (signal?.aborted) throw giveUp(error);

      waited += wait;
      next *= 2;
    }
  }
}
