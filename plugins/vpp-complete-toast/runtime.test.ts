import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { PluginContext } from "@better-grok-bot/sdk";
import { createChatMonitor } from "../../sdk/chat-activity.ts";
import { startCompleteToast } from "./runtime.ts";
import { createToastController } from "./toast.ts";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

afterEach(() => {
	document.body.innerHTML = "";
});

function settings(values: Record<string, boolean | number | string> = {}): PluginContext {
	const store: Record<string, boolean | number | string> = {
		keepUntilDismissed: true,
		duration: 6,
		showPreview: true,
		...values,
	};
	return {
		id: "vpp-complete-toast",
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

describe("complete toast UI", () => {
	test("clicking the card navigates to that chat; X only dismisses", () => {
		const opened: string[] = [];
		const toast = createToastController({ navigate: (id) => (opened.push(id), true) });
		toast.show({ id: "beta", title: "Beta", preview: "all done" }, { keepUntilDismissed: true, duration: 6, showPreview: true });
		const host = document.querySelector(".vpp-ct-host");
		expect(host?.querySelector(".vpp-ct__title")?.textContent).toBe("Beta");
		expect(host?.querySelector(".vpp-ct__preview")?.textContent).toBe("all done");
		host?.querySelector<HTMLButtonElement>(".vpp-ct__x")?.click();
		expect(opened).toEqual([]);
		expect(document.querySelector(".vpp-ct-host")).toBeNull();

		toast.show({ id: "beta", title: "Beta", preview: "all done" }, { keepUntilDismissed: true, duration: 6, showPreview: true });
		document.querySelector<HTMLButtonElement>(".vpp-ct__main")?.click();
		expect(opened).toEqual(["beta"]);
		expect(document.querySelector(".vpp-ct-host")).toBeNull();
	});
});

describe("complete toast trigger", () => {
	test("toasts a background finish, not the open chat, and dismisses once that chat is opened", () => {
		const opened: string[] = [];
		const current = button("alpha", { name: "Alpha", current: true, composing: true });
		const background = button("beta", { name: "Beta", preview: "draft", composing: true });
		sidebar(current, background);
		const monitor = createChatMonitor({ root: document, intervalMs: 60_000 });
		const stop = startCompleteToast(settings(), { monitor, navigate: (id) => (opened.push(id), true) });
		try {
			expect(document.querySelector(".vpp-ct-host")).toBeNull();
			current.removeAttribute("data-composing");
			monitor.flush();
			expect(document.querySelector(".vpp-ct-host")).toBeNull();

			background.removeAttribute("data-composing");
			background.querySelector(".sand-agent-item__preview")!.textContent = "finished reply";
			monitor.flush();
			expect(document.querySelector(".vpp-ct__title")?.textContent).toBe("Beta");
			expect(document.querySelector(".vpp-ct__preview")?.textContent).toBe("finished reply");

			current.removeAttribute("aria-current");
			current.removeAttribute("data-active");
			background.setAttribute("aria-current", "page");
			background.setAttribute("data-active", "true");
			monitor.flush();
			expect(document.querySelector(".vpp-ct-host")).toBeNull();
			expect(opened).toEqual([]);
		} finally {
			stop();
		}
	});
});
