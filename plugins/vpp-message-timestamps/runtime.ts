import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, observe } from "../../sdk/dom.ts";

function label(ms: number, withDate: boolean): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (!withDate || d.toDateString() === new Date().toDateString()) return time;
  return `${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })} ${time}`;
}

const ejected = new WeakSet<Element>();

function paint(row: Element, ms: number, withDate: boolean): void {
  if (ejected.has(row)) return;
  let stamp = row.querySelector<HTMLElement>(":scope > .vpp-stamp");
  if (!stamp) {
    stamp = document.createElement("div");
    stamp.className = "vpp-stamp";
    row.append(stamp);
    const node = stamp;
    requestAnimationFrame(() => {
      if (!row.contains(node)) ejected.add(row);
    });
  }
  const text = label(ms, withDate);
  if (stamp.textContent !== text) stamp.textContent = text;
}

globalThis.BetterGrokBot?.define("vpp-message-timestamps", (ctx: PluginContext) => {
  const tick = () => {
    const withDate = bool(ctx, "showDate", true);
    for (const row of document.querySelectorAll(".sand-transcript-row")) {
      const timeEl = row.querySelector("time.sand-row-timestamp");
      const ms = Date.parse(timeEl?.getAttribute("datetime") || "");
      if (!Number.isFinite(ms)) {
        row.querySelector(":scope > .vpp-stamp")?.remove();
        continue;
      }
      paint(row, ms, withDate);
    }
  };
  observe(document.documentElement, tick);
  ctx.settings.subscribe("showDate", tick);
  return {};
});
