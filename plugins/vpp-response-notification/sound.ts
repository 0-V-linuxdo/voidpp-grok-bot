import { DEFAULT_CHIME } from "./default-chime.ts";

const SAMPLE_VOLUME = 0.5;

let userGestured = false;
let audioCtx: AudioContext | null = null;
const buffers = new Map<string, AudioBuffer>();

export function markUserGesture(): void {
  userGestured = true;
}

export function hasUserGesture(): boolean {
  return userGestured;
}

export function resetSoundForTests(): void {
  userGestured = false;
  buffers.clear();
  if (audioCtx && audioCtx.state !== "closed") void audioCtx.close();
  audioCtx = null;
}

function getCtx(): AudioContext | null {
  if (audioCtx && audioCtx.state !== "closed") return audioCtx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    audioCtx = new AC();
    return audioCtx;
  } catch {
    audioCtx = null;
    return null;
  }
}

function dataUriToBuffer(uri: string): ArrayBuffer {
  const bin = atob(uri.slice(uri.indexOf(",") + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function loadBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer> {
  const cached = buffers.get(url);
  if (cached) return cached;
  const raw = url.startsWith("data:") ? dataUriToBuffer(url) : await (await fetch(url)).arrayBuffer();
  const buf = await ctx.decodeAudioData(raw.slice(0));
  buffers.set(url, buf);
  return buf;
}

function playBuffer(ctx: AudioContext, buf: AudioBuffer): void {
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buf;
  gain.gain.value = SAMPLE_VOLUME;
  src.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

function playUrl(ctx: AudioContext, url: string): Promise<void> {
  return loadBuffer(ctx, url).then(
    (buf) => {
      playBuffer(ctx, buf);
    },
    () => {
      if (url === DEFAULT_CHIME) return;
      return loadBuffer(ctx, DEFAULT_CHIME).then((buf) => playBuffer(ctx, buf), () => undefined);
    },
  );
}

export function warmDefaultChime(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const warm = () => {
    void loadBuffer(ctx, DEFAULT_CHIME);
  };
  if (ctx.state === "suspended") void ctx.resume().then(warm);
  else warm();
}

export function playNotificationSound(soundUrl = ""): Promise<void> {
  if (!userGestured) return Promise.resolve();
  const ctx = getCtx();
  if (!ctx) return Promise.resolve();
  const url = soundUrl.trim() || DEFAULT_CHIME;
  if (ctx.state === "suspended") return ctx.resume().then(() => playUrl(ctx, url));
  return playUrl(ctx, url);
}

export { DEFAULT_CHIME };
