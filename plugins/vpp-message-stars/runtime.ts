import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, observe, uniqueMenuTargets, visualMenuScope } from "../../sdk/dom.ts";
import { snapshotChats } from "../../sdk/chat-activity.ts";
import { controlLabel, headerAnchor, headerBar, MORE_RE } from "./header.ts";
import { clipSnippet, groupStars, type StarGroup, type StarredMessage, starsForConversation } from "./model.ts";
import { createStarStore, type StarStore } from "./store.ts";

export { pickHeaderAnchor, MORE_RE, SHARE_RE, SEARCH_RE, headerAnchor, headerBar, controlLabel, isSearchControl } from "./header.ts";
export { clipSnippet, groupStars, normalizeStars, starKey, starsForConversation } from "./model.ts";
export { createStarStore, STORAGE_KEY } from "./store.ts";

const NS = "http://www.w3.org/2000/svg";
const STAR_D = "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z";
const TRAY = ".sand-message-hover-actions";
const ROW = ".sand-transcript-row";
const PENDING_MS = 8000;
const HOVER_OPEN_MS = 120;
const HOVER_CLOSE_MS = 180;
const FLASH_MS = 1600;

export function starSvg(size = 16): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", STAR_D);
  svg.append(path);
  return svg;
}

export function currentConversationId(root: ParentNode = document, client?: unknown): string {
  const fromDom = snapshotChats(root).find((snap) => snap.current)?.id ?? "";
  if (fromDom) return fromDom;
  if (client && typeof client === "object") {
    const rec = client as { selection?: { readCurrentAgentId?: () => unknown } };
    const id = rec.selection?.readCurrentAgentId?.();
    if (typeof id === "string" && id.trim()) return id.trim();
  }
  return "";
}

export function currentConversationTitle(root: ParentNode, cid: string): string {
  const snap = snapshotChats(root).find((item) => item.id === cid);
  if (snap?.title) return snap.title;
  const doc = root instanceof Document ? root : document;
  return doc.querySelector(".sand-chat-header__name")?.textContent?.trim() || "";
}

export function rowOf(node: Element | null): HTMLElement | null {
  return node?.closest<HTMLElement>(ROW) ?? null;
}

export function messageIdOf(row: Element | null): string {
  if (!row) return "";
  const own = (row.getAttribute("data-entry-id") ?? "").trim();
  if (own) return own;
  const nested = (row.querySelector("[data-entry-id]")?.getAttribute("data-entry-id") ?? "").trim();
  if (nested) return nested;
  return (row.getAttribute("data-row-key") ?? "").trim();
}

export function roleOf(row: Element | null): "user" | "assistant" {
  return row?.getAttribute("data-role") === "user" ? "user" : "assistant";
}

export function rowSnippet(row: Element | null): string {
  if (!row) return "";
  const source = row.querySelector(".sand-message-prose") ?? row;
  const copy = source.cloneNode(true);
  if (!(copy instanceof HTMLElement)) return "";
  copy.querySelectorAll("button, [role='button'], time, .vpp-stamp, .vpp-stars-bubble, .sand-message-hover-actions").forEach((node) => node.remove());
  return clipSnippet(copy.textContent ?? "");
}

export function jumpToMessage(messageId: string, root: ParentNode = document): boolean {
  if (!messageId) return false;
  let row: HTMLElement | null = null;
  try {
    const id = CSS.escape(messageId);
    row = root.querySelector(`${ROW}[data-entry-id="${id}"]`) ?? root.querySelector(`${ROW}[data-row-key="${id}"]`);
  } catch {
    row = null;
  }
  if (!row) {
    row = [...root.querySelectorAll<HTMLElement>(ROW)].find((el) => messageIdOf(el) === messageId) ?? null;
  }
  if (!row) return false;
  row.scrollIntoView({ block: "center", behavior: "smooth" });
  row.classList.add("vpp-stars-flash");
  window.setTimeout(() => row?.classList.remove("vpp-stars-flash"), FLASH_MS);
  return true;
}

function finePointer(): boolean {
  try {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  } catch {
    return false;
  }
}

function signature(groups: readonly StarGroup[]): string {
  return groups
    .map((group) => `${group.conversationId}:${group.title}:${group.items.map((item) => `${item.messageId}:${item.snippet}`).join(",")}`)
    .join(";");
}

function leafIds(root: ParentNode): string[] {
  return [...root.querySelectorAll(ROW)].map(messageIdOf).filter(Boolean);
}

function paintBubble(btn: HTMLButtonElement, tray: HTMLElement, on: boolean, id: string, role: "user" | "assistant"): void {
  const sib = tray.querySelector<HTMLElement>(":scope .sand-message-hover-actions__button:not(.vpp-stars-bubble)");
  const extras = ["vpp-stars-bubble", "vpp-stars-on"];
  const tokens = sib
    ? [...sib.classList].filter((name) => !extras.includes(name))
    : ["sand-message-hover-actions__button"];
  btn.className = [...tokens, "vpp-stars-bubble", ...(on ? ["vpp-stars-on"] : [])].join(" ");
  btn.dataset.entryId = id;
  btn.dataset.role = role;
  const label = on ? "Unstar" : "Star";
  btn.setAttribute("aria-label", label);
  btn.title = label;
  btn.setAttribute("aria-pressed", on ? "true" : "false");
}

export interface StarsHost {
  root?: ParentNode;
  now?: () => number;
}

export function isMoreTrigger(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.classList.contains("vpp-stars-bubble") || el.classList.contains("vpp-stars-toggle") || el.classList.contains("vpp-stars-menu-item")) return false;
  if (!el.closest(TRAY)) return false;
  if (MORE_RE.test(controlLabel(el))) return true;
  const popup = el.getAttribute("aria-haspopup");
  if (popup === "menu" || popup === "true") return true;
  return Boolean(el.querySelector("[data-icon-name='dots-3-horizontal'], [data-icon-name='more']"));
}

export function isOpenMoreTrigger(el: Element | null): boolean {
  if (!isMoreTrigger(el)) return false;
  return el.getAttribute("aria-expanded") === "true" || el.getAttribute("data-state") === "open";
}

export function openMessageMoreTrigger(root: ParentNode): HTMLElement | null {
  for (const tray of root.querySelectorAll<HTMLElement>(TRAY)) {
    for (const btn of tray.querySelectorAll("button")) {
      if (isOpenMoreTrigger(btn)) return btn;
    }
  }
  return null;
}

export function messageMoreMenus(root: ParentNode): Element[] {
  return [...root.querySelectorAll("[data-component='menu-list'], [data-component='menu-popup-rows'], [role='menu']")];
}

export function isMessageMoreMenu(list: Element, trigger: Element | null = null): boolean {
  if (list.closest(".vpp-stars-menu-entry, .vpp-stars-panel, .vpp-export-formats, .vpp-export-menu-entry")) return false;
  if (list.closest("[data-component='menu-submenu-trigger']")) return false;
  if (list.querySelector(".vpp-export-menu-entry")) return false;
  if (!list.querySelector("[data-component='menu-row'], [role='menuitem']")) return false;
  if (list.closest(".sand-chat-header, .sand-agents-sidebar")) return false;
  if (document.querySelector('button[data-agent-id][aria-expanded="true"]')) return false;
  return trigger != null || Boolean(list.closest(TRAY));
}

function officialMenuRow(list: Element): HTMLElement | null {
  return [...list.querySelectorAll<HTMLElement>("[data-component='menu-row'], [role='menuitem']")].find(
    (el) => !el.closest(".vpp-stars-menu-entry") && !el.classList.contains("vpp-stars-menu-item"),
  ) ?? null;
}

const OFFICIAL_LEADING = "svg, i[data-icon-name], i.cursor-icon, [data-component='menu-item-left'], [data-component='item-leading']";

function replaceStarLeading(item: HTMLElement): void {
  let lead = item.querySelector<HTMLElement>(".vpp-stars-menu-leading");
  if (!lead) {
    const icon = item.querySelector<HTMLElement>(OFFICIAL_LEADING);
    if (icon) {
      icon.replaceChildren(starSvg(16));
      icon.classList.add("vpp-stars-menu-leading");
      icon.setAttribute("aria-hidden", "true");
      if (icon.hasAttribute("data-icon-name")) icon.setAttribute("data-icon-name", "star");
      icon.style.setProperty("--cursor-icon-content", '""');
      return;
    }
    lead = item.ownerDocument.createElement("span");
    lead.className = "vpp-stars-menu-leading";
    lead.setAttribute("aria-hidden", "true");
    item.prepend(lead);
  }
  lead.replaceChildren(starSvg(16));
}

/** Official More rows are div[role=menuitem], not buttons (buttons get a UA ring). */
function createOfficialMenuItem(doc: Document, sample: HTMLElement | null, extraClass: string): HTMLElement {
  const tag = sample?.tagName?.toLowerCase();
  const item = doc.createElement(tag && tag !== "button" && tag !== "a" ? tag : "div");
  if (sample) {
    item.className = sample.className;
    const component = sample.getAttribute("data-component");
    if (component) item.setAttribute("data-component", component);
  } else {
    item.setAttribute("data-component", "menu-row");
  }
  item.classList.add(extraClass);
  item.setAttribute("role", "menuitem");
  item.removeAttribute("id");
  item.removeAttribute("tabindex");
  item.removeAttribute("data-highlighted");
  item.removeAttribute("data-selected");
  item.removeAttribute("data-state");
  return item;
}

function paintStarMenuItem(item: HTMLElement, on: boolean, sample: HTMLElement | null, onToggle: () => void): void {
  const label = on ? "Unstar" : "Star";
  if (!item.querySelector("[data-component='menu-item-label'], [data-component='item-title'], .vpp-stars-menu-label") && sample?.querySelector("[data-component='menu-item-label'], [data-component='item-title']")) {
    const clone = sample.cloneNode(true) as HTMLElement;
    clone.removeAttribute("id");
    item.replaceChildren(...clone.childNodes);
  } else if (!item.querySelector(".vpp-stars-menu-label") && !item.querySelector("[data-component='menu-item-label'], [data-component='item-title']")) {
    if (!item.querySelector(".vpp-stars-menu-leading")) {
      item.replaceChildren();
      const lead = item.ownerDocument.createElement("span");
      lead.className = "vpp-stars-menu-leading";
      lead.setAttribute("aria-hidden", "true");
      const text = item.ownerDocument.createElement("span");
      text.className = "vpp-stars-menu-label";
      item.append(lead, text);
    }
  }
  item.setAttribute("role", "menuitem");
  item.setAttribute("aria-label", label);
  item.setAttribute("aria-pressed", on ? "true" : "false");
  item.classList.toggle("vpp-stars-on", on);
  const text = item.querySelector("[data-component='menu-item-label'], [data-component='item-title'], .vpp-stars-menu-label");
  if (text) text.textContent = label;
  else if (![...item.childNodes].some((node) => node instanceof Element)) item.textContent = label;
  replaceStarLeading(item);
  item.onpointerdown = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
  };
  item.onclick = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    onToggle();
  };
}

/** Inject or update the single Star row for this visual menu. */
export function injectStarMenuItem(list: Element, on: boolean, onToggle: () => void): HTMLElement | null {
  const scope = visualMenuScope(list);
  const entries = [...scope.querySelectorAll<HTMLElement>(".vpp-stars-menu-entry")];
  const loose = [...scope.querySelectorAll<HTMLElement>(".vpp-stars-menu-item")].filter((el) => !el.closest(".vpp-stars-menu-entry"));
  let entry = entries[0] ?? null;
  for (const extra of entries.slice(1)) extra.remove();
  for (const extra of loose) extra.remove();
  const doc = list.ownerDocument;
  if (!entry) {
    entry = doc.createElement("div");
    entry.className = "vpp-stars-menu-entry";
    entry.append(createOfficialMenuItem(doc, officialMenuRow(list), "vpp-stars-menu-item"));
  }
  if (entry.parentElement !== list) list.append(entry);
  let item = entry.querySelector<HTMLElement>(".vpp-stars-menu-item") ?? entry;
  if (item.tagName === "BUTTON" || item.tagName === "A") {
    const next = createOfficialMenuItem(doc, officialMenuRow(list), "vpp-stars-menu-item");
    item.replaceWith(next);
    item = next;
  }
  if (!item.classList.contains("vpp-stars-menu-item")) item.classList.add("vpp-stars-menu-item");
  paintStarMenuItem(item, on, officialMenuRow(list), onToggle);
  return entry;
}



/** Copy Search/Share button chrome so the header star matches official icon color and has no UA ring. */
function paintStarHeaderButton(btn: HTMLButtonElement, native: HTMLElement | null): void {
  if (native) {
    const extras = ["vpp-stars-toggle"];
    const tokens = String(native.className).split(/\s+/).filter((name) => {
      if (!name || extras.includes(name)) return false;
      if (name === "bgb-chat-search-button" || name.startsWith("vpp-") || name.startsWith("bgb-")) return false;
      return true;
    });
    btn.className = [...tokens, ...extras].join(" ");
    for (const name of ["data-sentiment", "data-size", "data-variant", "data-surface"] as const) {
      const value = native.getAttribute(name);
      if (value) btn.setAttribute(name, value);
    }
    const kitSrc = native.querySelector(".sand-kit-icon");
    if (kitSrc && !btn.querySelector(".sand-kit-icon")) {
      const kit = btn.ownerDocument.createElement("span");
      kit.setAttribute("aria-hidden", "true");
      kit.className = String(kitSrc.className);
      const kitSize = kitSrc.getAttribute("data-size");
      if (kitSize) kit.setAttribute("data-size", kitSize);
      const existing = btn.querySelector("svg") ?? starSvg();
      kit.append(existing);
      btn.replaceChildren(kit);
    }
  }
  if (!btn.querySelector("svg")) btn.append(starSvg());
  btn.setAttribute("aria-label", "Starred messages");
  btn.title = "Starred messages";
}

export function startMessageStars(ctx: PluginContext, host: StarsHost = {}) {
  const root = host.root ?? document;
  const store: StarStore = createStarStore(ctx.storage, () => schedule());
  let toggleBtn: HTMLButtonElement | null = null;
  let panel: HTMLElement | null = null;
  let listOpen = false;
  let hoverOpen = false;
  let hoverTimer = 0;
  let panelKey = "";
  let pending: { id: string; until: number } | null = null;
  let pendingTimer = 0;
  let stopped = false;

  const now = () => host.now?.() ?? performance.now();

  const listVisible = () => listOpen || hoverOpen;

  const clearHoverTimer = () => {
    if (hoverTimer) window.clearTimeout(hoverTimer);
    hoverTimer = 0;
  };

  const overStarChrome = (node: EventTarget | null) =>
    node instanceof Node && !!(toggleBtn?.contains(node) || panel?.contains(node));

  const closePanel = () => {
    panel?.remove();
    panel = null;
    panelKey = "";
    toggleBtn?.classList.remove("vpp-stars-open");
    toggleBtn?.setAttribute("aria-expanded", "false");
  };

  const hideList = () => {
    listOpen = false;
    hoverOpen = false;
    clearHoverTimer();
    closePanel();
  };

  const wantHoverOpen = () => {
    if (!finePointer()) return;
    clearHoverTimer();
    hoverTimer = window.setTimeout(() => {
      hoverTimer = 0;
      hoverOpen = true;
      schedule();
    }, HOVER_OPEN_MS);
  };

  const wantHoverClose = () => {
    if (listOpen) return;
    clearHoverTimer();
    hoverTimer = window.setTimeout(() => {
      hoverTimer = 0;
      hoverOpen = false;
      closePanel();
    }, HOVER_CLOSE_MS);
  };

  const capture = (cid: string, row: Element | null, id: string, hint?: Partial<StarredMessage>): StarredMessage => ({
    conversationId: cid,
    messageId: id,
    role: hint?.role ?? roleOf(row),
    snippet: clipSnippet(hint?.snippet || "") || rowSnippet(row) || "Starred",
    conversationTitle: currentConversationTitle(root, cid) || hint?.conversationTitle || undefined,
    starredAt: Date.now(),
  });

  const toggleStar = (cid: string, id: string, row: Element | null, hint?: Partial<StarredMessage>) => {
    if (!cid || !id) return;
    if (store.hasStar(cid, id)) store.dropStar(cid, id);
    else store.putStar(capture(cid, row, id, hint));
  };

  const clearPending = () => {
    pending = null;
    if (pendingTimer) window.clearInterval(pendingTimer);
    pendingTimer = 0;
  };

  const settlePending = () => {
    if (!pending) return;
    if (now() > pending.until) {
      clearPending();
      return;
    }
    if (jumpToMessage(pending.id, root)) clearPending();
  };

  const armPending = (messageId: string) => {
    pending = { id: messageId, until: now() + PENDING_MS };
    if (pendingTimer) window.clearInterval(pendingTimer);
    pendingTimer = window.setInterval(settlePending, 200);
    settlePending();
  };

  const openStar = (star: StarredMessage) => {
    hideList();
    if (!jumpToMessage(star.messageId, root)) armPending(star.messageId);
  };

  const cidOf = () => currentConversationId(root, ctx.app.client);

  const onBubbleClick = (ev: MouseEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    const btn = ev.currentTarget;
    if (!(btn instanceof HTMLElement)) return;
    const id = btn.dataset.entryId || "";
    const cid = cidOf();
    const tray = btn.closest(TRAY);
    toggleStar(cid, id, rowOf(tray) ?? rowOf(btn), { role: btn.dataset.role === "user" ? "user" : "assistant" });
  };

  const makeBubble = (): HTMLButtonElement => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sand-message-hover-actions__button vpp-stars-bubble";
    btn.append(starSvg());
    btn.addEventListener("click", onBubbleClick);
    return btn;
  };

  let armedMore: HTMLElement | null = null;

  const paintMenus = () => {
    if (!bool(ctx, "starInMoreMenu", true)) {
      for (const el of (root instanceof Document ? root : document).querySelectorAll(".vpp-stars-menu-entry")) el.remove();
      return;
    }
    const scope: ParentNode = root instanceof Document || root instanceof Element ? root : document;
    const open = openMessageMoreTrigger(scope) ?? (armedMore && scope.contains(armedMore) ? armedMore : null);
    const trays = [...scope.querySelectorAll<HTMLElement>(TRAY)];
    const trigger = open ?? (trays.length === 1 ? [...trays[0].querySelectorAll("button")].find(isMoreTrigger) ?? null : null);
    const row = rowOf(trigger) ?? (trays.length === 1 ? rowOf(trays[0]) : null);
    const id = messageIdOf(row);
    const cid = cidOf();
    const lists = uniqueMenuTargets(messageMoreMenus(scope).filter((list) => isMessageMoreMenu(list, trigger)));
    if (!trigger && !lists.length) {
      for (const el of scope.querySelectorAll(".vpp-stars-menu-entry, .vpp-stars-menu-item")) el.remove();
      return;
    }
    if (!cid || !id || !lists.length) return;
    const on = store.hasStar(cid, id);
    const kept = new Set<Element>();
    for (const list of lists) {
      const entry = injectStarMenuItem(list, on, () => toggleStar(cid, id, row, { role: roleOf(row) }));
      if (entry) kept.add(entry);
    }
    for (const el of scope.querySelectorAll(".vpp-stars-menu-entry")) {
      if (!kept.has(el)) el.remove();
    }
  };

  const paintBubbles = () => {
    if (bool(ctx, "starInMoreMenu", true)) {
      for (const btn of root.querySelectorAll(".vpp-stars-bubble")) btn.remove();
      return;
    }
    const cid = cidOf();
    const keep = new Set<HTMLElement>();
    for (const tray of root.querySelectorAll<HTMLElement>(TRAY)) {
      const row = rowOf(tray);
      const id = messageIdOf(row);
      if (!cid || !id) continue;
      let btn = tray.querySelector<HTMLButtonElement>(":scope .vpp-stars-bubble");
      if (!btn) {
        btn = makeBubble();
        tray.append(btn);
      } else if (tray.lastElementChild !== btn) {
        tray.append(btn);
      }
      paintBubble(btn, tray, store.hasStar(cid, id), id, roleOf(row));
      keep.add(btn);
    }
    for (const btn of root.querySelectorAll<HTMLButtonElement>(".vpp-stars-bubble")) {
      if (!keep.has(btn)) btn.remove();
    }
  };

  const appendList = (container: HTMLElement, groups: readonly StarGroup[]) => {
    const head = document.createElement("div");
    head.className = "vpp-stars-head";
    const mark = document.createElement("span");
    mark.className = "vpp-stars-mark";
    mark.append(starSvg());
    head.append(mark, document.createTextNode("Starred"));
    const body = document.createElement("div");
    body.className = "vpp-stars-body";
    for (const group of groups) {
      for (const star of group.items) {
        const row = document.createElement("div");
        row.className = "vpp-stars-row";
        const jump = document.createElement("button");
        jump.type = "button";
        jump.className = "vpp-stars-jump";
        const role = document.createElement("span");
        role.className = "vpp-stars-role";
        role.textContent = star.role === "user" ? "You" : "Grok";
        const snip = document.createElement("span");
        snip.className = "vpp-stars-snip";
        snip.textContent = star.snippet;
        jump.append(role, snip);
        jump.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          openStar(star);
        });
        const unstar = document.createElement("button");
        unstar.type = "button";
        unstar.className = "vpp-stars-unstar";
        unstar.setAttribute("aria-label", "Unstar");
        unstar.title = "Unstar";
        unstar.append(starSvg(14));
        unstar.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          store.dropStar(star.conversationId, star.messageId);
        });
        row.append(jump, unstar);
        body.append(row);
      }
    }
    if (!groups.length) {
      const empty = document.createElement("div");
      empty.className = "vpp-stars-sub";
      empty.textContent = "No starred messages in this chat";
      body.append(empty);
    }
    container.append(head, body);
  };

  const placeOpenPanel = (anchor: DOMRect) => {
    if (!panel) return;
    const width = panel.offsetWidth || 288;
    const height = panel.offsetHeight || 160;
    let left = anchor.right - width;
    let top = anchor.bottom + 6;
    if (top + height > window.innerHeight - 8) top = Math.max(8, anchor.top - height - 6);
    const maxH = Math.max(120, window.innerHeight - top - 8);
    panel.style.maxHeight = `${Math.round(Math.min(maxH, window.innerHeight - 16))}px`;
    panel.style.left = `${Math.round(Math.max(8, Math.min(left, window.innerWidth - width - 8)))}px`;
    panel.style.top = `${Math.round(Math.max(8, top))}px`;
  };

  const ensureToggle = () => {
    if (toggleBtn) return toggleBtn;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "vpp-stars-toggle";
    btn.setAttribute("aria-label", "Starred messages");
    btn.title = "Starred messages";
    btn.setAttribute("aria-expanded", "false");
    btn.append(starSvg());
    btn.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    btn.addEventListener("pointerenter", wantHoverOpen);
    btn.addEventListener("pointerleave", (ev: PointerEvent) => {
      if (overStarChrome(ev.relatedTarget)) return;
      wantHoverClose();
    });
    btn.addEventListener("focusin", wantHoverOpen);
    btn.addEventListener("focusout", (ev: FocusEvent) => {
      if (overStarChrome(ev.relatedTarget)) return;
      wantHoverClose();
    });
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      listOpen = !listOpen;
      hoverOpen = listOpen;
      clearHoverTimer();
      if (!listOpen) closePanel();
      schedule();
    });
    toggleBtn = btn;
    return btn;
  };

  const paintRail = () => {
    if (!bool(ctx, "showInHeader", true)) {
      hideList();
      toggleBtn?.remove();
      toggleBtn = null;
      return;
    }
    const bar = headerBar(root);
    const dock = headerAnchor(root);
    if (!bar) {
      hideList();
      toggleBtn?.remove();
      toggleBtn = null;
      return;
    }
    const btn = ensureToggle();
    paintStarHeaderButton(btn, dock);
    if (dock) {
      const box = dock.getBoundingClientRect();
      if (box.width >= 16 && box.height >= 16) {
        btn.style.width = `${Math.round(box.width)}px`;
        btn.style.height = `${Math.round(box.height)}px`;
      }
      if (btn.parentElement !== dock.parentElement || btn.nextElementSibling !== dock) dock.before(btn);
    } else if (btn.parentElement !== bar) {
      bar.append(btn);
    }
    const cid = cidOf();
    const mine = starsForConversation(store.stars(), cid);
    btn.classList.toggle("vpp-stars-here", mine.length > 0);
    if (!listVisible()) {
      closePanel();
      return;
    }
    const titles = cid ? { [cid]: currentConversationTitle(root, cid) } : {};
    const groups = groupStars(mine, cid, leafIds(root), titles, null);
    const key = signature(groups);
    if (!panel || panelKey !== key) {
      panel?.remove();
      const next = document.createElement("div");
      next.className = "vpp-stars-panel";
      next.setAttribute("role", "dialog");
      next.setAttribute("aria-label", "Starred messages");
      appendList(next, groups);
      next.addEventListener("pointerenter", () => {
        if (!finePointer()) return;
        clearHoverTimer();
        hoverOpen = true;
      });
      next.addEventListener("pointerleave", (ev: PointerEvent) => {
        if (overStarChrome(ev.relatedTarget)) return;
        wantHoverClose();
      });
      const mount = root instanceof Element ? root : document.body;
      mount.append(next);
      panel = next;
      panelKey = key;
    }
    const anchor = btn.getBoundingClientRect();
    if (anchor.width > 1) placeOpenPanel(anchor);
    btn.classList.add("vpp-stars-open");
    btn.setAttribute("aria-expanded", "true");
  };

  const paintAll = () => {
    if (stopped) return;
    paintBubbles();
    paintMenus();
    paintRail();
    settlePending();
  };

  const schedule = () => {
    if (stopped) return;
    paintAll();
  };

  const onPointerDown = (ev: PointerEvent) => {
    const { target } = ev;
    if (target instanceof Element) {
      const btn = target.closest("button");
      if (btn && isMoreTrigger(btn)) armedMore = btn;
    }
    if (!listVisible()) return;
    if (!(target instanceof Node)) return;
    if (panel?.contains(target) || toggleBtn?.contains(target)) return;
    hideList();
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key !== "Escape" || !listVisible()) return;
    ev.preventDefault();
    hideList();
  };

  const listenTarget = root instanceof Element ? root : document;
  listenTarget.addEventListener("pointerdown", onPointerDown, true);
  listenTarget.addEventListener("pointerover", schedule, true);
  listenTarget.addEventListener("focusin", schedule, true);
  listenTarget.addEventListener("keydown", onKeyDown, true);
  const unobserve = observe(root instanceof Node ? root : document.documentElement, schedule);
  const unsubSetting = ctx.settings.subscribe("showInHeader", schedule);
  const unsubMoreSetting = ctx.settings.subscribe("starInMoreMenu", schedule);
  const unsubClient = ctx.app.onClient(schedule);
  schedule();

  return {
    stop() {
      stopped = true;
      hideList();
      clearPending();
      unsubSetting();
      unsubMoreSetting();
      unsubClient();
      unobserve();
      listenTarget.removeEventListener("pointerdown", onPointerDown, true);
      listenTarget.removeEventListener("pointerover", schedule, true);
      listenTarget.removeEventListener("focusin", schedule, true);
      listenTarget.removeEventListener("keydown", onKeyDown, true);
      toggleBtn?.remove();
      toggleBtn = null;
      panel?.remove();
      panel = null;
      const scope = root instanceof Document ? root : document;
      for (const el of scope.querySelectorAll(
        ".vpp-stars-toggle, .vpp-stars-panel, .vpp-stars-bubble, .vpp-stars-menu-entry, .vpp-stars-menu-item",
      )) {
        el.remove();
      }
      store.stop();
    },
    store,
    paint: schedule,
  };
}

globalThis.BetterGrokBot?.define("vpp-message-stars", (ctx: PluginContext) => {
  const session = startMessageStars(ctx);
  return { stop: () => session.stop() };
});
