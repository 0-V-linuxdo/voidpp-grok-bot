import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, observe, paintNativeHeaderIcon, CURSOR_ICONS, uniqueMenuTargets, visualMenuScope } from "../../sdk/dom.ts";

export type Format = "json" | "md" | "txt" | "html";

export const FORMATS: { fmt: Format; label: string }[] = [
  { fmt: "json", label: "JSON" },
  { fmt: "md", label: "Markdown" },
  { fmt: "txt", label: "Plain Text" },
  { fmt: "html", label: "HTML" },
];

export type ExportMessage = {
  id?: string;
  sender: string;
  message?: string;
  query?: string;
  createTime?: string;
  model?: string;
  thinkingTrace?: string;
  webSearchResults?: { title?: string; url?: string }[];
  generatedImageUrls?: string[];
  fileAttachments?: unknown[];
};

const FILENAME_ILLEGAL = /[<>:"/\\|?*\x00-\x1f]/g;
const WHITESPACE_RUN = /\s+/g;

export function sanitizeFilename(title: string, fallback = "chat"): string {
  return title.replaceAll(FILENAME_ILLEGAL, "").trim().replaceAll(WHITESPACE_RUN, "-") || fallback;
}

export function escapeHtml(s: string, quotes = false): string {
  const base = s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return quotes ? base.replaceAll('"', "&quot;") : base;
}

export function safeUrl(url: string): string | null {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:" || protocol === "mailto:" ? url : null;
  } catch {
    return null;
  }
}

export function formatTs(ts?: string): string {
  return ts ? new Date(ts).toLocaleString() : "";
}

export function senderLabel(s: string): string {
  return s.toLowerCase() === "human" ? "You" : "Grok";
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isoTime(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return new Date(value).toISOString();
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) return new Date(value).toISOString();
  return undefined;
}

function urlsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const urls: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item) urls.push(item);
    else if (item && typeof item === "object" && "url" in item && typeof (item as { url: unknown }).url === "string") {
      urls.push((item as { url: string }).url);
    }
  }
  return urls;
}

function searchResultsOf(value: unknown): { title?: string; url?: string }[] {
  if (!Array.isArray(value)) return [];
  const out: { title?: string; url?: string }[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const rec = item as { title?: unknown; url?: unknown };
    const url = optionalString(rec.url);
    const title = optionalString(rec.title);
    if (url || title) out.push({ title, url });
  }
  return out;
}

function thinkingOf(record: Record<string, unknown>): string | undefined {
  for (const key of ["thinkingTrace", "thinking", "thinkingText", "reasoning"]) {
    const value = optionalString(record[key]);
    if (value) return value;
  }
  return undefined;
}

function modelOf(record: Record<string, unknown>): string | undefined {
  return optionalString(record.model) ?? optionalString(record.modelName) ?? optionalString(record.modelSlug);
}

function imagesFromCards(message: Record<string, unknown> | undefined): string[] {
  const items = message && typeof message.cards === "object" && message.cards !== null
    ? (message.cards as { items?: unknown }).items
    : undefined;
  if (!Array.isArray(items)) return [];
  const urls: string[] = [];
  for (const item of items) {
    const card = item && typeof item === "object" && "card" in item ? (item as { card: unknown }).card : item;
    if (!card || typeof card !== "object") continue;
    const rec = card as Record<string, unknown>;
    urls.push(...urlsOf(rec.urls ?? rec.images ?? rec.generatedImageUrls ?? rec.src));
    if (typeof rec.url === "string") urls.push(rec.url);
  }
  return urls;
}

export function entryToMessage(raw: unknown): ExportMessage | null {
  if (typeof raw !== "object" || raw === null) return null;
  const entry = raw as Record<string, unknown>;
  const kind = entry.kind;

  if (kind === "user-attachment") {
    const name = optionalString(entry.file_name) ?? optionalString(entry.fileName);
    return {
      id: optionalString(entry.id),
      sender: "human",
      createTime: isoTime(entry.timestampMs),
      fileAttachments: name ? [{ name }] : [{ ...entry }],
    };
  }

  if (kind === "send-message") {
    const message = entry.message && typeof entry.message === "object" ? (entry.message as Record<string, unknown>) : undefined;
    const type = optionalString(message?.type);
    if (type && type !== "text") return null;
    const text = optionalString(message?.content) ?? optionalString(entry.content);
    const images = [
      ...urlsOf(entry.generatedImageUrls),
      ...urlsOf(message?.generatedImageUrls),
      ...imagesFromCards(message),
    ];
    const searches = [
      ...searchResultsOf(entry.webSearchResults),
      ...searchResultsOf(message?.webSearchResults),
    ];
    if (!text && images.length === 0 && searches.length === 0) return null;
    return {
      id: optionalString(entry.id),
      sender: "assistant",
      message: text,
      createTime: isoTime(entry.timestampMs),
      model: modelOf(entry),
      thinkingTrace: thinkingOf(entry) ?? thinkingOf(message ?? {}),
      generatedImageUrls: images.length ? images : undefined,
      webSearchResults: searches.length ? searches : undefined,
    };
  }

  if (kind === "message") {
    const role = optionalString(entry.role) ?? "";
    const sender = entry.fromUser != null || role === "user" ? "human" : "assistant";
    const text = optionalString(entry.content) ?? optionalString(entry.query);
    const images = urlsOf(entry.generatedImageUrls);
    const searches = searchResultsOf(entry.webSearchResults);
    const attachments = Array.isArray(entry.fileAttachments) ? entry.fileAttachments : undefined;
    if (!text && images.length === 0 && searches.length === 0 && !attachments?.length && !thinkingOf(entry)) return null;
    return {
      id: optionalString(entry.id),
      sender,
      message: sender === "assistant" ? text : undefined,
      query: sender === "human" ? text : undefined,
      createTime: isoTime(entry.timestampMs),
      model: modelOf(entry),
      thinkingTrace: thinkingOf(entry),
      generatedImageUrls: images.length ? images : undefined,
      webSearchResults: searches.length ? searches : undefined,
      fileAttachments: attachments,
    };
  }

  return null;
}

export function messagesFromEntries(entries: readonly unknown[]): ExportMessage[] {
  const out: ExportMessage[] = [];
  for (const entry of entries) {
    const message = entryToMessage(entry);
    if (message) out.push(message);
  }
  return out;
}

export function messagesFromDom(root: ParentNode): ExportMessage[] {
  const out: ExportMessage[] = [];
  for (const row of root.querySelectorAll(".sand-transcript-row")) {
    const copy = (row.querySelector(".sand-message-prose") ?? row).cloneNode(true) as Element;
    for (const noise of copy.querySelectorAll(".vpp-stamp, time.sand-row-timestamp, .sand-row-timestamp, .vpp-export, .vpp-export-formats")) {
      noise.remove();
    }
    const text = (copy.textContent ?? "").trim();
    if (!text) continue;
    const user = row.getAttribute("data-role") === "user";
    const time = row.querySelector("time[datetime]")?.getAttribute("datetime") ?? undefined;
    out.push({
      sender: user ? "human" : "assistant",
      message: user ? undefined : text,
      query: user ? text : undefined,
      createTime: isoTime(time),
    });
  }
  return out;
}

export function toMarkdown(title: string, messages: ExportMessage[]): string {
  const lines: string[] = [`# ${title}`, ""];
  for (const m of messages) {
    const ts = formatTs(m.createTime);
    lines.push(`## ${senderLabel(m.sender)}${ts ? ` — ${ts}` : ""}${m.model ? ` (${m.model})` : ""}`, "");
    if (m.thinkingTrace) lines.push("<details><summary>Thinking</summary>", "", m.thinkingTrace, "", "</details>", "");
    const mdText = m.query || m.message;
    if (mdText) lines.push(mdText, "");
    if (m.generatedImageUrls?.length) {
      for (const url of m.generatedImageUrls) lines.push(`![image](${url})`);
      lines.push("");
    }
    if (m.webSearchResults?.length) {
      lines.push("**Web search results:**", "");
      for (const r of m.webSearchResults) {
        if (r.url) lines.push(`- [${r.title ?? r.url}](${r.url})`);
      }
      lines.push("");
    }
    lines.push("---", "");
  }
  return lines.join("\n");
}

export function toPlainText(title: string, messages: ExportMessage[]): string {
  const lines: string[] = [title, "=".repeat(title.length), ""];
  for (const m of messages) {
    const ts = formatTs(m.createTime);
    lines.push(`[${senderLabel(m.sender)}]${ts ? ` ${ts}` : ""}${m.model ? ` (${m.model})` : ""}`, "");
    if (m.thinkingTrace) lines.push("[Thinking]", m.thinkingTrace, "");
    const txt = m.query || m.message;
    if (txt) lines.push(txt, "");
    if (m.generatedImageUrls?.length) {
      for (const url of m.generatedImageUrls) lines.push(`  ${url}`);
      lines.push("");
    }
    if (m.webSearchResults?.length) {
      for (const r of m.webSearchResults) {
        if (r.url) lines.push(`  ${r.title ?? ""} - ${r.url}`);
      }
      lines.push("");
    }
    lines.push("-".repeat(40), "");
  }
  return lines.join("\n");
}

const HTML_HEAD = [
  "<!DOCTYPE html><html><head><meta charset=\"utf-8\">",
  "<style>",
  "body{font-family:system-ui,sans-serif;max-width:50rem;margin:2rem auto;padding:0 1rem;background:#0d0d0d;color:#e0e0e0}",
  ".m{margin:1.5rem 0;padding:1rem;border-radius:.5rem;border:1px solid #222}",
  ".h{background:#1a1a2e}.g{background:#111}",
  ".s{font-weight:600;margin-bottom:.5rem;color:#aaa}.t{font-size:.8rem;color:#666}",
  ".th{margin:.5rem 0;padding:.5rem;background:#1a1a1a;border-left:3px solid #444;font-size:.9rem;color:#999}",
  "a{color:#6ea8fe}",
  "</style></head><body>",
].join("\n");

export function toHtml(title: string, messages: ExportMessage[]): string {
  const p: string[] = [HTML_HEAD, `<h1>${escapeHtml(title)}</h1>`];
  for (const m of messages) {
    const cls = m.sender.toLowerCase() === "human" ? "h" : "g";
    const ts = formatTs(m.createTime);
    p.push(`<div class="m ${cls}"><div class="s">${senderLabel(m.sender)} <span class="t">${ts ? escapeHtml(ts) : ""}${m.model ? ` · ${escapeHtml(m.model)}` : ""}</span></div>`);
    if (m.thinkingTrace) p.push(`<details><summary>Thinking</summary><div class="th">${escapeHtml(m.thinkingTrace)}</div></details>`);
    const text = m.query || m.message;
    if (text) p.push(`<div>${escapeHtml(text).replaceAll("\n", "<br>")}</div>`);
    if (m.generatedImageUrls?.length) {
      for (const url of m.generatedImageUrls) {
        const safe = safeUrl(url);
        if (safe) p.push(`<img src="${escapeHtml(safe, true)}" style="max-width:100%;margin:.5rem 0">`);
      }
    }
    if (m.webSearchResults?.length) {
      p.push("<ul>");
      for (const r of m.webSearchResults) {
        if (!r.url) continue;
        const safe = safeUrl(r.url);
        if (safe) p.push(`<li><a href="${escapeHtml(safe, true)}" rel="noopener noreferrer">${escapeHtml(r.title ?? safe)}</a></li>`);
        else p.push(`<li>${escapeHtml(r.title ?? r.url)}</li>`);
      }
      p.push("</ul>");
    }
    p.push("</div>");
  }
  p.push("</body></html>");
  return p.join("\n");
}

export function renderExport(
  format: Format,
  title: string,
  conversationId: string,
  messages: ExportMessage[],
  now: Date = new Date(),
): { content: string; mime: string; filename: string } {
  const filename = `${sanitizeFilename(title, "chat")}.${format}`;
  switch (format) {
    case "json":
      return {
        content: JSON.stringify({ conversationId, title, exportedAt: now.toISOString(), messages }, null, 2),
        mime: "application/json",
        filename,
      };
    case "md":
      return { content: toMarkdown(title, messages), mime: "text/markdown", filename };
    case "txt":
      return { content: toPlainText(title, messages), mime: "text/plain", filename };
    case "html":
      return { content: toHtml(title, messages), mime: "text/html", filename };
  }
}

export function isStreamingEntry(raw: unknown): boolean {
  return typeof raw === "object" && raw !== null && (raw as { isStreaming?: unknown }).isStreaming === true;
}

export type TranscriptSnapshot = {
  entries: readonly unknown[];
  loadState?: string;
  isShowingRestoredTranscript?: boolean;
  hasOlder?: boolean;
  isLoadingOlder?: boolean;
  olderFailure?: unknown;
  failure?: unknown;
};

export type TranscriptStore = {
  get(): TranscriptSnapshot;
  subscribe(listener: () => void): () => void;
};

export type HistoryActions = {
  loadOlder(): Promise<void>;
  retry?: () => void;
};

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function loadAllHistory(store: TranscriptStore, actions: HistoryActions, opts: { maxPages?: number; deadlineMs?: number; now?: () => number; wait?: (ms: number) => Promise<void> } = {}): Promise<TranscriptSnapshot> {
  const maxPages = opts.maxPages ?? 50;
  const deadline = (opts.now ?? Date.now)() + (opts.deadlineMs ?? 15_000);
  const wait = opts.wait ?? sleep;
  const now = opts.now ?? Date.now;
  let pages = 0;
  while (now() < deadline) {
    const snap = store.get();
    if (snap.loadState === "failed") {
      try {
        actions.retry?.();
      } catch {
        return snap;
      }
      await wait(50);
      continue;
    }
    if (snap.loadState && snap.loadState !== "ready") {
      await wait(50);
      continue;
    }
    if (snap.isShowingRestoredTranscript || snap.isLoadingOlder) {
      await wait(50);
      continue;
    }
    if (!snap.hasOlder) return snap;
    if (pages >= maxPages) return snap;
    const first = entryId(snap.entries[0]);
    pages += 1;
    await actions.loadOlder();
    const after = store.get();
    if (after.hasOlder && entryId(after.entries[0]) === first) return after;
  }
  return store.get();
}

function entryId(raw: unknown): string | undefined {
  return typeof raw === "object" && raw !== null && typeof (raw as { id?: unknown }).id === "string"
    ? (raw as { id: string }).id
    : undefined;
}

type Selection = {
  readCurrentAgentId?: () => unknown;
  readCurrentSessionId?: () => unknown;
};

type RosterSnapshot = {
  agentsById?: { get?(id: string): { name?: unknown; sessionId?: unknown; currentSessionId?: unknown } | undefined };
  agents?: { rows?: { id?: unknown; name?: unknown }[] };
};

export function chatTargetFromClient(client: unknown, agentId?: string): { agentId: string; sessionId: unknown; title: string } | null {
  if (typeof client !== "object" || client === null) return null;
  const rec = client as { selection?: Selection; roster?: { snapshots?: { get?: () => RosterSnapshot } } };
  const currentId = rec.selection?.readCurrentAgentId?.();
  const id = agentId || (typeof currentId === "string" && currentId ? currentId : "");
  if (!id) return null;
  const currentSession = rec.selection?.readCurrentSessionId?.();
  const roster = rec.roster?.snapshots?.get?.();
  const agent = roster?.agentsById?.get?.(id);
  const row = roster?.agents?.rows?.find((r) => r.id === id);
  const title = optionalString(agent?.name) ?? optionalString(row?.name) ?? "Untitled Chat";
  const sessionId = typeof currentId === "string" && currentId === id && currentSession !== undefined
    ? currentSession
    : agent?.sessionId ?? agent?.currentSessionId ?? "";
  return { agentId: id, sessionId, title };
}

export function transcriptSource(client: unknown, agentId: string, sessionId: unknown): { store: TranscriptStore; actions: HistoryActions } | null {
  if (typeof client !== "object" || client === null || !("transcript" in client)) return null;
  const transcript = (client as { transcript: unknown }).transcript;
  if (typeof transcript !== "object" || transcript === null) return null;
  const api = transcript as {
    snapshotsFor?: (id: string, opts: { sessionId: unknown }) => unknown;
    loadOlder?: (id: string, opts: { sessionId: unknown }) => Promise<void>;
    load?: (id: string, opts: { sessionId: unknown }) => void;
    retain?: (id: string, opts: { sessionId: unknown }) => void;
  };
  if (typeof api.snapshotsFor !== "function") return null;
  try {
    api.retain?.(agentId, { sessionId });
  } catch {
    /* retain is optional */
  }
  const store = api.snapshotsFor(agentId, { sessionId });
  if (typeof store !== "object" || store === null || !("get" in store) || typeof store.get !== "function") return null;
  return {
    store: store as TranscriptStore,
    actions: {
      loadOlder: typeof api.loadOlder === "function" ? () => api.loadOlder!(agentId, { sessionId }) : async () => {},
      retry: typeof api.load === "function" ? () => api.load!(agentId, { sessionId }) : undefined,
    },
  };
}

export function downloadBlob(content: string, mime: string, filename: string, doc: Document = document): void {
  const blob = new Blob([content], { type: mime });
  const a = doc.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  doc.body?.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

export function isRootAgentMenu(list: Element): boolean {
  if (list.closest(".vpp-export-formats, .vpp-export-menu-entry")) return false;
  if (list.closest('[data-component="menu-submenu-trigger"]')) return false;
  const positioner = list.closest('[data-component="menu-positioner"]');
  if (positioner?.parentElement?.closest("[data-component='menu-list'], [data-component='menu-popup-rows']")) return false;
  return true;
}

export function openAgentTrigger(root: ParentNode): HTMLElement | null {
  const el = root.querySelector<HTMLElement>('button[data-agent-id][aria-expanded="true"]');
  const id = el?.getAttribute("data-agent-id");
  return el && id ? el : null;
}

export function menuLists(root: ParentNode): Element[] {
  return [...root.querySelectorAll("[data-component='menu-list'], [data-component='menu-popup-rows']")];
}

function closeFormats(panel: HTMLElement | null): void {
  panel?.remove();
}

function placeFormats(panel: HTMLElement, anchor: HTMLElement): void {
  const rect = anchor.getBoundingClientRect();
  const width = panel.offsetWidth || 180;
  const height = panel.offsetHeight || 160;
  const left = Math.round(Math.max(4, Math.min(rect.right + 4, window.innerWidth - width - 4)));
  const top = Math.round(Math.max(4, Math.min(rect.top, window.innerHeight - height - 4)));
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
}

function formatPanel(doc: Document, disabled: boolean, onPick: (fmt: Format) => void): HTMLElement {
  const panel = doc.createElement("div");
  panel.className = "vpp-export-formats";
  panel.setAttribute("role", "menu");
  panel.setAttribute("aria-label", "Export format");
  for (const { fmt, label } of FORMATS) {
    const item = doc.createElement("button");
    item.type = "button";
    item.setAttribute("role", "menuitem");
    item.textContent = label;
    if (disabled) item.setAttribute("aria-disabled", "true");
    item.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) return;
      onPick(fmt);
    });
    panel.append(item);
  }
  return panel;
}

function attachFormatMenu(anchor: HTMLElement, disabled: boolean | (() => boolean), onPick: (fmt: Format) => void): void {
  const doc = anchor.ownerDocument;
  const isDisabled = (): boolean => (typeof disabled === "function" ? disabled() : disabled);
  const open = () => {
    closeFormats(doc.querySelector(".vpp-export-formats"));
    const panel = formatPanel(doc, isDisabled(), (fmt) => {
      closeFormats(panel);
      onPick(fmt);
    });
    doc.body.append(panel);
    placeFormats(panel, anchor);
    const dismiss = (event: Event) => {
      if (event.type === "keydown" && (event as KeyboardEvent).key !== "Escape") return;
      if (event.type === "pointerdown" && event.target instanceof Node && (panel.contains(event.target) || anchor.contains(event.target))) return;
      closeFormats(panel);
      window.removeEventListener("pointerdown", dismiss, true);
      window.removeEventListener("keydown", dismiss, true);
      window.removeEventListener("blur", dismiss);
      window.removeEventListener("resize", dismiss);
    };
    window.addEventListener("pointerdown", dismiss, true);
    window.addEventListener("keydown", dismiss, true);
    window.addEventListener("blur", dismiss);
    window.addEventListener("resize", dismiss);
  };
  anchor.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    open();
  });
}

export function injectExportMenu(list: Element, onPick: (fmt: Format) => void, disabled: boolean | (() => boolean) = false): HTMLElement | null {
  if (!isRootAgentMenu(list)) return null;
  const scope = visualMenuScope(list);
  const existing = [...scope.querySelectorAll<HTMLElement>(".vpp-export-menu-entry")];
  const keep = existing[0] ?? null;
  for (const extra of existing.slice(1)) extra.remove();
  if (keep) {
    if (keep.parentElement !== list) list.append(keep);
    return keep;
  }
  const doc = list.ownerDocument;
  const isDisabled = (): boolean => (typeof disabled === "function" ? disabled() : disabled);
  const entry = doc.createElement("div");
  entry.className = "vpp-export-menu-entry";
  const sampleSep = list.querySelector("[data-component='menu-separator']");
  if (sampleSep) {
    const sep = sampleSep.cloneNode(true) as HTMLElement;
    sep.removeAttribute("id");
    entry.append(sep);
  }
  const sample = list.querySelector<HTMLElement>("[data-component='menu-row'], [data-component='menu-submenu-trigger'], [role='menuitem']");
  const tag = sample?.tagName?.toLowerCase();
  const item = doc.createElement(tag && tag !== "button" && tag !== "a" ? tag : "div");
  if (sample) {
    item.className = sample.className;
    const component = sample.getAttribute("data-component");
    if (component) item.setAttribute("data-component", component);
  } else {
    item.setAttribute("data-component", "menu-row");
  }
  item.classList.add("vpp-export-menu-item");
  item.setAttribute("role", "menuitem");
  item.removeAttribute("id");
  item.removeAttribute("tabindex");
  item.setAttribute("aria-haspopup", "menu");
  item.setAttribute("aria-label", "Export");
  if (isDisabled()) item.setAttribute("aria-disabled", "true");
  if (sample && sample.querySelector("[data-component='menu-item-label'], [data-component='item-title']")) {
    const clone = sample.cloneNode(true) as HTMLElement;
    clone.removeAttribute("id");
    const label = clone.querySelector("[data-component='menu-item-label'], [data-component='item-title']");
    if (label) label.textContent = "Export";
    else clone.textContent = "Export";
    item.replaceChildren(...clone.childNodes);
  } else {
    item.textContent = "Export";
  }
  attachFormatMenu(item, isDisabled, onPick);
  entry.append(item);
  list.append(entry);
  return entry;
}

async function exportChat(ctx: PluginContext, client: unknown, agentId: string | undefined, format: Format): Promise<void> {
  const target = chatTargetFromClient(client, agentId);
  const source = target ? transcriptSource(client, target.agentId, target.sessionId) : null;
  let messages: ExportMessage[] = [];
  if (source) {
    try {
      const first = source.store.get();
      if (first.loadState !== "ready" || first.entries.length === 0) source.actions.retry?.();
      const snap = await loadAllHistory(source.store, source.actions);
      messages = messagesFromEntries(snap.entries);
    } catch (error) {
      ctx.log.error("Failed to read transcript store", error);
    }
  }
  if (messages.length === 0) {
    const currentId = chatTargetFromClient(client)?.agentId;
    if (!target || !currentId || target.agentId === currentId) messages = messagesFromDom(document);
  }
  if (messages.length === 0) {
    ctx.log.warn("Nothing to export");
    return;
  }
  const title = target?.title
    ?? document.querySelector(".sand-conversation-heading, .sand-chat-header [data-title], .sand-chat-header h1")?.textContent?.trim()
    ?? "Untitled Chat";
  const conversationId = target?.agentId ?? "";
  const file = renderExport(format, title, conversationId, messages);
  downloadBlob(file.content, file.mime, file.filename);
}

export const EXPORT_CHROME = ".vpp-export, .vpp-export-formats, .vpp-export-menu-entry, .vpp-export-menu-item";

/** Remove every injected Export control from `root` (and `document`, where the format menu is portaled). */
export function clearExportChrome(root: ParentNode = document): void {
  for (const el of root.querySelectorAll(EXPORT_CHROME)) el.remove();
  if (root !== document) {
    for (const el of document.querySelectorAll(EXPORT_CHROME)) el.remove();
  }
}

export function startExportChat(ctx: PluginContext, host: { root?: ParentNode } = {}) {
  const root = host.root ?? document;
  let stopped = false;

  const paint = (): void => {
    if (stopped) return;
    const client = ctx.app.client;
    const trigger = openAgentTrigger(root);
    const streaming = Boolean(root.querySelector(".sand-message-typing") ?? document.querySelector(".sand-message-typing"));
    if (trigger) {
      for (const list of uniqueMenuTargets(menuLists(root).filter(isRootAgentMenu))) {
        injectExportMenu(list, (fmt) => {
          void exportChat(ctx, client, trigger.getAttribute("data-agent-id") ?? undefined, fmt).catch((error) => {
            ctx.log.error("Failed to export chat", error);
          });
        }, streaming);
      }
    }

    const bar = root.querySelector(".sand-chat-header__controls") ?? document.querySelector(".sand-chat-header__controls");
    if (!bar) return;
    const show = bool(ctx, "showButton", true);
    const existing = bar.querySelector<HTMLButtonElement>(".vpp-export");
    if (!show) {
      existing?.remove();
      document.querySelector(".vpp-export-formats")?.remove();
      return;
    }
    let btn = existing;
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-label", "Export");
      btn.title = "Export";
      attachFormatMenu(btn, () => Boolean(document.querySelector(".sand-message-typing")), (fmt) => {
        void exportChat(ctx, ctx.app.client, undefined, fmt).catch((error) => {
          ctx.log.error("Failed to export chat", error);
        });
      });
      // Keep Export at the start of the bar so the star can stay immediately left of Search.
      bar.prepend(btn);
    }
    if (streaming) btn.setAttribute("aria-disabled", "true");
    else btn.removeAttribute("aria-disabled");
    paintNativeHeaderIcon(btn, "vpp-export", CURSOR_ICONS.desktopDownload, "Export");
  };

  const observeRoot = root instanceof Node ? root : document.documentElement;
  const unobserve = observe(observeRoot, paint);
  const unsubShow = ctx.settings.subscribe("showButton", paint);
  const unsubClient = ctx.app.onClient(paint);

  return {
    stop() {
      stopped = true;
      unobserve();
      unsubShow();
      unsubClient();
      clearExportChrome(root);
    },
    paint,
  };
}

globalThis.BetterGrokBot?.define("vpp-export-chat", (ctx: PluginContext) => {
  const session = startExportChat(ctx);
  return { stop: () => session.stop() };
});
