import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, mountStyle, observe } from "../../sdk/dom.ts";

const UPGRADE = /upgrade plan|upgrade\b|super\s*grok|subscribe|billing/i;
const MOBILE = /get grok bot for mobile|download (the )?mobile app/i;

function hide(el: Element): void {
	if (!(el instanceof HTMLElement)) return;
	if (el.dataset.vppCleaner === "1") return;
	el.dataset.vppCleaner = "1";
	el.style.setProperty("display", "none", "important");
}

function sweep(ctx: PluginContext): void {
	const upgrade = bool(ctx, "hideUpgrade", true);
	const mobile = bool(ctx, "hideMobilePromo", true);
	if (!upgrade && !mobile) return;
	const nodes = document.querySelectorAll("[role=menuitem],[role=menuitemcheckbox], [role=menu] a, [role=menu] button");
	for (const el of nodes) {
		const t = `${el.getAttribute("aria-label") ?? ""} ${el.textContent ?? ""}`;
		if (upgrade && UPGRADE.test(t)) hide(el);
		if (mobile && MOBILE.test(t)) hide(el);
	}
}

globalThis.BetterGrokBot?.define("vpp-cleaner", (ctx: PluginContext) => {
	mountStyle(ctx, ["hideUnifyUpsell"], () => {
		if (!bool(ctx, "hideUnifyUpsell", true)) return "";
		return `[data-sand-unify-upsell]{display:none!important}`;
	});
	observe(document.documentElement, () => sweep(ctx));
	ctx.settings.subscribe("hideUpgrade", () => sweep(ctx));
	ctx.settings.subscribe("hideMobilePromo", () => sweep(ctx));
	return {};
});
