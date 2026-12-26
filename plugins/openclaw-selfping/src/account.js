import { hasConfiguredSecretInput, resolveSecretInputString } from "openclaw/plugin-sdk/secret-input";
import { ACCOUNT, CHANNEL } from "./ids.js";
import { DEFAULT_MAX_CHARS } from "./text.js";

const section = (cfg) => cfg?.channels?.[CHANNEL] ?? {};

function readAccount(cfg, mode) {
  const config = section(cfg);

  const key = resolveSecretInputString({
    value: config.apiKey ?? process.env.SELFPING_API_KEY,
    path: `channels.${CHANNEL}.apiKey`,
    mode,
  });

  return {
    keyStatus: key.status,
    account: {
      accountId: ACCOUNT,
      enabled: config.enabled !== false,
      apiKey: (key.value ?? "").trim(),
      maxChars: replyLimit(cfg),
    },
  };
}

export const replyLimit = (cfg) => section(cfg).maxChars ?? DEFAULT_MAX_CHARS;

export const resolveAccount = (cfg) => readAccount(cfg, "strict").account;

export const isConfigured = (account) => Boolean(account.apiKey);

export function listAccountIds(cfg) {
  return hasConfiguredSecretInput(section(cfg).apiKey ?? process.env.SELFPING_API_KEY) ? [ACCOUNT] : [];
}

export function inspectAccount(cfg) {
  const { account, keyStatus } = readAccount(cfg, "inspect");

  return {
    accountId: ACCOUNT,
    name: "SelfPing",
    enabled: account.enabled,
    configured: keyStatus !== "missing",
    tokenStatus: keyStatus,
  };
}

export function forgetAccount({ cfg }) {
  const { [CHANNEL]: _removed, ...channels } = cfg.channels ?? {};

  return { ...cfg, channels };
}

export function saveApiKey({ cfg, input }) {
  if (input.apiKey === undefined) return cfg;

  return {
    ...cfg,
    channels: { ...cfg.channels, [CHANNEL]: { ...section(cfg), enabled: true, apiKey: input.apiKey } },
  };
}
