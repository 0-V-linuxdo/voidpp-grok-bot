import { GlobalRegistrator } from "../../better-grok-bot/node_modules/@happy-dom/global-registrator/lib/index.js";

/** Happy DOM for community-plugin tests. Safe to call from more than one file in the same process. */
export function registerTestDom(): void {
  if (typeof globalThis.document !== "undefined") return;
  GlobalRegistrator.register();
}
