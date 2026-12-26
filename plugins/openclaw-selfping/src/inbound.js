import { bindIngressLifecycleToReplyOptions, createChannelIngressMonitor } from "openclaw/plugin-sdk/channel-outbound";
import { ACCOUNT, CHANNEL, OWNER } from "./ids.js";

const TARGET = `${CHANNEL}:${OWNER}`;

export async function dispatchReply({ cfg, channelRuntime, reply, receivedAt, turnAdoptionLifecycle, sendText, log }) {
  const { commands, inbound, routing } = channelRuntime;

  const route = routing.resolveAgentRoute({
    cfg,
    channel: CHANNEL,
    accountId: ACCOUNT,
    peer: { kind: "direct", id: OWNER },
  });

  const access = await inbound.ingress.resolveStable({
    channelId: CHANNEL,
    accountId: ACCOUNT,
    cfg,
    identity: { key: "selfping-owner", entryIdPrefix: "selfping-entry" },
    readStoreAllowFrom: async () => [],
    subject: { stableId: OWNER },
    conversation: { kind: "direct", id: OWNER },
    contextBinding: {
      agentId: route.agentId,
      sessionKey: route.sessionKey,
      messageId: reply.id,
      inboundEventKind: "user_request",
    },
    event: { mayPair: false },
    dmPolicy: "allowlist",
    allowFrom: [OWNER],
    command: commands.shouldComputeCommandAuthorized(reply.text, cfg)
      ? { cfg, modeWhenAccessGroupsOff: "configured" }
      : undefined,
  });

  if (!access.senderAccess.allowed) {
    log?.warn?.("OpenClaw refused a text from the account owner. Check this channel's access rules.");

    return;
  }

  const authorized = access.commandAccess.authorized;

  await inbound.run({
    channel: CHANNEL,
    accountId: ACCOUNT,
    raw: reply,
    turnAdoptionLifecycle,
    adapter: {
      ingest: ({ id, text }) => ({
        id,
        timestamp: receivedAt,
        rawText: text,
        textForAgent: text,
        textForCommands: text,
        raw: reply,
      }),
      resolveTurn: (input) => ({
        cfg,
        channel: CHANNEL,
        accountId: ACCOUNT,
        route: { agentId: route.agentId, sessionKey: route.sessionKey },
        ctxPayload: inbound.buildContext({
          channelIngress: access,
          channel: CHANNEL,
          accountId: ACCOUNT,
          messageId: input.id,
          timestamp: input.timestamp,
          from: TARGET,
          sender: { id: OWNER, name: "Owner" },
          conversation: { kind: "direct", id: OWNER, label: "Owner" },
          route: {
            agentId: route.agentId,
            accountId: ACCOUNT,
            routeSessionKey: route.sessionKey,
            dispatchSessionKey: route.sessionKey,
          },
          reply: { to: TARGET },
          message: {
            rawBody: input.rawText,
            commandBody: input.textForCommands,
            bodyForAgent: input.textForAgent,
          },
          access: access.commandAccess.requested ? { commands: { authorized } } : undefined,
          command: commands.isControlCommandMessage(input.rawText, cfg)
            ? { kind: "text-slash", body: input.textForCommands, authorized }
            : undefined,
        }),
        replyOptions: { disableBlockStreaming: true, suppressToolProgressMessages: true },
        delivery: {
          deliver: async ({ text }) => {
            if (!text) return { visibleReplySent: false };

            await turnAdoptionLifecycle?.onAdopted?.();

            await sendText(text);

            return { visibleReplySent: true };
          },
        },
      }),
    },
  });
}

class UnreadableReply extends Error {}

export function createInbox({ queue, deliver, log }) {
  return createChannelIngressMonitor({
    queue,
    inspect: (reply) => ({ eventId: reply.id, laneKey: OWNER }),
    payload: {
      storage: "raw-event",
      version: 1,
      serialize: (reply) => JSON.stringify(reply),
      deserialize: (stored) => JSON.parse(stored),
      createClaimError: (kind) => new UnreadableReply(`A saved text could not be read (${kind}).`),
    },
    deliver: (reply, lifecycle) => deliver(reply, bindIngressLifecycleToReplyOptions(lifecycle).turnAdoptionLifecycle),
    pollIntervalMs: 300000,
    retention: { pruneIntervalMs: 3600000, completedTtlMs: 172800000, completedMaxEntries: 2000, failedMaxEntries: 200 },
    drain: {
      onLog: (message) => log?.warn?.(message),
      resolveNonRetryableFailure: (error) =>
        error instanceof UnreadableReply ? { reason: "invalid-payload", message: error.message } : null,
    },
    onError: (error) => log?.error?.(`Could not hand a text to the agent: ${error?.message ?? error}`),
  });
}
