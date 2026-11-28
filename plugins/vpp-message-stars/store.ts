import type { PluginStorage } from "@better-grok-bot/sdk";
import { type StarredMessage, normalizeStars, starKey } from "./model.ts";

export const STORAGE_KEY = "stars";

export interface StarStore {
  stars(): StarredMessage[];
  hasStar(conversationId: string, messageId: string): boolean;
  putStar(item: StarredMessage): void;
  dropStar(conversationId: string, messageId: string): void;
  reload(): void;
  stop(): void;
}

export function createStarStore(storage: PluginStorage, onChange: () => void, key = STORAGE_KEY): StarStore {
  let disk = normalizeStars(storage.get<unknown>(key, []));
  const unsub = storage.subscribe(key, () => {
    disk = normalizeStars(storage.get<unknown>(key, []));
    onChange();
  });

  const write = () => {
    storage.set(key, disk, { requirePersistence: true });
    onChange();
  };

  return {
    stars: () => disk.slice(),
    hasStar(conversationId, messageId) {
      return disk.some((item) => item.conversationId === conversationId && item.messageId === messageId);
    },
    putStar(item) {
      const keyOf = starKey(item.conversationId, item.messageId);
      disk = disk.filter((row) => starKey(row.conversationId, row.messageId) !== keyOf);
      disk.push(item);
      write();
    },
    dropStar(conversationId, messageId) {
      const next = disk.filter((row) => starKey(row.conversationId, row.messageId) !== starKey(conversationId, messageId));
      if (next.length === disk.length) return;
      disk = next;
      write();
    },
    reload() {
      disk = normalizeStars(storage.get<unknown>(key, []));
      onChange();
    },
    stop() {
      unsub();
    },
  };
}
