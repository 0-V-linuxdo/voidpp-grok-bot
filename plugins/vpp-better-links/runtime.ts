import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, mountStyle, observe } from "../../sdk/dom.ts";

export const DEFAULT_LINK = "#4a9eff";
export const DEFAULT_VISITED = "#9b59b6";

export const DOMAIN_RE =
  /(?<![a-zA-Z0-9@/:.#])(?:www\.)?[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.(?:com|org|net|io|dev|app|co|ai|gov|edu|me|xyz|gg|tv|cc|so|is|info|tech|pro|site|store|cloud|online|icu|top|be|ly|sh|to|fm|am|us|uk|ca|de|fr|es|it|nl|jp|cn|ru|br|au|in|eu)(?:\/[^\s<>"'`)\]},]*)?/g;

const SKIP = "a,code,pre,[data-streamdown='code-block'],.vpp-stamp,.vpp-export,.vpp-sf,.vpp-export-formats";
const MESSAGE_SCOPE = ".sand-message-prose,.sand-transcript-row";

export type LinkSegment =
  | { type: "text"; value: string }
  | { type: "link"; value: string; href: string };

export function isValidHex(c: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(c);
}

export function resolvedHex(value: unknown, fallback: string): string {
  return typeof value === "string" && isValidHex(value) ? value : fallback;
}

export function splitDomains(text: string): LinkSegment[] {
  const out: LinkSegment[] = [];
  DOMAIN_RE.lastIndex = 0;
  if (!DOMAIN_RE.test(text)) return [{ type: "text", value: text }];
  DOMAIN_RE.lastIndex = 0;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = DOMAIN_RE.exec(text)) != null) {
    if (m.index > last) out.push({ type: "text", value: text.slice(last, m.index) });
    const raw = m[0];
    out.push({ type: "link", value: raw, href: raw.startsWith("http") ? raw : `https://${raw}` });
    last = m.index + raw.length;
  }
  if (last < text.length) out.push({ type: "text", value: text.slice(last) });
  return out;
}

export function linksCss(linkColor: string, enableVisited: boolean, visitedColor: string): string {
  const link = resolvedHex(linkColor, DEFAULT_LINK);
  let css = `.vpp-colored-link{color:${link}!important;text-decoration-color:${link}!important}`;
  if (enableVisited) {
    const visited = resolvedHex(visitedColor, DEFAULT_VISITED);
    css += `.vpp-colored-link:visited{color:${visited}!important;text-decoration-color:${visited}!important}`;
  }
  return css;
}

export function colorizeLinks(root: ParentNode): number {
  let count = 0;
  for (const anchor of root.querySelectorAll<HTMLAnchorElement>(".sand-message-prose a[href], .sand-transcript-row a[href]")) {
    if (anchor.closest("code,pre,[data-streamdown='code-block']")) continue;
    if (!anchor.classList.contains("vpp-colored-link")) {
      anchor.classList.add("vpp-colored-link");
      count += 1;
    }
  }
  return count;
}

export function linkify(root: ParentNode): number {
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const p = (node as Text).parentElement;
      if (!p) return NodeFilter.FILTER_REJECT;
      if (p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
      if (!p.closest(MESSAGE_SCOPE)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  let count = 0;
  for (const node of nodes) {
    const text = node.nodeValue ?? "";
    const parts = splitDomains(text);
    if (parts.length === 1 && parts[0]?.type === "text") continue;
    const frag = document.createDocumentFragment();
    for (const part of parts) {
      if (part.type === "text") {
        frag.append(part.value);
        continue;
      }
      const a = doc.createElement("a");
      a.className = "vpp-colored-link vpp-link";
      a.href = part.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = part.value;
      frag.append(a);
      count += 1;
    }
    node.replaceWith(frag);
  }
  return count;
}

globalThis.BetterGrokBot?.define("vpp-better-links", (ctx: PluginContext) => {
  mountStyle(ctx, ["linkColor", "enableVisitedColor", "visitedColor"], () =>
    linksCss(ctx.settings.get("linkColor"), bool(ctx, "enableVisitedColor", false), ctx.settings.get("visitedColor")),
  );
  const paint = () => {
    if (bool(ctx, "linkifyDomains", true)) linkify(document.documentElement);
    colorizeLinks(document.documentElement);
  };
  observe(document.documentElement, paint);
  ctx.settings.subscribe("linkifyDomains", paint);
  return {};
});
