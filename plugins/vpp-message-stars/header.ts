export const MORE_RE = /^(more|更多|conversation actions|对话操作|会话操作)$/i;
export const SHARE_RE = /^(share|share project|create share link)$/i;
export const SEARCH_RE = /^(search|find|find in (?:chat|conversation)|search (?:in |this )?(?:chat|conversation)|查找|搜索|搜索此对话|在对话中搜索)$/i;

export type HeaderButton = {
  label: string;
  skipped?: boolean;
};

export function controlLabel(el: Element): string {
  if (!(el instanceof HTMLElement)) return "";
  return (el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent || "").trim();
}

/**
 * Official 1.3.0 has no grok.com "Conversation Actions" More control.
 * Dock immediately left of the conversation search button (chat-search,
 * aria-label "Search this conversation"). If search is missing, fall back
 * to More, then Share, then the last native button.
 */
export function pickHeaderAnchor(buttons: readonly HeaderButton[]): number {
  const visible = buttons
    .map((button, index) => ({ button, index }))
    .filter(({ button }) => !button.skipped);
  if (!visible.length) return -1;
  const search = visible.find(({ button }) => SEARCH_RE.test(button.label));
  if (search) return search.index;
  const more = [...visible].reverse().find(({ button }) => MORE_RE.test(button.label));
  if (more) return more.index;
  const share = [...visible].reverse().find(({ button }) => SHARE_RE.test(button.label));
  if (share) return share.index;
  return visible[visible.length - 1]?.index ?? -1;
}

const OWN = "vpp-stars-toggle";
const SEARCH_SEL = "button.bgb-chat-search-button, button[aria-label='Search this conversation']";

export function headerBar(root: ParentNode): HTMLElement | null {
  return root.querySelector(".sand-chat-header__controls");
}

export function isSearchControl(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.classList.contains("bgb-chat-search-button")) return true;
  return SEARCH_RE.test(controlLabel(el));
}

export function headerAnchor(root: ParentNode): HTMLElement | null {
  const bar = headerBar(root);
  if (!bar) return null;
  const search = bar.querySelector<HTMLElement>(SEARCH_SEL);
  if (search && !search.classList.contains(OWN) && !search.closest(".vpp-stars-panel")) return search;
  const nodes = [...bar.querySelectorAll("button")].filter((el) => !el.classList.contains(OWN) && !el.closest(".vpp-stars-panel"));
  const labeled = nodes.find(isSearchControl);
  if (labeled) return labeled;
  const index = pickHeaderAnchor(nodes.map((el) => ({ label: controlLabel(el) })));
  return index >= 0 ? nodes[index] ?? null : null;
}
