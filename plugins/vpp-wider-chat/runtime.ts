import type { PluginContext } from "@better-grok-bot/sdk";
import { mountStyle, num } from "../../sdk/dom.ts";

globalThis.BetterGrokBot?.define("vpp-wider-chat", (ctx: PluginContext) => {
  mountStyle(ctx, ["width"], () => {
    const w = num(ctx, "width", 64);
    return `.sand-transcript-row>*{max-width:min(100%,${w}rem)!important}`;
  });
  return {};
});
