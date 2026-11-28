import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, mountStyle } from "../../sdk/dom.ts";

globalThis.BetterGrokBot?.define("vpp-no-dictation", (ctx: PluginContext) => {
  mountStyle(ctx, ["hideMic"], () => {
    if (!bool(ctx, "hideMic", true)) return "";
    return `.sand-prompt-mic,.sand-prompt-ghost-mic-seat{display:none!important}`;
  });
  return {};
});
