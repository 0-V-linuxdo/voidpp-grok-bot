import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, num } from "../../sdk/dom.ts";
import { createChatMonitor, type ChatMonitor, type FinishEvent } from "../../sdk/chat-activity.ts";
import { createToastController, type ToastSettings } from "./toast.ts";

export { createToastController } from "./toast.ts";
export { createChatMonitor, diffFinishes, isLiveAgent, navigateToChat, snapshotChats } from "../../sdk/chat-activity.ts";

function settingsOf(ctx: PluginContext): ToastSettings {
  return {
    keepUntilDismissed: bool(ctx, "keepUntilDismissed", false),
    duration: num(ctx, "duration", 6),
    showPreview: bool(ctx, "showPreview", true),
  };
}

export function startCompleteToast(ctx: PluginContext, options?: { root?: ParentNode; navigate?: (id: string) => boolean; monitor?: ChatMonitor }) {
  const toast = createToastController({ navigate: options?.navigate, mount: options?.root ?? document.body });
  const monitor = options?.monitor ?? createChatMonitor({ root: options?.root, observeRoot: options?.root instanceof Node ? options.root : undefined });
  const onFinish = (event: FinishEvent) => {
    if (event.current) return;
    toast.show({ id: event.id, title: event.title, preview: event.preview }, settingsOf(ctx));
  };
  const stop = monitor.start(({ snaps, finishes }) => {
    for (const event of finishes) onFinish(event);
    const open = toast.id;
    if (open && snaps.some((snap) => snap.id === open && snap.current)) toast.hide();
  });
  const unsubKeep = ctx.settings.subscribe("keepUntilDismissed", () => {
    if (toast.id) toast.armTimer(settingsOf(ctx));
  });
  const unsubDur = ctx.settings.subscribe("duration", () => {
    if (toast.id) toast.armTimer(settingsOf(ctx));
  });
  return () => {
    unsubKeep();
    unsubDur();
    stop();
    toast.hide();
  };
}

globalThis.BetterGrokBot?.define("vpp-complete-toast", (ctx: PluginContext) => {
  const stop = startCompleteToast(ctx);
  return { stop };
});
