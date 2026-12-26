const ORIGIN = "https://www.selfping.com";
const TIMEOUT_MS = 15000;
const USER_AGENT = "selfping-openclaw/1.0.0";
const UNREACHABLE = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
]);
const TYPEABLE = /^[\x21-\x7e]+$/;
const DEAD_KEY = new Set(["missing_key", "invalid_key", "no_phone"]);

export class SelfPingError extends Error {
  constructor(message, { status = 0, code = null, retryAfter = null } = {}) {
    super(message);

    this.name = "SelfPingError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }

  get keyRejected() {
    return DEAD_KEY.has(this.code);
  }

  get definitelyNotSent() {
    return this.keyRejected || this.code === "unreachable" || this.code === "delivery_failed" || (this.status >= 400 && this.status < 500);
  }

  get worthRetrying() {
    return this.code === "unreachable" || this.code === "rate_limited";
  }
}

function retryAfterSeconds(value) {
  const seconds = Number(value);

  return value && Number.isFinite(seconds) ? Math.max(0, seconds) : null;
}

export function createClient({ apiKey, fetch: request = globalThis.fetch }) {
  async function call(path, { operation, signal, ...init }) {
    if (!TYPEABLE.test(apiKey)) {
      throw new SelfPingError("That API key has a space, line break or unusual character in it.", { code: "invalid_key" });
    }

    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    let response;
    let body;

    try {
      response = await request(`${ORIGIN}${path}`, {
        ...init,
        redirect: "error",
        headers: {
          ...init.headers,
          Authorization: `Bearer ${apiKey}`,
          "User-Agent": USER_AGENT,
          "X-SelfPing-Operation": operation,
        },
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });

      body = await response.json().catch(() => null);
    } catch (cause) {
      const code = UNREACHABLE.has(cause?.cause?.code) ? "unreachable" : timeout.aborted ? "timeout" : "network_error";

      throw new SelfPingError(`Could not get an answer from SelfPing (${code}).`, { code });
    }

    if (!response.ok) {
      const { message = `SelfPing answered with status ${response.status}.`, hint } = body?.error ?? {};

      throw new SelfPingError([message, hint].filter(Boolean).join(" "), {
        status: response.status,
        code: body?.error?.code ?? null,
        retryAfter: retryAfterSeconds(response.headers.get("retry-after")),
      });
    }

    if (!body) throw new SelfPingError("SelfPing sent an answer that could not be read.", { code: "invalid_response" });

    return body;
  }

  return {
    async send(message, { signal } = {}) {
      const body = await call("/api/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
        operation: "send",
        signal,
      });

      return { remaining: body.remaining ?? null };
    },

    async replies({ since, signal } = {}) {
      const query = since ? `?since=${encodeURIComponent(since)}` : "";

      const body = await call(`/api/replies${query}`, { method: "GET", operation: "listen", signal });

      if (!Array.isArray(body.replies) || typeof body.next_since !== "string") {
        throw new SelfPingError("SelfPing sent an inbox page that could not be read.", { code: "invalid_response" });
      }

      return {
        replies: body.replies.map(({ id, text, received_at }) => ({ id, text, receivedAt: received_at })),
        nextSince: body.next_since,
      };
    },

    async check({ signal } = {}) {
      const body = await call("/api/check", { method: "GET", operation: "check_setup", signal });

      return {
        remaining: body.plan_remaining === null ? null : body.plan_remaining + body.extra_remaining,
        repliesEnabled: body.replies_enabled === true,
      };
    },
  };
}
