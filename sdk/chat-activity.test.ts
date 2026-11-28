import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import {
	agentPreviewOf,
	agentTitleOf,
	createChatMonitor,
	diffFinishes,
	indexSnapshots,
	isLiveAgent,
	isLiveFacts,
	navigateToChat,
	readFiberFacts,
	snapshotChats,
} from "./chat-activity.ts";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

afterEach(() => {
	document.body.innerHTML = "";
});

function agentButton(
	id: string,
	options: {
		name?: string;
		preview?: string;
		current?: boolean;
		composing?: boolean;
		awaiting?: boolean;
		fiber?: Record<string, unknown>;
	} = {},
): HTMLButtonElement {
	const btn = document.createElement("button");
	btn.setAttribute("data-agent-id", id);
	if (options.current) {
		btn.setAttribute("aria-current", "page");
		btn.setAttribute("data-active", "true");
	}
	if (options.composing) btn.setAttribute("data-composing", "true");
	if (options.awaiting) btn.setAttribute("data-awaiting", "true");
	const name = document.createElement("span");
	name.className = "sand-agent-item__name";
	name.textContent = options.name ?? id;
	const preview = document.createElement("span");
	preview.className = "sand-agent-item__preview";
	preview.textContent = options.preview ?? "";
	btn.append(name, preview);
	if (options.fiber) {
		Object.defineProperty(btn, "__reactFiber$test", {
			value: { memoizedProps: options.fiber },
			configurable: true,
		});
	}
	return btn;
}

function mount(buttons: HTMLButtonElement[], typing = false): HTMLElement {
	const aside = document.createElement("aside");
	aside.className = "sand-agents-sidebar";
	for (const button of buttons) aside.append(button);
	if (typing) {
		const dots = document.createElement("span");
		dots.className = "sand-message-typing";
		document.body.append(dots);
	}
	document.body.append(aside);
	return aside;
}

describe("isLiveFacts", () => {
	test("treats running or composing as live, and awaiting as not live", () => {
		expect(isLiveFacts({ isRunning: true })).toBe(true);
		expect(isLiveFacts({ isWorking: true })).toBe(true);
		expect(isLiveFacts({ isComposingMessage: true })).toBe(true);
		expect(isLiveFacts({ isTyping: true })).toBe(true);
		expect(isLiveFacts({ isRunning: true, awaitingUserResponse: "question" })).toBe(false);
		expect(isLiveFacts({})).toBe(false);
	});
});

describe("sidebar snapshots", () => {
	test("reads title, preview, current, and data-composing", () => {
		mount([
			agentButton("alpha", { name: "Alpha", preview: "hello", current: true }),
			agentButton("beta", { name: "Beta", preview: "working on it", composing: true }),
		]);
		const snaps = snapshotChats(document);
		expect(snaps.map((s) => s.id)).toEqual(["alpha", "beta"]);
		expect(snaps[0]?.current).toBe(true);
		expect(snaps[0]?.live).toBe(false);
		expect(snaps[1]?.live).toBe(true);
		expect(agentTitleOf(snaps[1]!.button)).toBe("Beta");
		expect(agentPreviewOf(snaps[1]!.button)).toBe("working on it");
	});

	test("current transcript typing marks only the open chat live", () => {
		mount([
			agentButton("alpha", { name: "Alpha", current: true }),
			agentButton("beta", { name: "Beta" }),
		], true);
		const snaps = snapshotChats(document, true);
		expect(snaps[0]?.live).toBe(true);
		expect(snaps[1]?.live).toBe(false);
		expect(isLiveAgent(snaps[1]!.button, true)).toBe(false);
	});

	test("data-awaiting is not a finished-or-live generation", () => {
		const btn = agentButton("alpha", { awaiting: true, composing: true, fiber: { isWorking: true } });
		mount([btn]);
		expect(isLiveAgent(btn, true)).toBe(false);
		expect(snapshotChats(document)[0]?.awaiting).toBe(true);
		expect(snapshotChats(document)[0]?.live).toBe(false);
	});

	test("reads isWorking from the React fiber when the attribute is absent", () => {
		const btn = agentButton("alpha", { fiber: { isWorking: true } });
		mount([btn]);
		expect(readFiberFacts(btn)?.isWorking).toBe(true);
		expect(isLiveAgent(btn)).toBe(true);
	});

	test("navigateToChat clicks the matching sidebar button", () => {
		const beta = agentButton("beta", { name: "Beta" });
		let clicked = 0;
		beta.addEventListener("click", () => {
			clicked += 1;
		});
		mount([agentButton("alpha"), beta]);
		expect(navigateToChat("beta")).toBe(true);
		expect(clicked).toBe(1);
		expect(navigateToChat("missing")).toBe(false);
	});
});

describe("diffFinishes", () => {
	test("emits when a live chat goes idle, and skips the first seed and awaiting", () => {
		const live = agentButton("beta", { name: "Beta", preview: "almost", composing: true });
		const current = agentButton("alpha", { name: "Alpha", current: true });
		mount([current, live]);
		const first = snapshotChats(document);
		expect(diffFinishes(new Map(), first)).toEqual([]);

		live.removeAttribute("data-composing");
		live.querySelector(".sand-agent-item__preview")!.textContent = "done now";
		const second = snapshotChats(document);
		const finishes = diffFinishes(indexSnapshots(first), second);
		expect(finishes).toHaveLength(1);
		expect(finishes[0]?.id).toBe("beta");
		expect(finishes[0]?.current).toBe(false);
		expect(finishes[0]?.preview).toBe("done now");

		live.setAttribute("data-awaiting", "true");
		const third = snapshotChats(document);
		// from already-idle (second) to awaiting is not a live→idle finish
		expect(diffFinishes(indexSnapshots(second), third)).toHaveLength(0);
	});

	test("does not toast a chat that was never seen live", () => {
		mount([agentButton("alpha", { current: true }), agentButton("beta")]);
		const first = snapshotChats(document);
		const second = snapshotChats(document);
		expect(diffFinishes(indexSnapshots(first), second)).toHaveLength(0);
	});
});

describe("createChatMonitor", () => {
	test("first scan seeds with no finishes; a later scan reports a background finish", () => {
		const live = agentButton("beta", { composing: true });
		mount([agentButton("alpha", { current: true }), live]);
		const monitor = createChatMonitor({ root: document, intervalMs: 60_000 });
		const seed = monitor.scan();
		expect(seed.first).toBe(true);
		expect(seed.finishes).toHaveLength(0);
		live.removeAttribute("data-composing");
		const next = monitor.scan();
		expect(next.first).toBe(false);
		expect(next.finishes.map((e) => e.id)).toEqual(["beta"]);
		expect(next.finishes[0]?.current).toBe(false);
	});
});
