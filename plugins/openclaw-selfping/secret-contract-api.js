import { createSimpleChannelSecretContract } from "openclaw/plugin-sdk/channel-secret-basic-runtime";

export const { secretTargetRegistryEntries, collectRuntimeConfigAssignments } = createSimpleChannelSecretContract({
  channelKey: "selfping",
  label: "SelfPing",
  accountFields: [],
  channelFields: ["apiKey"],
  mode: "channel-only",
});
