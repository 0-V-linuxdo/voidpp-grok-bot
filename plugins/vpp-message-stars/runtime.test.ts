import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PluginContext, PluginStorage } from "@better-grok-bot/sdk";
import { registerTestDom } from "../../sdk/register-test-dom.ts";
import plugin from "./plugin.ts";
import { startMessageStars } from "./runtime.ts";

beforeAll(() => {
  registerTestDom();
  mountPluginStyles();
});

function mountPluginStyles(): void {
  if (document.getElementById("vpp-stars-test-css")) return;
  const el = document.createElement("style");
  el.id = "vpp-stars-test-css";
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

function memoryStorage(initial: unknown = []): PluginStorage {
  const data = new Map<string, unknown>([["stars", initial]]);
  const listeners = new Map<string, Set<() => void>>();
  return {
    get<T>(key: string, fallback: T): T {
      return (data.has(key) ? (data.get(key) as T) : fallback);
    },
    set(key: string, value: unknown) {
      data.set(key, value);
      listeners.get(key)?.forEach((fn) => fn());
    },
    subscribe(key: string, listener: () => void) {
      const set = listeners.get(key) ?? new Set();
      set.add(listener);
      listeners.set(key, set);
      return () => set.delete(listener);
    },
  };
}

function context(options: { storage?: PluginStorage; showInHeader?: boolean; starInMoreMenu?: boolean; client?: unknown } = {}): PluginContext {
  const store: Record<string, boolean | number | string> = {
    showInHeader: options.showInHeader ?? true,
    starInMoreMenu: options.starInMoreMenu ?? true,
  };
  return {
    id: "vpp-message-stars",
    log: { info() {}, warn() {}, error() {} },
    storage: options.storage ?? memoryStorage(),
    settings: {
      get: (key) => store[key] as boolean | number | string,
      set: (key, value) => {
        store[key] = value;
      },
      subscribe: () => () => {},
    },
    app: { client: options.client ?? null, onClient: () => () => {} },
  };
}

function agentButton(id: string, title: string, current = false): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.setAttribute("data-agent-id", id);
  if (current) {
    btn.setAttribute("aria-current", "page");
    btn.setAttribute("data-active", "true");
  }
  const name = document.createElement("span");
  name.className = "sand-agent-item__name";
  name.textContent = title;
  btn.append(name);
  return btn;
}

function header(label = "Share"): HTMLElement {
  const bar = document.createElement("div");
  bar.className = "sand-chat-header__controls";
  const search = document.createElement("button");
  search.setAttribute("aria-label", "Search");
  search.textContent = "Search";
  const action = document.createElement("button");
  action.setAttribute("aria-label", label);
  action.textContent = label;
  bar.append(search, action);
  return bar;
}

function row(id: string, role: "user" | "assistant", text: string): HTMLElement {
  const el = document.createElement("div");
  el.className = "sand-transcript-row sand-message-action-anchor";
  el.setAttribute("data-entry-id", id);
  el.setAttribute("data-role", role);
  const prose = document.createElement("div");
  prose.className = "sand-message-prose";
  prose.textContent = text;
  const tray = document.createElement("div");
  tray.className = "sand-message-hover-actions";
  tray.setAttribute("role", "toolbar");
  const copy = document.createElement("button");
  copy.className = "sand-message-hover-actions__button";
  copy.setAttribute("aria-label", "Copy");
  const more = document.createElement("button");
  more.className = "sand-message-hover-actions__button";
  more.setAttribute("aria-label", "More");
  more.setAttribute("aria-haspopup", "menu");
  tray.append(copy, more);
  el.append(prose, tray);
  return el;
}

function mount(options: { more?: boolean; current?: string } = {}): void {
  const aside = document.createElement("aside");
  aside.append(
    agentButton("chat-a", "Alpha", (options.current ?? "chat-a") === "chat-a"),
    agentButton("chat-b", "Beta", (options.current ?? "chat-a") === "chat-b"),
  );
  const heading = document.createElement("span");
  heading.className = "sand-chat-header__name";
  heading.textContent = (options.current ?? "chat-a") === "chat-b" ? "Beta" : "Alpha";
  document.body.append(
    aside,
    heading,
    header(options.more ? "More" : "Share"),
    row("m-user", "user", "Hello from me"),
    row("m-bot", "assistant", "Hello from Grok"),
  );
}

describe("vpp-message-stars plugin", () => {
  test("is a 0.1.6 community plugin with the header list on by default", () => {
    expect(plugin.id).toBe("vpp-message-stars");
    expect(plugin.version).toBe("0.1.6");
    expect(plugin.runtime).toBe("runtime.ts");
    expect(plugin.styles).toBe("styles.css");
    expect(plugin.settings?.showInHeader).toMatchObject({ type: "boolean", default: true });
    expect(plugin.settings?.starInMoreMenu).toMatchObject({ type: "boolean", default: true });
  });
});

describe("hover toolbar star", () => {
  test("injects a star into the official hover tray when the More-menu setting is off", () => {
    mount();
    const session = startMessageStars(context({ starInMoreMenu: false }));
    const trays = [...document.querySelectorAll(".sand-message-hover-actions")];
    expect(trays).toHaveLength(2);
    for (const tray of trays) {
      const star = tray.querySelector<HTMLButtonElement>(".vpp-stars-bubble");
      expect(star).toBeTruthy();
      expect(tray.lastElementChild).toBe(star);
      expect(star?.getAttribute("aria-label")).toBe("Star");
      expect(star?.classList.contains("vpp-stars-on")).toBe(false);
    }
    const userStar = document.querySelector<HTMLButtonElement>('[data-entry-id="m-user"] .vpp-stars-bubble');
    userStar?.click();
    expect(userStar?.classList.contains("vpp-stars-on")).toBe(true);
    expect(userStar?.getAttribute("aria-pressed")).toBe("true");
    expect(userStar?.getAttribute("aria-label")).toBe("Unstar");
    userStar?.click();
    expect(userStar?.classList.contains("vpp-stars-on")).toBe(false);
    session.stop();
  });

  test("puts Star in the message More menu by default, not on the hover toolbar", () => {
    mount();
    const more = document.querySelector<HTMLButtonElement>('[data-entry-id="m-user"] button[aria-label="More"]');
    more?.setAttribute("aria-expanded", "true");
    const menu = document.createElement("div");
    menu.setAttribute("data-component", "menu-list");
    menu.setAttribute("role", "menu");
    const row = document.createElement("div");
    row.setAttribute("data-component", "menu-row");
    row.setAttribute("role", "menuitem");
    const label = document.createElement("span");
    label.setAttribute("data-component", "menu-item-label");
    label.textContent = "Copy";
    row.append(label);
    menu.append(row);
    document.body.append(menu);
    const session = startMessageStars(context());
    expect(document.querySelector(".vpp-stars-bubble")).toBeNull();
    const item = menu.querySelector<HTMLElement>(".vpp-stars-menu-item");
    expect(item).toBeTruthy();
    expect(item?.tagName).toBe("DIV");
    expect(item?.getAttribute("role")).toBe("menuitem");
    expect(item?.getAttribute("aria-label")).toBe("Star");
    item?.click();
    expect(item?.getAttribute("aria-label")).toBe("Unstar");
    expect(item?.classList.contains("vpp-stars-on")).toBe(true);
    expect(session.store.hasStar("chat-a", "m-user")).toBe(true);
    item?.click();
    expect(item?.getAttribute("aria-label")).toBe("Star");
    expect(session.store.hasStar("chat-a", "m-user")).toBe(false);
    session.stop();
  });

  test("Star menu row matches official div menuitem chrome, not a button ring", () => {
    mount();
    const more = document.querySelector<HTMLButtonElement>('[data-entry-id="m-user"] button[aria-label="More"]');
    more?.setAttribute("aria-expanded", "true");
    const menu = document.createElement("div");
    menu.setAttribute("data-component", "menu-list");
    menu.setAttribute("role", "menu");
    const row = document.createElement("div");
    row.className = "official-menu-row";
    row.setAttribute("data-component", "menu-row");
    row.setAttribute("role", "menuitem");
    const icon = document.createElement("i");
    icon.setAttribute("data-icon-name", "copy");
    const label = document.createElement("span");
    label.setAttribute("data-component", "menu-item-label");
    label.textContent = "Copy";
    row.append(icon, label);
    menu.append(row);
    document.body.append(menu);
    const session = startMessageStars(context());
    const item = menu.querySelector<HTMLElement>(".vpp-stars-menu-item");
    expect(item?.tagName).toBe("DIV");
    expect(item?.tagName).toBe(row.tagName);
    expect(item?.classList.contains("official-menu-row")).toBe(true);
    expect(menu.querySelector("button.vpp-stars-menu-item")).toBeNull();
    expect(item?.style.outline).not.toBe("auto");
    expect(item).toBeTruthy();
    noAuthorBox(item!);
    const lead = item?.querySelector<HTMLElement>(".vpp-stars-menu-leading");
    expect(lead?.getAttribute("data-icon-name")).toBe("star");
    expect(lead?.querySelector("svg")).toBeTruthy();
    // Official leading icons use --ui-menu-item-left-color, not the brighter row text.
    menu.style.setProperty("--ui-menu-item-left-color", "rgb(160, 160, 168)");
    menu.style.setProperty("--cursor-icon-secondary", "rgb(160, 160, 168)");
    icon.style.color = "var(--ui-menu-item-left-color, var(--cursor-icon-secondary))";
    row.style.color = "rgb(245, 245, 245)";
    const official = getComputedStyle(icon).color;
    const ours = getComputedStyle(lead!).color;
    expect(official).toBe("rgb(160, 160, 168)");
    expect(ours).toBe(official);
    expect(ours).not.toBe(getComputedStyle(row).color);
    expect(ours).not.toBe("rgb(255, 122, 23)");
    session.stop();
  });

  test("nested or overlapping menu lists still yield exactly one Star after repeated paints", () => {
    mount();
    const more = document.querySelector<HTMLButtonElement>('[data-entry-id="m-user"] button[aria-label="More"]');
    more?.setAttribute("aria-expanded", "true");
    const positioner = document.createElement("div");
    positioner.setAttribute("data-component", "menu-positioner");
    const list = document.createElement("div");
    list.setAttribute("data-component", "menu-list");
    list.setAttribute("role", "menu");
    const rows = document.createElement("div");
    rows.setAttribute("data-component", "menu-popup-rows");
    for (const title of ["Copy", "Copy request ID"]) {
      const row = document.createElement("div");
      row.setAttribute("data-component", "menu-row");
      row.setAttribute("role", "menuitem");
      const icon = document.createElement("i");
      icon.setAttribute("data-icon-name", "copy");
      const label = document.createElement("span");
      label.setAttribute("data-component", "menu-item-label");
      label.textContent = title;
      row.append(icon, label);
      rows.append(row);
    }
    list.append(rows);
    positioner.append(list);
    document.body.append(positioner);
    const session = startMessageStars(context());
    session.paint();
    session.paint();
    const entries = positioner.querySelectorAll(".vpp-stars-menu-entry");
    const items = positioner.querySelectorAll(".vpp-stars-menu-item");
    expect(entries).toHaveLength(1);
    expect(items).toHaveLength(1);
    const item = items[0] as HTMLElement;
    expect(item.getAttribute("aria-label")).toBe("Star");
    expect(item.querySelector("svg")).toBeTruthy();
    expect(item.querySelector("[data-icon-name='copy']")).toBeNull();
    item.click();
    expect(session.store.hasStar("chat-a", "m-user")).toBe(true);
    expect(item.getAttribute("aria-label")).toBe("Unstar");
    item.click();
    expect(session.store.hasStar("chat-a", "m-user")).toBe(false);
    expect(positioner.querySelectorAll(".vpp-stars-menu-item")).toHaveLength(1);
    session.stop();
  });

  test("stars official 1.3.0 rows that only expose data-row-key", () => {
    const el = document.createElement("div");
    el.className = "sand-transcript-row";
    el.setAttribute("data-row-key", "entry-9");
    el.setAttribute("data-role", "assistant");
    const prose = document.createElement("div");
    prose.className = "sand-message-prose";
    prose.textContent = "Official row";
    const tray = document.createElement("div");
    tray.className = "sand-message-hover-actions";
    tray.setAttribute("role", "toolbar");
    el.append(prose, tray);
    const aside = document.createElement("aside");
    const current = document.createElement("button");
    current.setAttribute("data-agent-id", "chat-a");
    current.setAttribute("aria-current", "page");
    aside.append(current);
    document.body.append(aside, el);
    const session = startMessageStars(context({ starInMoreMenu: false }));
    const star = tray.querySelector<HTMLButtonElement>(".vpp-stars-bubble");
    expect(star).toBeTruthy();
    expect(star?.dataset.entryId).toBe("entry-9");
    star?.click();
    expect(star?.classList.contains("vpp-stars-on")).toBe(true);
    expect(session.store.hasStar("chat-a", "entry-9")).toBe(true);
    session.stop();
  });
});

describe("header star list", () => {
  test("places the toggle immediately left of conversation search", () => {
    mount({ more: true });
    const first = startMessageStars(context());
    const bar = document.querySelector(".sand-chat-header__controls");
    const toggle = bar?.querySelector(".vpp-stars-toggle");
    expect(toggle?.nextElementSibling?.getAttribute("aria-label")).toBe("Search");
    first.stop();

    document.body.innerHTML = "";
    mount({ more: false });
    const second = startMessageStars(context());
    const again = document.querySelector(".sand-chat-header__controls .vpp-stars-toggle");
    expect(again?.nextElementSibling?.getAttribute("aria-label")).toBe("Search");
    second.stop();
  });

  test("header star matches official header icon color and has no extra border", () => {
    mount();
    const search = document.querySelector<HTMLButtonElement>(".sand-chat-header__controls button[aria-label='Search']");
    expect(search).toBeTruthy();
    const bar = search!.parentElement!;
    bar.style.setProperty("--sand-icon-secondary", "rgb(160, 160, 168)");
    bar.style.setProperty("--cursor-icon-secondary", "rgb(160, 160, 168)");
    search!.className = "official-header-btn";
    search!.style.color = "var(--sand-icon-secondary)";
    search!.style.border = "0";
    search!.style.outline = "none";
    const kit = document.createElement("span");
    kit.className = "sand-kit-icon";
    const icon = document.createElement("i");
    icon.className = "cursor-icon";
    icon.setAttribute("data-icon-name", "search");
    kit.append(icon);
    search!.replaceChildren(kit);
    const session = startMessageStars(context());
    const toggle = document.querySelector<HTMLButtonElement>(".vpp-stars-toggle");
    expect(toggle).toBeTruthy();
    expect(toggle?.classList.contains("official-header-btn")).toBe(true);
    expect(toggle?.querySelector("svg")).toBeTruthy();
    noAuthorBox(toggle!);
    expect(getComputedStyle(toggle!).color).toBe("rgb(160, 160, 168)");
    expect(getComputedStyle(toggle!).color).toBe(getComputedStyle(search!).color);
    session.stop();
  });

  test("still docks left of search when the official aria-label is used", () => {
    const bar = document.querySelector(".sand-chat-header__controls") ?? document.createElement("div");
    document.body.innerHTML = "";
    const controls = document.createElement("div");
    controls.className = "sand-chat-header__controls";
    const search = document.createElement("button");
    search.className = "bgb-chat-search-button";
    search.setAttribute("aria-label", "Search this conversation");
    const share = document.createElement("button");
    share.setAttribute("aria-label", "Share");
    controls.append(search, share);
    document.body.append(controls, (() => {
      const el = document.createElement("div");
      el.className = "sand-transcript-row";
      el.setAttribute("data-row-key", "placeholder");
      return el;
    })());
    const session = startMessageStars(context());
    const toggle = controls.querySelector(".vpp-stars-toggle");
    expect(toggle?.nextElementSibling).toBe(search);
    session.stop();
  });

  test("opens this chat's stars only, and the list can unstar or jump to a row", () => {
    const storage = memoryStorage([
      { conversationId: "chat-a", messageId: "m-user", role: "user", snippet: "Hello from me", starredAt: 1 },
      { conversationId: "chat-b", messageId: "m-other", role: "assistant", snippet: "secret", starredAt: 2 },
    ]);
    mount();
    const scrolled: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(".sand-transcript-row")) {
      el.scrollIntoView = () => {
        scrolled.push(el.getAttribute("data-entry-id") ?? "");
      };
    }
    const session = startMessageStars(context({ storage }));
    const toggle = document.querySelector<HTMLButtonElement>(".vpp-stars-toggle");
    expect(toggle?.classList.contains("vpp-stars-here")).toBe(true);
    toggle?.click();
    const panel = document.querySelector(".vpp-stars-panel");
    expect(panel).toBeTruthy();
    const snips = [...panel?.querySelectorAll(".vpp-stars-snip") ?? []].map((el) => el.textContent);
    expect(snips).toEqual(["Hello from me"]);
    expect(panel?.textContent).not.toContain("secret");

    panel?.querySelector<HTMLButtonElement>(".vpp-stars-jump")?.click();
    expect(scrolled).toEqual(["m-user"]);
    expect(document.querySelector(".vpp-stars-panel")).toBeNull();

    toggle?.click();
    document.querySelector<HTMLButtonElement>(".vpp-stars-unstar")?.click();
    expect(session.store.hasStar("chat-a", "m-user")).toBe(false);
    expect(session.store.hasStar("chat-b", "m-other")).toBe(true);
    expect(document.querySelector(".vpp-stars-sub")?.textContent).toBe("No starred messages in this chat");
    session.stop();
  });

  test("reloads persisted stars for the open conversation", () => {
    const storage = memoryStorage();
    mount();
    const first = startMessageStars(context({ storage, starInMoreMenu: false }));
    document.querySelector<HTMLButtonElement>('[data-entry-id="m-bot"] .vpp-stars-bubble')?.click();
    first.stop();

    document.body.innerHTML = "";
    mount();
    const second = startMessageStars(context({ storage, starInMoreMenu: false }));
    const star = document.querySelector<HTMLButtonElement>('[data-entry-id="m-bot"] .vpp-stars-bubble');
    expect(star?.classList.contains("vpp-stars-on")).toBe(true);
    expect(second.store.hasStar("chat-a", "m-bot")).toBe(true);
    second.stop();
  });

  test("can hide the header control from settings", () => {
    mount();
    const session = startMessageStars(context({ showInHeader: false, starInMoreMenu: false }));
    expect(document.querySelector(".vpp-stars-toggle")).toBeNull();
    expect(document.querySelector(".vpp-stars-bubble")).toBeTruthy();
    session.stop();
  });
});

describe("disable teardown", () => {
  const chrome = ".vpp-stars-toggle, .vpp-stars-panel, .vpp-stars-bubble, .vpp-stars-menu-entry, .vpp-stars-menu-item";

  test("start() then stop() leaves zero injected nodes, and a later paint does not resurrect them", () => {
    mount();
    const more = document.querySelector<HTMLButtonElement>('[data-entry-id="m-user"] button[aria-label="More"]');
    more?.setAttribute("aria-expanded", "true");
    const menu = document.createElement("div");
    menu.setAttribute("data-component", "menu-list");
    menu.setAttribute("role", "menu");
    const item = document.createElement("div");
    item.setAttribute("data-component", "menu-row");
    item.setAttribute("role", "menuitem");
    const label = document.createElement("span");
    label.setAttribute("data-component", "menu-item-label");
    label.textContent = "Copy";
    item.append(label);
    menu.append(item);
    document.body.append(menu);

    const session = startMessageStars(context());
    document.querySelector<HTMLButtonElement>(".vpp-stars-toggle")?.click();
    expect(document.querySelector(".vpp-stars-toggle")).toBeTruthy();
    expect(document.querySelector(".vpp-stars-panel")).toBeTruthy();
    expect(document.querySelector(".vpp-stars-bubble")).toBeNull();
    expect(menu.querySelectorAll(".vpp-stars-menu-entry")).toHaveLength(1);
    expect(menu.querySelectorAll(".vpp-stars-menu-item")).toHaveLength(1);

    session.stop();
    expect(document.querySelectorAll(chrome)).toHaveLength(0);

    session.paint();
    more?.dispatchEvent(new Event("pointerover", { bubbles: true }));
    document.body.append(document.createElement("div"));
    expect(document.querySelectorAll(chrome)).toHaveLength(0);
  });

  test("stop() also removes a hover-toolbar star and does not resurrect it", () => {
    mount();
    const session = startMessageStars(context({ starInMoreMenu: false }));
    expect(document.querySelector(".vpp-stars-bubble")).toBeTruthy();
    session.stop();
    expect(document.querySelectorAll(chrome)).toHaveLength(0);
    session.paint();
    expect(document.querySelectorAll(chrome)).toHaveLength(0);
  });
});
