import type { PluginContext } from "@better-grok-bot/sdk";
import { mountStyle, num } from "../../sdk/dom.ts";

export const PILL = ".sand-prompt-shell,.sand-kit-message-input-frame";
const RADIUS = "22px";

/**
 * Composer frost CSS.
 *
 * When opacity is below 100, the previous implementation set overflow:hidden and
 * clip-path on the shell itself, which clipped in-composer popovers (mode/mention
 * menus and other hover layers that are not portaled to document.body). Paint the
 * frosted fill on a clipped, non-interactive ::before instead, and keep the shell
 * overflow visible so those popovers can escape the rounded pill.
 */
export function composerOpacityCss(opacity: number, blur: number): string {
  const pct = Math.round(Math.min(100, Math.max(0, opacity)));
  const blurPx = Math.min(40, Math.max(0, blur));
  const frost =
    pct < 100 && blurPx > 0
      ? `-webkit-backdrop-filter:blur(${blurPx}px)!important;backdrop-filter:blur(${blurPx}px)!important;`
      : "-webkit-backdrop-filter:none!important;backdrop-filter:none!important;";
  const form =
    `.sand-prompt-form{background:transparent!important;background-image:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}`;
  // The official actions row is position:absolute and pointer-events:none so clicks
  // reach the textarea. Do not set pointer-events:auto on the row itself.
  // Trailing controls (usage ring, send) must opt back in, and the frost ::before
  // must never eat those events.
  const stack =
    `.sand-prompt-actions-row{z-index:2}` +
    `.sand-prompt-actions-trailing,.sand-prompt-cta-cluster{position:relative;z-index:2;pointer-events:auto}`;
  const fill = `background-color:color-mix(in srgb,var(--cursor-bg-elevated) ${pct}%,transparent)!important;background-image:none!important;`;

  if (pct >= 100) {
    return `${form}${PILL}{${fill}${frost}}${stack}`;
  }

  return (
    form +
    `${PILL}{background:transparent!important;background-color:transparent!important;background-image:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;overflow:visible!important;clip-path:none!important;position:relative!important;isolation:isolate!important}` +
    `${PILL}::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none!important;border-radius:${RADIUS};overflow:hidden;clip-path:inset(0 round ${RADIUS});${fill}${frost}}` +
    `${PILL}>*{z-index:1}` +
    stack
  );
}

globalThis.BetterGrokBot?.define("vpp-composer-opacity", (ctx: PluginContext) => {
  mountStyle(ctx, ["opacity", "blur"], () => composerOpacityCss(num(ctx, "opacity", 100), num(ctx, "blur", 16)));
  return {};
});
