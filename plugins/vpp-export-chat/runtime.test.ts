import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PluginContext } from "@better-grok-bot/sdk";
import { registerTestDom } from "../../sdk/register-test-dom.ts";
import { CURSOR_ICONS, paintNativeHeaderIcon } from "../../sdk/dom.ts";

beforeAll(() => {
  registerTestDom();
  mountExportStyles();
});

function mountExportStyles(): void {
  if (document.getElementById("vpp-export-test-css")) return;
  const el = document.createElement("style");
  el.id = "vpp-export-test-css";
  el.textContent = readFileSync(join(import.meta.dir, "styles.css"), "utf8");
  document.head.append(el);
}

function noAuthorBox(el: HTMLElement): void {
  const cs = getComputedStyle(el);
  expect(cs.outlineStyle === "none" || cs.outlineWidth === "0px").toBe(true);
  expect(cs.borderTopWidth === "0px" || cs.borderTopStyle === "none").toBe(true);
  expect(cs.boxShadow === "none" || cs.boxShadow === "").toBe(true);
}



afterEach(() => {
  document.body.innerHTML = "";
});

import plugin from "./plugin.ts";
import {
  FORMATS,
  clearExportChrome,
  startExportChat,
  chatTargetFromClient,
  entryToMessage,
  escapeHtml,
  injectExportMenu,
  isRootAgentMenu,
  loadAllHistory,
  messagesFromDom,
  messagesFromEntries,
  renderExport,
  safeUrl,
  sanitizeFilename,
  senderLabel,
  toHtml,
  toMarkdown,
  toPlainText,
  type TranscriptSnapshot,
} from "./runtime.ts";

const NOW = new Date("2026-11-28T14:00:00.000Z");
const USER: Parameters<typeof entryToMessage>[0] = {
  kind: "message",
  id: "u1",
  role: "user",
  content: "Look at example.com",
  timestampMs: NOW.getTime(),
};
const BOT: Parameters<typeof entryToMessage>[0] = {
  kind: "message",
  id: "a1",
  role: "assistant",
  content: "Here you go.",
  timestampMs: NOW.getTime() + 1000,
  model: "grok-4",
  thinkingTrace: "brief thought",
  generatedImageUrls: ["https://img.example/a.png"],
  webSearchResults: [{ title: "Example", url: "https://example.com" }],
};

describe("vpp-export-chat", () => {
  test("is a feature bump that shows the header Export button by default", () => {
    expect(plugin.id).toBe("vpp-export-chat");
    expect(plugin.version).toBe("0.2.6");
    expect(plugin.styles).toBe("styles.css");
    expect(plugin.settings?.showButton).toMatchObject({ type: "boolean", default: true });
    expect(FORMATS.map((f) => f.fmt)).toEqual(["json", "md", "txt", "html"]);
  });
});

describe("entryToMessage", () => {
  test("maps user and assistant transcript entries, including extras", () => {
    expect(entryToMessage(USER)).toEqual({
      id: "u1",
      sender: "human",
      query: "Look at example.com",
      message: undefined,
      createTime: NOW.toISOString(),
      model: undefined,
      thinkingTrace: undefined,
      generatedImageUrls: undefined,
      webSearchResults: undefined,
      fileAttachments: undefined,
    });
    expect(entryToMessage(BOT)).toMatchObject({
      id: "a1",
      sender: "assistant",
      message: "Here you go.",
      createTime: new Date(NOW.getTime() + 1000).toISOString(),
      model: "grok-4",
      thinkingTrace: "brief thought",
      generatedImageUrls: ["https://img.example/a.png"],
      webSearchResults: [{ title: "Example", url: "https://example.com" }],
    });
  });

  test("maps send-message text and user attachments, and skips widgets", () => {
    expect(entryToMessage({
      kind: "send-message",
      id: "s1",
      timestampMs: NOW.getTime(),
      message: { type: "text", content: "On it." },
    })).toMatchObject({ sender: "assistant", message: "On it." });
    expect(entryToMessage({
      kind: "user-attachment",
      id: "f1",
      file_name: "notes.pdf",
      timestampMs: NOW.getTime(),
    })).toMatchObject({ sender: "human", fileAttachments: [{ name: "notes.pdf" }] });
    expect(entryToMessage({ kind: "send-message", message: { type: "widget" } })).toBeNull();
    expect(entryToMessage({ kind: "tool-call" })).toBeNull();
  });
});

describe("formatters", () => {
  const messages = messagesFromEntries([USER, BOT]);

  test("markdown, plain text and html follow Void++ structure", () => {
    const md = toMarkdown("Cat chat", messages);
    expect(md.startsWith("# Cat chat\n")).toBe(true);
    expect(md).toContain("## You");
    expect(md).toContain("Look at example.com");
    expect(md).toContain("## Grok");
    expect(md).toContain("(grok-4)");
    expect(md).toContain("<details><summary>Thinking</summary>");
    expect(md).toContain("brief thought");
    expect(md).toContain("![image](https://img.example/a.png)");
    expect(md).toContain("- [Example](https://example.com)");
    expect(md).toContain("---");

    const txt = toPlainText("Cat chat", messages);
    expect(txt.startsWith("Cat chat\n========\n")).toBe(true);
    expect(txt).toContain("[You]");
    expect(txt).toContain("[Grok]");
    expect(txt).toContain("[Thinking]");
    expect(txt).toContain("  https://img.example/a.png");
    expect(txt).toContain("  Example - https://example.com");

    const html = toHtml("Cat chat", messages);
    expect(html).toContain("<h1>Cat chat</h1>");
    expect(html).toContain('class="m h"');
    expect(html).toContain('class="m g"');
    expect(html).toContain("Look at example.com");
    expect(html).toContain("<details><summary>Thinking</summary>");
    expect(html).toContain('src="https://img.example/a.png"');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain("You");
    expect(html).toContain("Grok");
  });

  test("html escapes untrusted text and drops unsafe image URLs", () => {
    const html = toHtml("<Title>", [{
      sender: "assistant",
      message: "<script>alert(1)</script>",
      generatedImageUrls: ["javascript:alert(1)", "https://ok.example/a.png"],
    }]);
    expect(html).toContain("<h1>&lt;Title&gt;</h1>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("javascript:alert(1)");
    expect(html).toContain('src="https://ok.example/a.png"');
  });

  test("renderExport writes all four formats with a sanitized filename", () => {
    const json = renderExport("json", "My Chat?", "agent-1", messages, NOW);
    expect(json.filename).toBe("My-Chat.json");
    expect(json.mime).toBe("application/json");
    const body = JSON.parse(json.content) as { conversationId: string; title: string; exportedAt: string; messages: unknown[] };
    expect(body).toEqual({
      conversationId: "agent-1",
      title: "My Chat?",
      exportedAt: NOW.toISOString(),
      messages,
    });
    expect(renderExport("md", "My Chat?", "agent-1", messages).filename).toBe("My-Chat.md");
    expect(renderExport("txt", "My Chat?", "agent-1", messages).mime).toBe("text/plain");
    expect(renderExport("html", "My Chat?", "agent-1", messages).mime).toBe("text/html");
  });
});

describe("helpers", () => {
  test("sanitizeFilename, escapeHtml, safeUrl and labels match Void++", () => {
    expect(sanitizeFilename('a/b:c?.md', "chat")).toBe("abc.md");
    expect(sanitizeFilename("   ", "chat")).toBe("chat");
    expect(escapeHtml('a <b> & "c"', true)).toBe("a &lt;b&gt; &amp; &quot;c&quot;");
    expect(safeUrl("https://example.com")).toBe("https://example.com");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(senderLabel("human")).toBe("You");
    expect(senderLabel("assistant")).toBe("Grok");
  });
});

describe("chatTargetFromClient", () => {
  test("reads the current agent and falls back to a named roster row", () => {
    const agentsById = new Map([["bot-1", { name: "Cat" }]]);
    const client = {
      selection: {
        readCurrentAgentId: () => "bot-1",
        readCurrentSessionId: () => "sess-1",
      },
      roster: { snapshots: { get: () => ({ agentsById }) } },
    };
    expect(chatTargetFromClient(client)).toEqual({ agentId: "bot-1", sessionId: "sess-1", title: "Cat" });
    expect(chatTargetFromClient(client, "missing")).toEqual({ agentId: "missing", sessionId: "", title: "Untitled Chat" });
    expect(chatTargetFromClient({})).toBeNull();
  });
});

describe("loadAllHistory", () => {
  test("pages until hasOlder is false and stops when the window does not advance", async () => {
    let entries: unknown[] = [{ id: "new", kind: "message", role: "assistant", content: "hi" }];
    let hasOlder = true;
    const loads: number[] = [];
    const store = {
      get: (): TranscriptSnapshot => ({ entries, loadState: "ready", hasOlder }),
      subscribe: () => () => {},
    };
    const snap = await loadAllHistory(store, {
      loadOlder: async () => {
        loads.push(1);
        entries = [{ id: "old" }, ...entries];
        hasOlder = false;
      },
    });
    expect(loads).toHaveLength(1);
    expect(snap.entries[0]).toEqual({ id: "old" });

    let stuck: unknown[] = [{ id: "same" }];
    const stuckStore = {
      get: (): TranscriptSnapshot => ({ entries: stuck, loadState: "ready", hasOlder: true }),
      subscribe: () => () => {},
    };
    const after = await loadAllHistory(stuckStore, { loadOlder: async () => {} }, { wait: async () => {} });
    expect(after.entries[0]).toEqual({ id: "same" });
  });
});

describe("messagesFromDom", () => {
  test("reads prose and timestamps and drops stamp noise", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div class="sand-transcript-row" data-role="user">
        <div class="sand-message-prose">Hello world</div>
        <time class="sand-row-timestamp" datetime="2026-11-28T14:00:00.000Z">2:00 PM</time>
        <div class="vpp-stamp">2:00 PM</div>
      </div>
      <div class="sand-transcript-row">
        <div class="sand-message-prose">Hi there</div>
      </div>
    `;
    expect(messagesFromDom(root)).toEqual([
      { sender: "human", query: "Hello world", message: undefined, createTime: "2026-11-28T14:00:00.000Z" },
      { sender: "assistant", query: undefined, message: "Hi there", createTime: undefined },
    ]);
  });
});

describe("isRootAgentMenu", () => {
  test("rejects submenu lists and accepts a top-level menu list", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div data-component="menu-positioner">
        <div data-component="menu-list" id="root-list"></div>
      </div>
      <div data-component="menu-list" id="nested-parent">
        <div data-component="menu-positioner">
          <div data-component="menu-list" id="sub-list"></div>
        </div>
      </div>
    `;
    expect(isRootAgentMenu(root.querySelector("#root-list")!)).toBe(true);
    expect(isRootAgentMenu(root.querySelector("#sub-list")!)).toBe(false);
  });
});

describe("header export button", () => {
  test("paints an icon-only control with an Export name and no visible label", () => {
    const bar = document.createElement("div");
    bar.className = "sand-chat-header__controls";
    const search = document.createElement("button");
    search.className = "bgb-chat-search-button icon-only";
    search.setAttribute("aria-label", "Search this conversation");
    const kit = document.createElement("span");
    kit.className = "sand-kit-icon";
    const icon = document.createElement("i");
    icon.className = "cursor-icon";
    icon.setAttribute("data-icon-name", "search");
    kit.append(icon);
    search.append(kit);
    bar.append(search);
    document.body.append(bar);
    const btn = document.createElement("button");
    paintNativeHeaderIcon(btn, "vpp-export", CURSOR_ICONS.desktopDownload, "Export");
    expect(btn.getAttribute("aria-label")).toBe("Export");
    expect(btn.title).toBe("Export");
    expect((btn.textContent ?? "").trim()).toBe("");
    expect(btn.querySelector(".vpp-export__label")).toBeNull();
    expect(btn.querySelector('i[data-icon-name="desktop-download"]')).toBeTruthy();
    expect(btn.classList.contains("vpp-export")).toBe(true);
    expect(btn.classList.contains("bgb-chat-search-button")).toBe(false);
    bar.style.setProperty("--sand-icon-secondary", "rgb(160, 160, 168)");
    bar.style.setProperty("--cursor-icon-secondary", "rgb(160, 160, 168)");
    const sheet = document.createElement("style");
    sheet.textContent = ".sand-chat-header__controls button { color: var(--sand-icon-secondary); border: 0; outline: none; box-shadow: none; }";
    document.head.append(sheet);
    paintNativeHeaderIcon(btn, "vpp-export", CURSOR_ICONS.desktopDownload, "Export");
    bar.append(btn);
    noAuthorBox(btn);
    expect(getComputedStyle(btn).color).toBe(getComputedStyle(search).color);
    expect(getComputedStyle(btn).color).toBe("rgb(160, 160, 168)");
    sheet.remove();
    btn.remove();
    bar.remove();
  });
});

describe("export conversation menu injection", () => {
  test("nested list containers still yield exactly one Export item", () => {
    const positioner = document.createElement("div");
    positioner.setAttribute("data-component", "menu-positioner");
    const list = document.createElement("div");
    list.setAttribute("data-component", "menu-list");
    list.setAttribute("role", "menu");
    const rows = document.createElement("div");
    rows.setAttribute("data-component", "menu-popup-rows");
    const copy = document.createElement("div");
    copy.setAttribute("data-component", "menu-row");
    copy.setAttribute("role", "menuitem");
    const label = document.createElement("span");
    label.setAttribute("data-component", "menu-item-label");
    label.textContent = "Rename";
    copy.append(label);
    rows.append(copy);
    list.append(rows);
    positioner.append(list);
    document.body.append(positioner);
    const targets = [list, rows, positioner.querySelector("[role='menu']")!];
    const picks: string[] = [];
    for (const _ of [0, 1]) {
      for (const target of targets) injectExportMenu(target, (fmt) => picks.push(fmt));
    }
    expect(positioner.querySelectorAll(".vpp-export-menu-entry")).toHaveLength(1);
    expect(positioner.querySelectorAll(".vpp-export-menu-item")).toHaveLength(1);
    const item = positioner.querySelector(".vpp-export-menu-item");
    expect(item?.tagName).toBe("DIV");
    expect(item?.getAttribute("role")).toBe("menuitem");
    expect(positioner.querySelector("button.vpp-export-menu-item")).toBeNull();
    positioner.remove();
  });

  test("Export menu row has no author border and keeps official leading icon color", () => {
    const list = document.createElement("div");
    list.setAttribute("data-component", "menu-list");
    list.setAttribute("role", "menu");
    list.style.setProperty("--ui-menu-item-left-color", "rgb(160, 160, 168)");
    const row = document.createElement("div");
    row.className = "official-menu-row";
    row.setAttribute("data-component", "menu-row");
    row.setAttribute("role", "menuitem");
    row.style.color = "rgb(245, 245, 245)";
    const icon = document.createElement("i");
    icon.setAttribute("data-component", "menu-item-left");
    icon.setAttribute("data-icon-name", "gear");
    icon.style.color = "var(--ui-menu-item-left-color)";
    const label = document.createElement("span");
    label.setAttribute("data-component", "menu-item-label");
    label.textContent = "Rename";
    row.append(icon, label);
    list.append(row);
    document.body.append(list);
    injectExportMenu(list, () => {});
    const item = list.querySelector<HTMLElement>(".vpp-export-menu-item");
    expect(item?.tagName).toBe("DIV");
    noAuthorBox(item!);
    const lead = item?.querySelector<HTMLElement>("[data-component='menu-item-left']");
    expect(lead).toBeTruthy();
    expect(getComputedStyle(lead!).color).toBe(getComputedStyle(icon).color);
    expect(getComputedStyle(lead!).color).toBe("rgb(160, 160, 168)");
    expect(getComputedStyle(lead!).color).not.toBe(getComputedStyle(row).color);
    list.remove();
  });
});


function exportContext(options: { showButton?: boolean } = {}): PluginContext {
  const store: Record<string, boolean | number | string> = {
    showButton: options.showButton ?? true,
  };
  return {
    id: "vpp-export-chat",
    log: { info() {}, warn() {}, error() {} },
    storage: { get: (_key, fallback) => fallback, set() {}, subscribe: () => () => {} },
    settings: {
      get: (key) => store[key] as boolean | number | string,
      set: (key, value) => {
        store[key] = value;
      },
      subscribe: () => () => {},
    },
    app: { client: null, onClient: () => () => {} },
  } as PluginContext;
}

function mountExportUi(): void {
  const bar = document.createElement("div");
  bar.className = "sand-chat-header__controls";
  const search = document.createElement("button");
  search.setAttribute("aria-label", "Search this conversation");
  search.textContent = "Search";
  bar.append(search);
  document.body.append(bar);

  const trigger = document.createElement("button");
  trigger.setAttribute("data-agent-id", "chat-a");
  trigger.setAttribute("aria-expanded", "true");
  document.body.append(trigger);

  const positioner = document.createElement("div");
  positioner.setAttribute("data-component", "menu-positioner");
  const list = document.createElement("div");
  list.setAttribute("data-component", "menu-list");
  list.setAttribute("role", "menu");
  const row = document.createElement("div");
  row.setAttribute("data-component", "menu-row");
  row.setAttribute("role", "menuitem");
  const label = document.createElement("span");
  label.setAttribute("data-component", "menu-item-label");
  label.textContent = "Rename";
  row.append(label);
  list.append(row);
  positioner.append(list);
  document.body.append(positioner);
}

describe("disable teardown", () => {
  const chrome = ".vpp-export, .vpp-export-formats, .vpp-export-menu-entry, .vpp-export-menu-item";

  test("start() then stop() leaves zero injected nodes, and a later paint does not resurrect them", () => {
    mountExportUi();
    const session = startExportChat(exportContext());
    const btn = document.querySelector<HTMLButtonElement>(".vpp-export");
    expect(btn).toBeTruthy();
    expect((btn?.textContent ?? "").trim()).toBe("");
    expect(btn?.getAttribute("aria-label")).toBe("Export");
    expect(document.querySelectorAll(".vpp-export-menu-entry")).toHaveLength(1);
    btn?.click();
    expect(document.querySelector(".vpp-export-formats")).toBeTruthy();

    session.stop();
    expect(document.querySelectorAll(chrome)).toHaveLength(0);

    session.paint();
    document.body.append(document.createElement("div"));
    expect(document.querySelectorAll(chrome)).toHaveLength(0);
    expect(document.querySelector(".sand-chat-header__controls")).toBeTruthy();
  });

  test("clearExportChrome removes leftover header, format menu, and conversation-menu entries", () => {
    mountExportUi();
    const session = startExportChat(exportContext());
    document.querySelector<HTMLButtonElement>(".vpp-export")?.click();
    expect(document.querySelectorAll(chrome).length).toBeGreaterThan(0);
    session.stop();
    clearExportChrome();
    expect(document.querySelectorAll(chrome)).toHaveLength(0);
  });
});
