import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, mountStyle, observe } from "../../sdk/dom.ts";

const ACCOUNT_TRIGGERS =
	"[data-sidebar-account-pill], .sand-agents-sidebar__account button, .sand-kit-user-profile button";

globalThis.BetterGrokBot?.define("vpp-no-sidebar-identity", (ctx: PluginContext) => {
  mountStyle(ctx, ["hideName"], () => {
    if (!bool(ctx, "hideName", true)) return "";
    return `[data-sidebar-account-pill]>span:not(.sand-kit-base-avatar){display:none!important}`;
  });
  observe(document.documentElement, () => {
    if (!bool(ctx, "hideName", true)) return;
    for (const el of document.querySelectorAll<HTMLElement>(ACCOUNT_TRIGGERS)) {
      if (el.getAttribute("title")) el.removeAttribute("title");
    }
  });
  return {};
});
