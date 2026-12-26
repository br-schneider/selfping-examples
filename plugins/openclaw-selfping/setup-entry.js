import { defineSetupPluginEntry } from "openclaw/plugin-sdk/channel-core";
import { selfpingPlugin } from "./src/channel.js";

export default defineSetupPluginEntry(selfpingPlugin);
