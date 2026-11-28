import type { PluginContext } from "@better-grok-bot/sdk";
import { bool, str } from "../../sdk/dom.ts";
import { createChatMonitor, type ChatMonitor } from "../../sdk/chat-activity.ts";
import { announceFinish, bindGesture, type NotifySettings } from "./notify.ts";

export { announceFinish, bindGesture, openChatFromNotification, shouldNotify, windowIsBackground } from "./notify.ts";
export { createChatMonitor, diffFinishes, isLiveAgent, navigateToChat, snapshotChats } from "../../sdk/chat-activity.ts";
export { playNotificationSound, markUserGesture } from "./sound.ts";

export function settingsOf(ctx: PluginContext): NotifySettings {
  return {
    sound: bool(ctx, "sound", true),
    soundUrl: str(ctx, "soundUrl", ""),
    browserNotification: bool(ctx, "browserNotification", true),
    onlyWhenHidden: bool(ctx, "onlyWhenHidden", true),
  };
}

export function startResponseNotification(ctx: PluginContext, options?: { root?: ParentNode; navigate?: (id: string) => boolean; hidden?: () => boolean; monitor?: ChatMonitor; bind?: boolean }) {
  const unbind = options?.bind === false ? () => {} : bindGesture(() => settingsOf(ctx));
  const monitor = options?.monitor ?? createChatMonitor({ root: options?.root, observeRoot: options?.root instanceof Node ? options.root : undefined });
  const stop = monitor.start(({ finishes }) => {
    const settings = settingsOf(ctx);
    const hidden = options?.hidden?.() ?? undefined;
    for (const event of finishes) {
      announceFinish(
        { id: event.id, title: event.title || "Reply finished", preview: event.preview },
        settings,
        { hidden, navigate: options?.navigate },
      );
    }
  });
  return () => {
    unbind();
    stop();
  };
}

globalThis.BetterGrokBot?.define("vpp-response-notification", (ctx: PluginContext) => {
  const stop = startResponseNotification(ctx);
  return { stop };
});
