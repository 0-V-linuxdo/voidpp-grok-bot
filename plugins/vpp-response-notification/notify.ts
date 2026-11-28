import { navigateToChat } from "../../sdk/chat-activity.ts";
import { markUserGesture, playNotificationSound, warmDefaultChime } from "./sound.ts";

export interface NotifySettings {
  sound: boolean;
  soundUrl: string;
  browserNotification: boolean;
  onlyWhenHidden: boolean;
}

export interface NotifyPayload {
  id: string;
  title: string;
  preview: string;
}

export function windowIsBackground(doc: Document = document, win: Window = window): boolean {
  if (doc.visibilityState && doc.visibilityState !== "visible") return true;
  if (typeof doc.hidden === "boolean" && doc.hidden) return true;
  if (typeof win.document.hasFocus === "function" && !win.document.hasFocus()) return true;
  return false;
}

export function shouldNotify(settings: NotifySettings, hidden = windowIsBackground()): boolean {
  return !settings.onlyWhenHidden || hidden;
}

export function openChatFromNotification(id: string, navigate: (id: string) => boolean = navigateToChat, win: Window = window): boolean {
  try {
    win.focus();
  } catch {
    /* Electron may ignore */
  }
  return navigate(id);
}

export function showBrowserNotification(
  payload: NotifyPayload,
  options?: { navigate?: (id: string) => boolean; timeoutMs?: number },
): Notification | null {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return null;
  try {
    const n = new Notification(payload.title || "Reply finished", {
      body: (payload.preview || "Response complete.").slice(0, 140),
      silent: true,
    });
    n.onclick = () => {
      n.close();
      openChatFromNotification(payload.id, options?.navigate);
    };
    const timeoutMs = options?.timeoutMs ?? 6000;
    if (timeoutMs > 0) window.setTimeout(() => n.close(), timeoutMs);
    return n;
  } catch {
    return null;
  }
}

export function announceFinish(
  payload: NotifyPayload,
  settings: NotifySettings,
  options?: { hidden?: boolean; navigate?: (id: string) => boolean },
): boolean {
  if (!shouldNotify(settings, options?.hidden ?? windowIsBackground())) return false;
  if (settings.sound) playNotificationSound(settings.soundUrl);
  if (settings.browserNotification) showBrowserNotification(payload, { navigate: options?.navigate });
  return true;
}

export function onUserGesture(settings: NotifySettings): void {
  markUserGesture();
  if (settings.browserNotification && typeof Notification !== "undefined" && Notification.permission === "default") {
    void Notification.requestPermission();
  }
  if (settings.sound) warmDefaultChime();
}

export function bindGesture(settings: () => NotifySettings): () => void {
  const onEvent = () => onUserGesture(settings());
  const opts: AddEventListenerOptions = { capture: true, passive: true };
  for (const evt of ["pointerdown", "keydown", "touchstart"] as const) {
    addEventListener(evt, onEvent, opts);
  }
  return () => {
    for (const evt of ["pointerdown", "keydown", "touchstart"] as const) {
      removeEventListener(evt, onEvent, opts);
    }
  };
}
