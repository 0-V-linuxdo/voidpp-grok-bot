import type { PluginContext } from "./index.ts";

export const AUTHORS = ["Void++ Contributors"];
export const LICENSE = "GPL-3.0-or-later";
export const HOMEPAGE = "https://github.com/0-V-linuxdo/VoidPP";

export function mountStyle(ctx: PluginContext, keys: string[], css: () => string): void {
  const el = document.createElement("style");
  el.dataset.vpp = ctx.id;
  const paint = () => {
    el.textContent = css();
  };
  paint();
  document.documentElement.append(el);
  for (const key of keys) ctx.settings.subscribe(key, paint);
}

export function num(ctx: PluginContext, key: string, fallback: number): number {
  const v = ctx.settings.get(key);
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

export function bool(ctx: PluginContext, key: string, fallback: boolean): boolean {
  const v = ctx.settings.get(key);
  return typeof v === "boolean" ? v : fallback;
}

export function str(ctx: PluginContext, key: string, fallback = ""): string {
  const v = ctx.settings.get(key);
  return typeof v === "string" ? v : fallback;
}

/** Cursor icon-font glyphs (packed map in index.eager-platform). Never drop a custom SVG next to these. */
export const CURSOR_ICONS = {
	search: { name: "search", glyph: "\uEA6D" },
	puzzlePiece: { name: "puzzle-piece", glyph: "\uF476" },
	desktopDownload: { name: "desktop-download", glyph: "\uEAC2" },
	close: { name: "close", glyph: "\uED82" },
	waveform: { name: "waveform", glyph: "\uF48C" },
} as const;

export function makeCursorIcon(name: string, glyph: string, size = "14px"): HTMLElement {
	const src = document.querySelector<HTMLElement>("i.cursor-icon, i[data-icon-name]");
	const icon = src ? (src.cloneNode(false) as HTMLElement) : document.createElement("i");
	if (!src) icon.className = "ui-icon cursor-icon";
	icon.setAttribute("data-icon-name", name);
	icon.setAttribute("aria-hidden", "true");
	icon.style.setProperty("--cursor-icon-content", `"${glyph}"`);
	icon.style.setProperty("--icon-size", size);
	return icon;
}

export function retargetCursorIcon(root: HTMLElement, name: string, glyph: string): void {
	let icon = root.querySelector<HTMLElement>("i.cursor-icon, i[data-icon-name]");
	if (!icon) {
		const host = root.querySelector(".sand-kit-icon") ?? root;
		host.replaceChildren(makeCursorIcon(name, glyph, "16px"));
		return;
	}
	icon.setAttribute("data-icon-name", name);
	icon.style.setProperty("--cursor-icon-content", `"${glyph}"`);
}

/** Clone Share's sand-kit-icon + label, then swap the glyph. */
export function paintNativeHeaderContents(
	btn: HTMLButtonElement,
	extraClass: string,
	icon: { name: string; glyph: string },
	label: string,
	labelClass: string,
): void {
	paintNativeHeaderButton(btn, extraClass);
	if (btn.querySelector(`i[data-icon-name="${icon.name}"]`) && btn.querySelector(`.${labelClass}`)) return;
	const native = document.querySelector<HTMLButtonElement>(
		'.sand-chat-header__controls button[aria-label="Share"]',
	);
	const kitSrc = native?.querySelector(".sand-kit-icon");
	const iconSrc = native?.querySelector<HTMLElement>("i.cursor-icon, i[data-icon-name]");
	const labelSrc = [...(native?.querySelectorAll(":scope > span") ?? [])].find(
		(s) => s.childElementCount === 0 && (s.textContent ?? "").trim().length > 0,
	);
	const kit = document.createElement("span");
	kit.setAttribute("aria-hidden", "true");
	kit.className = kitSrc ? String(kitSrc.className) : "sand-kit-icon";
	const kitSize = kitSrc?.getAttribute("data-size");
	if (kitSize) kit.setAttribute("data-size", kitSize);
	const i = makeCursorIcon(icon.name, icon.glyph, iconSrc?.style.getPropertyValue("--icon-size") || "14px");
	if (iconSrc) i.className = String(iconSrc.className);
	kit.append(i);
	const span = document.createElement("span");
	span.className = labelSrc ? `${String(labelSrc.className)} ${labelClass}` : labelClass;
	span.textContent = label;
	btn.replaceChildren(kit, span);
}

const HEADER_ICON_TEMPLATE = "button.bgb-chat-search-button, .sand-chat-header__controls button[aria-label='Search this conversation'], .sand-chat-header__controls button[aria-label='Share']";

/** Icon-only header control, visually matching conversation search rather than the labeled Share pill. */
export function paintNativeHeaderIcon(
	btn: HTMLButtonElement,
	extraClass: string,
	icon: { name: string; glyph: string },
	label: string,
): void {
	const native = document.querySelector<HTMLButtonElement>(HEADER_ICON_TEMPLATE);
	const extras = extraClass.split(/\s+/).filter(Boolean);
	if (native) {
		const tokens = String(native.className).split(/\s+/).filter((name) => {
			if (!name || extras.includes(name)) return false;
			if (name === "bgb-chat-search-button" || name === "vpp-stars-toggle") return false;
			if (name.startsWith("vpp-") || name.startsWith("bgb-")) return false;
			return true;
		});
		btn.className = [...tokens, ...extras].join(" ");
		for (const name of ["data-sentiment", "data-size", "data-variant", "data-surface"] as const) {
			const value = native.getAttribute(name);
			if (value) btn.setAttribute(name, value);
		}
	} else if (!extras.some((name) => btn.classList.contains(name))) {
		btn.className = extraClass;
	}
	btn.setAttribute("aria-label", label);
	btn.title = label;
	if (btn.querySelector(`i[data-icon-name="${icon.name}"]`) && !(btn.textContent ?? "").trim()) return;
	const kitSrc = native?.querySelector(".sand-kit-icon");
	const iconSrc = native?.querySelector<HTMLElement>("i.cursor-icon, i[data-icon-name]");
	const kit = document.createElement("span");
	kit.setAttribute("aria-hidden", "true");
	kit.className = kitSrc ? String(kitSrc.className) : "sand-kit-icon";
	const kitSize = kitSrc?.getAttribute("data-size");
	if (kitSize) kit.setAttribute("data-size", kitSize);
	const i = makeCursorIcon(icon.name, icon.glyph, iconSrc?.style.getPropertyValue("--icon-size") || "16px");
	if (iconSrc) i.className = String(iconSrc.className);
	kit.append(i);
	btn.replaceChildren(kit);
}

export function paintNativeHeaderButton(btn: HTMLButtonElement, extraClass: string): void {
  const native = document.querySelector<HTMLButtonElement>(
    '.sand-chat-header__controls button[aria-label="Share"]',
  );
  if (native) {
    const extras = extraClass.split(/\s+/).filter(Boolean);
    const tokens = String(native.className).split(/\s+/).filter((c) => c && !extras.includes(c));
    btn.className = [...tokens, ...extras].join(" ");
    for (const name of ["data-sentiment", "data-size", "data-variant"] as const) {
      const value = native.getAttribute(name);
      if (value) btn.setAttribute(name, value);
    }
  } else if (!btn.classList.contains(extraClass.split(/\s+/)[0] ?? extraClass)) {
    btn.className = extraClass;
  }
}

export const MENU_LIST_SEL = "[data-component='menu-list'], [data-component='menu-popup-rows'], [role='menu']";
export const MENU_POPUP_SEL = "[data-component='menu-positioner'], [data-component='menu-popup']";

/** Outermost official popup/list that still belongs to this menu, used to find existing injections. */
export function visualMenuScope(list: Element): Element {
  let root = list;
  for (let el: HTMLElement | null = list instanceof HTMLElement ? list : list.parentElement; el; el = el.parentElement) {
    if (el.matches(MENU_POPUP_SEL) || el.matches(MENU_LIST_SEL)) root = el;
    else break;
  }
  return root;
}

function sameVisualMenu(a: Element, b: Element): boolean {
  if (a.contains(b) || b.contains(a)) return true;
  const pa = a.closest(MENU_POPUP_SEL);
  const pb = b.closest(MENU_POPUP_SEL);
  return pa != null && pa === pb;
}

function pickMenuHost(group: Element[], officialSel: string, ignoreSel: string): Element | null {
  const official = (root: Element) =>
    [...root.querySelectorAll(officialSel)].filter(
      (el) => !el.closest(ignoreSel) && !el.classList.contains("vpp-stars-menu-item") && !el.classList.contains("vpp-export-menu-item"),
    );
  for (const list of group) {
    const row = official(list)[0];
    if (!row) continue;
    let host: Element | null = row.parentElement;
    while (host && !group.includes(host)) host = host.parentElement;
    if (host) return host;
    const closest = row.closest(MENU_LIST_SEL);
    if (closest && group.includes(closest)) return closest;
  }
  return group.find((list) => !group.some((other) => other !== list && list.contains(other))) ?? group[0] ?? null;
}

/** Collapse nested/overlapping official menu containers into one injection target per visual popup. */
export function uniqueMenuTargets(
  lists: readonly Element[],
  officialSel = "[data-component='menu-row'], [role='menuitem']",
  ignoreSel = ".vpp-stars-menu-entry, .vpp-export-menu-entry, .vpp-export-formats",
): Element[] {
  const items = [...new Set(lists)];
  const groups: Element[][] = [];
  for (const list of items) {
    const existing = groups.find((group) => group.some((other) => sameVisualMenu(other, list)));
    if (existing) existing.push(list);
    else groups.push([list]);
  }
  return groups.map((group) => pickMenuHost(group, officialSel, ignoreSel)).filter((el): el is Element => el != null);
}

export function observe(root: ParentNode, fn: () => void): () => void {
  let ticking = false;
  const run = () => {
    ticking = false;
    fn();
  };
  run();
  const mo = new MutationObserver(() => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(run);
  });
  mo.observe(root, { childList: true, subtree: true });
  return () => mo.disconnect();
}
