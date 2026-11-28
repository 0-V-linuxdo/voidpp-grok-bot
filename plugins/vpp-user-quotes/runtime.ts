import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, mountStyle } from "../../sdk/dom.ts";

const SEL =
  ".sand-transcript-row[data-role='user'] [data-docs-blockquote],.sand-transcript-row[data-role='user'] blockquote";

globalThis.BetterGrokBot?.define("vpp-user-quotes", (ctx: PluginContext) => {
  mountStyle(ctx, ["italic", "quotes"], () => {
    const italic = bool(ctx, "italic", true);
    const marks = bool(ctx, "quotes", false);
    const rules = [
      `${SEL}{margin:0!important;border-inline-start:0.25rem solid var(--cursor-text-secondary,var(--cursor-text-primary))!important;padding-inline-start:0.75rem!important}`,
    ];
    if (italic) rules.push(`${SEL}{font-style:italic!important}`);
    if (!marks) rules.push(`${SEL}{quotes:none!important}`, `${SEL}::before,${SEL}::after{content:none!important}`);
    return rules.join("");
  });
  return {};
});
