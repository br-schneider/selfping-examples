import { createPluginRuntimeStore } from "openclaw/plugin-sdk/runtime-store";

export const { setRuntime, getRuntime } = createPluginRuntimeStore({
  pluginId: "selfping",
  errorMessage: "SelfPing is not ready yet: the plugin has not been registered.",
});
