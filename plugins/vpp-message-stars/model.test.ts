import { describe, expect, test } from "bun:test";
import { pickHeaderAnchor } from "./header.ts";
import { clipSnippet, groupStars, normalizeStars, type StarredMessage, starKey, starsForConversation } from "./model.ts";
import { createStarStore } from "./store.ts";
import type { PluginStorage } from "@better-grok-bot/sdk";

function star(partial: Partial<StarredMessage> & Pick<StarredMessage, "conversationId" | "messageId">): StarredMessage {
  return {
    role: "assistant",
    snippet: partial.messageId,
    starredAt: 1,
    ...partial,
  };
}

function memoryStorage(initial: unknown = []): { storage: PluginStorage; data: Map<string, unknown> } {
  const data = new Map<string, unknown>([["stars", initial]]);
  const listeners = new Map<string, Set<() => void>>();
  const storage: PluginStorage = {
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
  return { storage, data };
}

describe("message stars model", () => {
  test("key is conversation plus message, never an index", () => {
    expect(starKey("c1", "m2")).toBe("c1:m2");
  });

  test("snippet clips on a character boundary", () => {
    expect(clipSnippet("  hello   world ")).toBe("hello world");
    expect(clipSnippet("a".repeat(61)).endsWith("…")).toBe(true);
    expect(clipSnippet("a".repeat(61)).length).toBe(61);
  });

  test("current chat follows the leaf, other chats sort by newest star", () => {
    const groups = groupStars(
      [
        star({ conversationId: "cur", messageId: "late", starredAt: 10 }),
        star({ conversationId: "cur", messageId: "early", starredAt: 50 }),
        star({ conversationId: "cur", messageId: "off", starredAt: 40 }),
        star({ conversationId: "old", messageId: "a", starredAt: 5, conversationTitle: "Old" }),
        star({ conversationId: "new", messageId: "b", starredAt: 80, conversationTitle: "New" }),
        star({ conversationId: "gone", messageId: "c", starredAt: 3, conversationTitle: "Gone" }),
      ],
      "cur",
      ["early", "late"],
      { cur: "Now" },
      new Set(["cur", "old", "new"]),
    );
    expect(groups.map((group) => group.conversationId)).toEqual(["cur", "new", "old", "gone"]);
    expect(groups[0]?.items.map((item) => item.messageId)).toEqual(["early", "late", "off"]);
    expect(groups[0]?.title).toBe("Now");
    expect(groups[0]?.current).toBe(true);
    expect(groups[3]?.missing).toBe(true);
    expect(groups[1]?.missing).toBe(false);
  });

  test("header list is the current conversation only", () => {
    const list = [
      star({ conversationId: "current1", messageId: "m-current" }),
      star({ conversationId: "otherchat", messageId: "m-other" }),
    ];
    expect(starsForConversation(list, "current1").map((item) => item.messageId)).toEqual(["m-current"]);
    expect(starsForConversation(list, "")).toEqual([]);
    const groups = groupStars(starsForConversation(list, "current1"), "current1", ["m-current"], {}, null);
    expect(groups.map((group) => group.conversationId)).toEqual(["current1"]);
  });

  test("normalizeStars drops incomplete rows and duplicates", () => {
    expect(normalizeStars("nope")).toEqual([]);
    const list = normalizeStars([
      { conversationId: "c", messageId: "m1", role: "user", snippet: "hi", starredAt: 3 },
      { conversationId: "c", messageId: "m1", role: "assistant", snippet: "dup" },
      { conversationId: "", messageId: "x" },
      null,
    ]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ conversationId: "c", messageId: "m1", role: "user", snippet: "hi", starredAt: 3 });
  });
});

describe("star store", () => {
  test("put and drop persist through a reload of the same storage", () => {
    const { storage, data } = memoryStorage();
    const first = createStarStore(storage, () => {});
    first.putStar(star({ conversationId: "chat-a", messageId: "m1", snippet: "hello", starredAt: 9 }));
    first.putStar(star({ conversationId: "chat-b", messageId: "m2", snippet: "other", starredAt: 10 }));
    first.dropStar("chat-b", "m2");
    first.stop();

    const saved = data.get("stars");
    expect(Array.isArray(saved)).toBe(true);
    const second = createStarStore(storage, () => {});
    expect(second.hasStar("chat-a", "m1")).toBe(true);
    expect(second.hasStar("chat-b", "m2")).toBe(false);
    expect(second.stars().map((item) => item.messageId)).toEqual(["m1"]);
    second.stop();
  });
});

describe("header star anchor", () => {
  test("docks immediately left of conversation search when it is present", () => {
    const buttons = [
      { label: "Search this conversation" },
      { label: "More" },
      { label: "Share" },
    ];
    expect(buttons[pickHeaderAnchor(buttons)]?.label).toBe("Search this conversation");
  });

  test("recognizes the short Search label too", () => {
    const buttons = [
      { label: "Search" },
      { label: "Share" },
    ];
    expect(buttons[pickHeaderAnchor(buttons)]?.label).toBe("Search");
  });

  test("falls back to More, then Share, then the last native button when search is missing", () => {
    expect(pickHeaderAnchor([{ label: "More" }, { label: "Share" }])).toBe(0);
    expect(pickHeaderAnchor([{ label: "Share" }])).toBe(0);
    expect(pickHeaderAnchor([{ label: "Export" }])).toBe(0);
  });

  test("ignores skipped plugin buttons and still prefers Search", () => {
    const buttons = [
      { label: "Starred messages", skipped: true },
      { label: "Search this conversation" },
      { label: "Share" },
    ];
    expect(buttons[pickHeaderAnchor(buttons)]?.label).toBe("Search this conversation");
  });
});
