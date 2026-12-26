import { createHash, randomUUID } from "node:crypto";
import { buildChannelOutboundSessionRoute, createChatChannelPlugin } from "openclaw/plugin-sdk/channel-core";
import {
  createAccountStatusSink,
  createMessageReceiptFromOutboundResults,
  defineChannelMessageAdapter,
  waitUntilAbort,
} from "openclaw/plugin-sdk/channel-outbound";
import { defineChannelSetupContract } from "openclaw/plugin-sdk/channel-setup";
import { PlatformMessageNotDispatchedError } from "openclaw/plugin-sdk/error-runtime";
import { channelBlockedPatch, channelReadyPatch, channelStoppedPatch } from "openclaw/plugin-sdk/gateway-runtime";
import { createComputedAccountStatusAdapter, createDefaultChannelRuntimeState } from "openclaw/plugin-sdk/status-helpers";
import { sanitizeAssistantVisibleText, stripMarkdown } from "openclaw/plugin-sdk/text-chunking";
import { collectRuntimeConfigAssignments, secretTargetRegistryEntries } from "../secret-contract-api.js";
import {
  forgetAccount,
  inspectAccount,
  isConfigured,
  listAccountIds,
  replyLimit,
  resolveAccount,
  saveApiKey,
} from "./account.js";
import { sendAnswer } from "./answer.js";
import { createClient } from "./client.js";
import { configSchema } from "./config-schema.js";
import { ACCOUNT, CHANNEL, OWNER } from "./ids.js";
import { createInbox, dispatchReply } from "./inbound.js";
import { createActivity, receive } from "./receiver.js";
import { getRuntime } from "./runtime.js";
import { fitOneText, plainCharacters } from "./text.js";

const NO_KEY = "Add your SelfPing API key. Get one at selfping.com/dashboard, then run: openclaw channels add --channel selfping --api-key <key>";
const OWNER_ONLY = "SelfPing can only text the phone that owns the API key. Send to \"owner\".";
const OWNER_NAMES = new Set(["", "owner", "me", "self"]);

const activity = createActivity();

const normalizeTarget = (raw) => String(raw ?? "").trim().replace(/^selfping:/i, "").trim().toLowerCase();
const isOwner = (raw) => OWNER_NAMES.has(normalizeTarget(raw));

function toOneText(text, maxChars) {
  const plain = stripMarkdown(sanitizeAssistantVisibleText(text), { linkStyle: "label-and-url" });

  return fitOneText(plainCharacters(plain).replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n"), maxChars);
}

function notSent(message, cause, retryable = false) {
  return new PlatformMessageNotDispatchedError(message, { cause, retryable });
}

async function sendText({ cfg, to, text, signal, onPlatformSendDispatch }) {
  const account = resolveAccount(cfg);

  if (!isOwner(to)) throw notSent(OWNER_ONLY, new Error("unsupported target"));

  if (!isConfigured(account)) throw notSent(NO_KEY, new Error("missing API key"));

  const message = toOneText(text, account.maxChars);

  if (!message) throw notSent("There was no text to send.", new Error("empty text"));

  await onPlatformSendDispatch?.();

  try {
    await createClient(account).send(message, { signal });
  } catch (error) {
    getRuntime().logging.getChildLogger({ plugin: CHANNEL }).warn(`Could not send a text: ${error.message}`);

    if (error.definitelyNotSent) throw notSent(error.message, error, error.worthRetrying);

    throw error;
  }

  activity.touch();

  const messageId = randomUUID();

  return {
    channel: CHANNEL,
    messageId,
    receipt: createMessageReceiptFromOutboundResults({
      results: [{ channel: CHANNEL, messageId, conversationId: OWNER }],
      kind: "text",
    }),
  };
}

function openCursors(apiKey) {
  const store = getRuntime().state.openKeyedStoreV2({ namespace: "reply-cursor", maxEntries: 20 });
  const key = createHash("sha256").update(apiKey).digest("hex").slice(0, 32);

  return {
    load: async () => (await store.lookup(key))?.since,
    save: (since) => store.register(key, { since }),
  };
}

async function startAccount({ cfg, account, channelRuntime, abortSignal, log, setStatus }) {
  const report = createAccountStatusSink({ accountId: ACCOUNT, setStatus });

  const block = (reason) => {
    log?.error?.(reason);

    report(channelBlockedPatch(reason, { running: true, connected: false }));

    return waitUntilAbort(abortSignal);
  };

  if (!isConfigured(account)) return block(NO_KEY);

  if (!channelRuntime) return block("This OpenClaw version cannot receive texts through a plugin. Update OpenClaw and restart it.");

  report({ lifecycle: "starting" });

  const inbox = createInbox({
    queue: getRuntime().state.openChannelIngressQueue({ accountId: ACCOUNT }),
    deliver: (reply, turnAdoptionLifecycle) =>
      dispatchReply({
        cfg,
        channelRuntime,
        reply,
        receivedAt: Date.parse(reply.receivedAt),
        turnAdoptionLifecycle,
        sendText: (text) =>
          sendAnswer({
            send: () => sendText({ cfg, to: OWNER, text }),
            giveUp: (error) => notSent(error.message, error.cause),
            signal: abortSignal,
          }),
        log,
      }),
    log,
  });

  inbox.start();

  let healthy = null;

  try {
    await receive({
      client: createClient(account),
      cursors: openCursors(account.apiKey),
      admit: (reply) => inbox.admit(reply),
      activity,
      signal: abortSignal,
      log,
      onHealthy: () => {
        if (healthy) return;

        log?.info?.("Checking for your texts.");

        healthy = true;

        report(channelReadyPatch());
      },
      onTrouble: (error) => {
        if (healthy === false) return;

        log?.warn?.(`Could not check for texts, still trying: ${error.message}`);

        healthy = false;

        report({ connected: false, lastError: error.message });
      },
    });
  } catch (error) {
    if (!error?.keyRejected) throw error;

    await block(`${error.message} Copy your current key from selfping.com/dashboard.`);
  } finally {
    await inbox.stop();

    report(channelStoppedPatch());
  }
}

async function probeAccount({ account, timeoutMs }) {
  if (!isConfigured(account)) return { ok: false, error: NO_KEY };

  try {
    const { remaining, repliesEnabled } = await createClient(account).check({ signal: AbortSignal.timeout(timeoutMs) });

    return { ok: true, remaining, repliesEnabled };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

export const selfpingPlugin = createChatChannelPlugin({
  base: {
    id: CHANNEL,
    meta: {
      id: CHANNEL,
      label: "SelfPing",
      selectionLabel: "SelfPing (text messages)",
      detailLabel: "SelfPing text messages",
      docsPath: "/channels/selfping",
      docsLabel: "selfping",
      blurb: "Text your agent from your own phone with one API key.",
      order: 89,
    },
    capabilities: {
      chatTypes: ["direct"],
      media: false,
      threads: false,
      reactions: false,
      edit: false,
      unsend: false,
      reply: false,
      effects: false,
      blockStreaming: false,
    },
    reload: { configPrefixes: [`channels.${CHANNEL}`] },
    configSchema,
    setupContract: defineChannelSetupContract({
      fields: {
        apiKey: {
          kind: "string",
          sensitive: true,
          cli: { flags: "--api-key <key>", description: "SelfPing API key" },
        },
      },
      adapter: { applyAccountConfig: saveApiKey },
    }),
    config: {
      listAccountIds,
      resolveAccount,
      inspectAccount,
      defaultAccountId: () => ACCOUNT,
      deleteAccount: forgetAccount,
      isConfigured,
      unconfiguredReason: () => NO_KEY,
      describeAccount: (account) => ({
        accountId: ACCOUNT,
        name: "SelfPing",
        configured: isConfigured(account),
        enabled: account.enabled,
      }),
      resolveAllowFrom: () => [OWNER],
      resolveDefaultTo: () => OWNER,
    },
    messaging: {
      targetPrefixes: [CHANNEL],
      normalizeTarget: (raw) => (isOwner(raw) ? OWNER : normalizeTarget(raw)),
      inferTargetChatType: ({ to }) => (isOwner(to) ? "direct" : undefined),
      resolveOutboundSessionRoute: ({ cfg, agentId, target, resolvedTarget }) => {
        if (!isOwner(resolvedTarget?.to ?? target)) return null;

        return buildChannelOutboundSessionRoute({
          cfg,
          agentId,
          channel: CHANNEL,
          accountId: ACCOUNT,
          recipientSessionExact: true,
          peer: { kind: "direct", id: OWNER },
          chatType: "direct",
          from: `${CHANNEL}:${OWNER}`,
          to: `${CHANNEL}:${OWNER}`,
        });
      },
      targetResolver: { looksLikeId: isOwner, hint: "owner" },
    },
    gateway: { startAccount },
    status: createComputedAccountStatusAdapter({
      defaultRuntime: createDefaultChannelRuntimeState(ACCOUNT),
      resolveAccountSnapshot: ({ account }) => ({
        accountId: ACCOUNT,
        name: "SelfPing",
        enabled: account.enabled,
        configured: isConfigured(account),
      }),
      probeAccount,
      formatCapabilitiesProbe: ({ probe }) => [
        probe.ok
          ? { text: `${probe.remaining ?? "Unlimited"} texts left${probe.repliesEnabled ? "" : ". Receiving texts is turned off right now"}` }
          : { text: probe.error, tone: "error" },
      ],
    }),
    secrets: { secretTargetRegistryEntries, collectRuntimeConfigAssignments },
    agentPrompt: {
      inboundFormattingHints: ({ cfg }) => ({
        text_markup: "plain text",
        rules: [
          "This is a text message on a phone. Answer in under 300 characters, lead with the answer, and skip markdown, tables and emoji.",
          "Every reply uses one of the texts in the owner's plan. Send one complete message instead of several.",
          `A reply over ${replyLimit(cfg)} characters is cut there and ends with (reply "more"). If the owner texts "more", they saw only that first part of your last answer, so continue from there without repeating it.`,
        ],
      }),
      messageToolHints: () => [
        "",
        "### SelfPing",
        "SelfPing texts only the owner's own phone. Use target \"owner\". Each text uses one of the texts in their plan, so send one short plain text and only when it matters.",
      ],
    },
    message: defineChannelMessageAdapter({
      id: CHANNEL,
      durableFinal: {
        capabilities: { text: true, messageSendingHooks: true, reconcileUnknownSend: true },
        reconcileUnknownSend: async () => ({ status: "unresolved", retryable: true }),
      },
      send: { text: sendText },
    }),
  },
  security: {
    resolveDmPolicy: () => ({
      policy: "allowlist",
      allowFrom: [OWNER],
      allowFromPath: `channels.${CHANNEL}.`,
      approveHint: "Only the phone that owns the API key can text this agent.",
    }),
  },
  outbound: {
    deliveryMode: "gateway",
    chunker: null,
    resolveTarget: ({ to }) => (isOwner(to) ? { ok: true, to: OWNER } : { ok: false, error: new Error(OWNER_ONLY) }),
    sanitizeText: ({ text, cfg }) => toOneText(text, cfg ? resolveAccount(cfg).maxChars : undefined),
    sendText,
  },
});
