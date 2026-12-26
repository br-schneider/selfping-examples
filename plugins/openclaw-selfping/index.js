import { defineChannelPluginEntry } from "openclaw/plugin-sdk/channel-core";
import { selfpingPlugin } from "./src/channel.js";
import { setRuntime } from "./src/runtime.js";

export default defineChannelPluginEntry({
  id: "selfping",
  name: "SelfPing",
  description: "Text back and forth with your agent from your own phone.",
  plugin: selfpingPlugin,
  setRuntime,
});
