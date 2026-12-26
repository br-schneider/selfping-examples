import { createRequire } from "node:module";
import { buildJsonChannelConfigSchema } from "openclaw/plugin-sdk/channel-config-schema";

const { schema, uiHints } = createRequire(import.meta.url)("../openclaw.plugin.json").channelConfigs.selfping;

export const configSchema = buildJsonChannelConfigSchema(schema, { uiHints });
