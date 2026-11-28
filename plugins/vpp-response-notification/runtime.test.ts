import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { PluginContext } from "@better-grok-bot/sdk";
import { createChatMonitor } from "../../sdk/chat-activity.ts";
import { announceFinish, openChatFromNotification, shouldNotify } from "./notify.ts";
import { startResponseNotification } from "./runtime.ts";
import { markUserGesture, playNotificationSound, resetSoundForTests } from "./sound.ts";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

afterEach(() => {
	document.body.innerHTML = "";
	resetSoundForTests();
});

function settings(values: Record<string, boolean | number | string> = {}): PluginContext {
	const store: Record<string, boolean | number | string> = {
		sound: false,
		soundUrl: "",
		browserNotification: true,
		onlyWhenHidden: true,
		...values,
	};
	return {
		id: "vpp-response-notification",
		log: { info() {}, warn() {}, error() {} },
		storage: { get: <T>(_k: string, fallback: T) => fallback, set() {}, subscribe: () => () => {} },
		settings: {
			get: (key) => store[key] as boolean | number | string,
			set: (key, value) => {
				store[key] = value;
			},
			subscribe: () => () => {},
		},
		app: { client: null, onClient: () => () => {} },
	};
}

function button(id: string, options: { name?: string; preview?: string; current?: boolean; composing?: boolean } = {}): HTMLButtonElement {
	const btn = document.createElement("button");
	btn.setAttribute("data-agent-id", id);
	if (options.current) {
		btn.setAttribute("aria-current", "page");
		btn.setAttribute("data-active", "true");
	}
	if (options.composing) btn.setAttribute("data-composing", "true");
	const name = document.createElement("span");
	name.className = "sand-agent-item__name";
	name.textContent = options.name ?? id;
	const preview = document.createElement("span");
	preview.className = "sand-agent-item__preview";
	preview.textContent = options.preview ?? "";
	btn.append(name, preview);
	return btn;
}

function sidebar(...buttons: HTMLButtonElement[]): void {
	const aside = document.createElement("aside");
	aside.className = "sand-agents-sidebar";
	aside.append(...buttons);
	document.body.append(aside);
}

type FakeNote = Notification & { title: string; body: string };
function stubNotification(): { shown: FakeNote[]; restore: () => void } {
	const shown: FakeNote[] = [];
	const previous = globalThis.Notification;
	function Fake(this: FakeNote, title: string, init?: NotificationOptions) {
		this.title = title;
		this.body = String(init?.body ?? "");
		this.onclick = null;
		this.close = () => undefined;
		shown.push(this);
	}
	(Fake as unknown as { permission: NotificationPermission }).permission = "granted";
	globalThis.Notification = Fake as unknown as typeof Notification;
	return {
		shown,
		restore: () => {
			globalThis.Notification = previous;
		},
	};
}

describe("shouldNotify", () => {
	test("defaults to only when the window is in the background", () => {
		expect(shouldNotify({ sound: true, soundUrl: "", browserNotification: true, onlyWhenHidden: true }, false)).toBe(false);
		expect(shouldNotify({ sound: true, soundUrl: "", browserNotification: true, onlyWhenHidden: true }, true)).toBe(true);
		expect(shouldNotify({ sound: true, soundUrl: "", browserNotification: true, onlyWhenHidden: false }, false)).toBe(true);
	});
});

describe("notification click", () => {
	test("opens the corresponding chat and focuses the window", () => {
		const opened: string[] = [];
		const focused: string[] = [];
		const win = { focus: () => focused.push("focus") } as unknown as Window;
		expect(openChatFromNotification("beta", (id) => (opened.push(id), true), win)).toBe(true);
		expect(opened).toEqual(["beta"]);
		expect(focused).toEqual(["focus"]);
	});
});

describe("announceFinish", () => {
	test("shows a notification whose click navigates, and skips when the window is visible", () => {
		const opened: string[] = [];
		const stub = stubNotification();
		try {
			expect(
				announceFinish(
					{ id: "beta", title: "Beta", preview: "done" },
					{ sound: false, soundUrl: "", browserNotification: true, onlyWhenHidden: true },
					{ hidden: false, navigate: (id) => (opened.push(id), true) },
				),
			).toBe(false);
			expect(stub.shown).toHaveLength(0);

			expect(
				announceFinish(
					{ id: "beta", title: "Beta", preview: "done" },
					{ sound: false, soundUrl: "", browserNotification: true, onlyWhenHidden: true },
					{ hidden: true, navigate: (id) => (opened.push(id), true) },
				),
			).toBe(true);
			expect(stub.shown).toHaveLength(1);
			expect(stub.shown[0]?.title).toBe("Beta");
			expect(stub.shown[0]?.body).toBe("done");
			stub.shown[0]?.onclick?.(new Event("click"));
			expect(opened).toEqual(["beta"]);
		} finally {
			stub.restore();
		}
	});
});

describe("response notification trigger", () => {
	test("notifies a background chat finish when hidden, and the notification click opens that chat", () => {
		const opened: string[] = [];
		const stub = stubNotification();
		try {
			const current = button("alpha", { name: "Alpha", current: true });
			const background = button("beta", { name: "Beta", preview: "draft", composing: true });
			sidebar(current, background);
			const monitor = createChatMonitor({ root: document, intervalMs: 60_000 });
			const stop = startResponseNotification(settings(), {
				monitor,
				bind: false,
				hidden: () => true,
				navigate: (id) => (opened.push(id), true),
			});
			try {
				expect(stub.shown).toHaveLength(0);
				background.removeAttribute("data-composing");
				background.querySelector(".sand-agent-item__preview")!.textContent = "finished reply";
				monitor.flush();
				expect(stub.shown).toHaveLength(1);
				expect(stub.shown[0]?.title).toBe("Beta");
				expect(stub.shown[0]?.body).toBe("finished reply");
				stub.shown[0]?.onclick?.(new Event("click"));
				expect(opened).toEqual(["beta"]);
			} finally {
				stop();
			}
		} finally {
			stub.restore();
		}
	});

	test("does not notify a visible-window finish when onlyWhenHidden is on", () => {
		const stub = stubNotification();
		try {
			const background = button("beta", { name: "Beta", composing: true });
			sidebar(button("alpha", { name: "Alpha", current: true }), background);
			const monitor = createChatMonitor({ root: document, intervalMs: 60_000 });
			const stop = startResponseNotification(settings(), {
				monitor,
				bind: false,
				hidden: () => false,
				navigate: () => true,
			});
			try {
				background.removeAttribute("data-composing");
				monitor.flush();
				expect(stub.shown).toHaveLength(0);
			} finally {
				stop();
			}
		} finally {
			stub.restore();
		}
	});
});

describe("custom sound", () => {
	test("does not play before a user gesture, then plays the given URL after one", async () => {
		const urls: string[] = [];
		class FakeCtx {
			state = "running";
			destination = {};
			async resume() {
				return this;
			}
			async decodeAudioData(buf: ArrayBuffer) {
				return { duration: 1, byteLength: buf.byteLength } as unknown as AudioBuffer;
			}
			createBufferSource() {
				return { buffer: null as AudioBuffer | null, connect() {}, start() {} };
			}
			createGain() {
				return { gain: { value: 0 }, connect() {} };
			}
			close() {
				return Promise.resolve();
			}
		}
		const previous = window.AudioContext;
		window.AudioContext = FakeCtx as unknown as typeof AudioContext;
		const originalFetch = globalThis.fetch;
		globalThis.fetch = (async (input: RequestInfo | URL) => {
			urls.push(String(input));
			return new Response(new Uint8Array([1, 2, 3]));
		}) as typeof fetch;
		try {
			await playNotificationSound("https://example.com/ding.mp3");
			expect(urls).toEqual([]);
			markUserGesture();
			await playNotificationSound("https://example.com/ding.mp3");
			expect(urls).toEqual(["https://example.com/ding.mp3"]);
		} finally {
			window.AudioContext = previous;
			globalThis.fetch = originalFetch;
		}
	});
});
