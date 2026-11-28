import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, num, str } from "../../sdk/dom.ts";

export const SIZE_MIN = 24;
export const SIZE_MAX = 64;
export const SIZE_DEFAULT = 40;
export const OFFICIAL_SIZE = 36;
export const SIZE_VAR = "--vpp-csi-avatar-size";

const MARK = "data-vpp-csi";
const ORIG_SRC = "data-vpp-csi-orig-src";
const ORIG_SRCSET = "data-vpp-csi-orig-srcset";
const ORIG_TEXT = "data-vpp-csi-orig-text";
const ORIG_TITLE = "data-vpp-csi-orig-title";
const ORIG_HTML = "data-vpp-csi-orig-html";
const INJECTED = "data-vpp-csi-injected";

export const FOOTER = "[data-sidebar-footer], .sand-agents-sidebar__footer";
export const PILL = "[data-sidebar-account-pill]";
export const AVATAR = ".sand-kit-base-avatar";
export const CARD_AVATAR = ".sand-account-card__avatar";
export const CARD_NAME = ".sand-account-card__name";
export const RAIL = ".sand-agents-sidebar__rail-new, .sand-agents-sidebar__rail-actions";

export type IdentitySettings = {
  displayName: string;
  avatarUrl: string | null;
  avatarSize: number;
  applyToMenu: boolean;
};

const failed = new Set<string>();
let treeObs: MutationObserver | null = null;
let raf = 0;
let painting = false;
let started = false;
let active: IdentitySettings | null = null;

export function clampAvatarSize(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? value : SIZE_DEFAULT;
  return Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(n)));
}

/** Accept only http(s) or data:image… URLs. Invalid or previously failed values keep the official avatar. */
export function parseAvatarUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value || failed.has(value)) return null;
  if (value.startsWith("data:image/")) return value;
  try {
    const { protocol } = new URL(value);
    if (protocol === "https:" || protocol === "http:") return value;
  } catch {
    return null;
  }
  return null;
}

/** Official compact sidebar: 88px icon rail. `__rail-new` / `__rail-actions` only mount when collapsed. */
export function isCollapsedSidebar(scope: ParentNode = document): boolean {
  const aside =
    (scope instanceof Element ? scope.closest(".sand-agents-sidebar") : null) ??
    scope.querySelector(".sand-agents-sidebar") ??
    (scope === document ? document.querySelector(".sand-agents-sidebar") : null);
  return !!aside?.querySelector(RAIL);
}

export function officialNameSpan(pill: Element): HTMLElement | null {
  for (const child of pill.children) {
    if (!(child instanceof HTMLElement)) continue;
    if (child.matches(AVATAR)) continue;
    if (child.tagName === "SPAN" && !child.querySelector("input")) return child;
  }
  return null;
}

function applySize(size: number, root: ParentNode): void {
  const target = root instanceof Document ? root.documentElement : root instanceof Element ? root : null;
  target?.style.setProperty(SIZE_VAR, `${clampAvatarSize(size)}px`);
}

function clearSize(root: ParentNode): void {
  const target = root instanceof Document ? root.documentElement : root instanceof Element ? root : null;
  target?.style.removeProperty(SIZE_VAR);
}

function restoreImg(img: HTMLImageElement): void {
  img.removeEventListener("error", onImgError);
  const orig = img.getAttribute(ORIG_SRC);
  if (orig != null) {
    img.src = orig;
    img.removeAttribute(ORIG_SRC);
  }
  const srcset = img.getAttribute(ORIG_SRCSET);
  if (srcset != null) {
    if (srcset) img.setAttribute("srcset", srcset);
    else img.removeAttribute("srcset");
    img.removeAttribute(ORIG_SRCSET);
  }
  img.removeAttribute(MARK);
}

function onImgError(event: Event): void {
  const img = event.currentTarget;
  if (!(img instanceof HTMLImageElement)) return;
  const url = img.getAttribute("src") ?? "";
  if (url) failed.add(url);
  restoreImg(img);
}

function paintImg(img: HTMLImageElement, url: string): void {
  const current = img.getAttribute("src") ?? "";
  if (!img.hasAttribute(ORIG_SRC)) img.setAttribute(ORIG_SRC, current);
  if (img.hasAttribute("srcset") && !img.hasAttribute(ORIG_SRCSET)) {
    img.setAttribute(ORIG_SRCSET, img.getAttribute("srcset") ?? "");
  }
  img.removeAttribute("srcset");
  img.referrerPolicy = "no-referrer";
  img.setAttribute(MARK, "1");
  img.removeEventListener("error", onImgError);
  img.addEventListener("error", onImgError);
  if (current !== url) img.src = url;
}

function officialPhoto(host: Element): HTMLImageElement | null {
  const img = host.querySelector<HTMLImageElement>(":scope > img, img");
  if (!img || img.hasAttribute(INJECTED)) return null;
  return img;
}

function restoreAvatar(host: Element): void {
  const injected = host.querySelector<HTMLImageElement>(`img[${INJECTED}]`);
  if (host.hasAttribute(ORIG_HTML)) {
    host.innerHTML = host.getAttribute(ORIG_HTML) ?? "";
    host.removeAttribute(ORIG_HTML);
    host.removeAttribute(MARK);
    return;
  }
  if (injected) injected.remove();
  for (const img of host.querySelectorAll<HTMLImageElement>(`img[${MARK}]`)) restoreImg(img);
  host.removeAttribute(MARK);
}

function paintAvatar(host: Element, url: string | null): void {
  if (!url) {
    restoreAvatar(host);
    return;
  }
  const photo = officialPhoto(host);
  if (photo) {
    paintImg(photo, url);
    host.setAttribute(MARK, "1");
    return;
  }
  if (!host.hasAttribute(ORIG_HTML)) host.setAttribute(ORIG_HTML, host.innerHTML);
  let img = host.querySelector<HTMLImageElement>(`img[${INJECTED}]`);
  if (!img) {
    host.replaceChildren();
    img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    img.setAttribute(INJECTED, "1");
    host.append(img);
  }
  paintImg(img, url);
  host.setAttribute(MARK, "1");
}

function restoreName(el: HTMLElement): void {
  if (el.hasAttribute(ORIG_TEXT)) {
    el.textContent = el.getAttribute(ORIG_TEXT) ?? "";
    el.removeAttribute(ORIG_TEXT);
  }
  el.removeAttribute(MARK);
}

function paintName(el: HTMLElement, text: string): void {
  if (!text) {
    restoreName(el);
    return;
  }
  if (!el.hasAttribute(ORIG_TEXT)) el.setAttribute(ORIG_TEXT, el.textContent ?? "");
  if (el.textContent !== text) el.textContent = text;
  el.setAttribute(MARK, "1");
}

function restoreTitle(btn: HTMLElement): void {
  if (!btn.hasAttribute(ORIG_TITLE)) return;
  const orig = btn.getAttribute(ORIG_TITLE) ?? "";
  if (orig) btn.setAttribute("title", orig);
  else btn.removeAttribute("title");
  btn.removeAttribute(ORIG_TITLE);
}

function paintTitle(btn: HTMLElement, text: string): void {
  // vpp-no-sidebar-identity strips title when the name is hidden. Do not put it back.
  if (!text) {
    restoreTitle(btn);
    return;
  }
  if (!btn.hasAttribute("title") && !btn.hasAttribute(ORIG_TITLE)) return;
  if (!btn.hasAttribute(ORIG_TITLE)) btn.setAttribute(ORIG_TITLE, btn.getAttribute("title") ?? "");
  if (btn.hasAttribute("title")) btn.setAttribute("title", text);
}

function paintFooter(footer: Element, settings: IdentitySettings): void {
  const collapsed = isCollapsedSidebar(footer);
  const url = settings.avatarUrl;
  for (const avatar of footer.querySelectorAll(AVATAR)) paintAvatar(avatar, url);
  const pill = footer.querySelector(PILL);
  if (!pill || collapsed) {
    if (pill) {
      const name = officialNameSpan(pill);
      if (name) restoreName(name);
      if (pill instanceof HTMLElement) restoreTitle(pill);
    }
    return;
  }
  const name = officialNameSpan(pill);
  if (name) paintName(name, settings.displayName);
  if (pill instanceof HTMLElement) paintTitle(pill, settings.displayName);
}

function paintCard(root: ParentNode, settings: IdentitySettings): void {
  for (const avatar of root.querySelectorAll(CARD_AVATAR)) {
    if (!settings.applyToMenu) restoreAvatar(avatar);
    else paintAvatar(avatar, settings.avatarUrl);
  }
  for (const name of root.querySelectorAll<HTMLElement>(CARD_NAME)) {
    if (!settings.applyToMenu) restoreName(name);
    else paintName(name, settings.displayName);
  }
}

export function restoreIdentity(root: ParentNode = document): void {
  for (const host of root.querySelectorAll(`${AVATAR}[${MARK}], ${CARD_AVATAR}[${MARK}]`)) {
    restoreAvatar(host);
  }
  for (const img of root.querySelectorAll<HTMLImageElement>(`img[${MARK}]`)) restoreImg(img);
  for (const el of root.querySelectorAll<HTMLElement>(`[${ORIG_TEXT}]`)) restoreName(el);
  for (const el of root.querySelectorAll<HTMLElement>(`[${ORIG_TITLE}]`)) restoreTitle(el);
  clearSize(root);
}

export function applyIdentity(root: ParentNode, settings: IdentitySettings): void {
  applySize(settings.avatarSize, root);
  for (const footer of root.querySelectorAll(FOOTER)) paintFooter(footer, settings);
  paintCard(root, settings);
}

export function readSettings(ctx: PluginContext): IdentitySettings {
  return {
    displayName: str(ctx, "displayName", "").trim(),
    avatarUrl: parseAvatarUrl(str(ctx, "avatarUrl", "")),
    avatarSize: clampAvatarSize(num(ctx, "avatarSize", SIZE_DEFAULT)),
    applyToMenu: bool(ctx, "applyToMenu", true),
  };
}

function apply(): void {
  if (!started || painting || !active) return;
  painting = true;
  try {
    applyIdentity(document, active);
  } finally {
    painting = false;
  }
}

function schedule(): void {
  if (!started || raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    apply();
  });
}

function onMut(muts: MutationRecord[]): void {
  if (painting || !started) return;
  for (const mut of muts) {
    if (mut.type !== "attributes") {
      schedule();
      return;
    }
    const el = mut.target;
    if (el instanceof HTMLImageElement) {
      schedule();
      return;
    }
    if (el instanceof HTMLElement && (el.closest(FOOTER) || el.closest(CARD_AVATAR) || el.matches(CARD_NAME) || el.matches(PILL))) {
      schedule();
      return;
    }
  }
}

function bind(): void {
  treeObs?.disconnect();
  treeObs = new MutationObserver(onMut);
  treeObs.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["src", "srcset", "title"],
  });
}

globalThis.BetterGrokBot?.define("vpp-custom-sidebar-identity", (ctx: PluginContext) => {
  const refresh = (): void => {
    failed.clear();
    active = readSettings(ctx);
    started = true;
    apply();
  };
  started = true;
  bind();
  refresh();
  for (const key of ["displayName", "avatarUrl", "avatarSize", "applyToMenu"] as const) {
    ctx.settings.subscribe(key, refresh);
  }
  return {};
});
