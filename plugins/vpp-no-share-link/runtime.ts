import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, mountStyle } from "../../sdk/dom.ts";

globalThis.BetterGrokBot?.define("vpp-no-share-link", (ctx: PluginContext) => {
  mountStyle(ctx, ["hideShare"], () => {
    if (!bool(ctx, "hideShare", true)) return "";
    return `.sand-chat-header__controls button[aria-label="Share"],.sand-chat-header__controls button[aria-label="Share Project"],.sand-chat-header__controls button[aria-label="Create share link"]{display:none!important}`;
  });
  return {};
});
