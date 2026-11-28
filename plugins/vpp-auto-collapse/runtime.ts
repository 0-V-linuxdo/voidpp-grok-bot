import type { PluginContext } from "@better-grok-bot/sdk";
import { observe } from "../../sdk/dom.ts";

const SEL = "[data-streamdown='code-block'][data-collapsible='true']:not([data-state='collapsed'])";
const done = new WeakSet<Element>();

globalThis.BetterGrokBot?.define("vpp-auto-collapse", (_ctx: PluginContext) => {
  observe(document.documentElement, () => {
    for (const block of document.querySelectorAll(SEL)) {
      if (done.has(block)) continue;
      const header = block.querySelector<HTMLElement>("[data-component='collapsible-header'],[data-streamdown='code-block-header']");
      if (!header) continue;
      done.add(block);
      header.click();
    }
  });
  return {};
});
