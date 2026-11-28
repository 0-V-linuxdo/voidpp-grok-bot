/**
 * Official Grok Bot 1.3.0 has no grok.com ResponseStore / RoutingStore.
 * Background replies are reflected on sidebar `button[data-agent-id]`:
 * `data-composing` (bot is writing), React `isWorking` / `isRunning` on the
 * item fiber, and `.sand-message-typing` in the open transcript only.
 * Opening a chat is a click on that same button. `data-awaiting` means the
 * bot is blocked on the user, not a finished reply.
 */

export const AGENT_BUTTON = "button[data-agent-id]";
export const TYPING = ".sand-message-typing";
export const PREVIEW_MAX = 120;

const LIVE_SELECTORS = ".sand-agent-item__corner-ring, .sand-agent-item__activity";
const TITLE_SELECTORS = ".sand-agent-item__name, .sand-agent-item__title";
const PREVIEW_SELECTORS = ".sand-agent-item__preview, .sand-agent-item__activity, .sand-agent-item__caption";
const FIBER_WALK = 16;
const ATTRS = ["data-composing", "data-awaiting", "data-active", "aria-current"] as const;

export interface AgentFacts {
	isWorking?: boolean;
	isTyping?: boolean;
	isRunning?: boolean;
	isComposingMessage?: boolean;
	isRunningTurn?: boolean;
	awaitingUserResponse?: unknown;
}

export interface ChatSnapshot {
	id: string;
	title: string;
	preview: string;
	live: boolean;
	current: boolean;
	awaiting: boolean;
	button: HTMLElement;
}

export interface FinishEvent {
	id: string;
	title: string;
	preview: string;
	current: boolean;
	button: HTMLElement;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return value != null && typeof value === "object";
}

export function hasFlag(el: Element, name: string): boolean {
	const value = el.getAttribute(name);
	if (value === null) return false;
	return value !== "false";
}

export function isCurrentAgent(el: Element): boolean {
	return el.getAttribute("aria-current") === "page" || hasFlag(el, "data-active");
}

export function agentIdOf(el: Element): string {
	return (el.getAttribute("data-agent-id") ?? "").trim();
}

function tidy(text: string): string {
	return text.replace(/\s+/g, " ").trim();
}

export function agentTitleOf(el: Element): string {
	const named = el.querySelector(TITLE_SELECTORS);
	const text = tidy(named?.textContent ?? "");
	if (text) return text;
	const label = el.getAttribute("aria-label")?.split(",")[0]?.trim();
	return label || "Chat";
}

export function agentPreviewOf(el: Element, max = PREVIEW_MAX): string {
	const node = el.querySelector(PREVIEW_SELECTORS);
	const text = tidy(node?.textContent ?? "");
	if (!text) return "";
	return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function isLiveFacts(facts: AgentFacts): boolean {
	if (facts.awaitingUserResponse != null) return false;
	return !!(
		facts.isWorking ||
		facts.isTyping ||
		facts.isRunning ||
		facts.isRunningTurn ||
		facts.isComposingMessage
	);
}

function pickFacts(props: Record<string, unknown>): AgentFacts | null {
	const fromAgent = isRecord(props.agent)
		? props.agent
		: isRecord(props.rosterAgent)
			? props.rosterAgent
			: null;
	const source = fromAgent ?? props;
	const facts: AgentFacts = {};
	let hit = false;
	for (const key of ["isWorking", "isTyping", "isRunning", "isComposingMessage", "isRunningTurn"] as const) {
		if (typeof source[key] === "boolean") {
			facts[key] = source[key];
			hit = true;
		}
	}
	if ("awaitingUserResponse" in source) {
		facts.awaitingUserResponse = source.awaitingUserResponse;
		hit = true;
	}
	return hit ? facts : null;
}

function reactSlot(el: object, prefix: string): unknown {
	for (const key of Object.getOwnPropertyNames(el)) {
		if (key.startsWith(prefix)) return (el as Record<string, unknown>)[key];
	}
	return undefined;
}

export function readFiberFacts(el: Element): AgentFacts | null {
	let fiber: unknown = reactSlot(el, "__reactFiber$") ?? reactSlot(el, "__reactInternalInstance$");
	const props = reactSlot(el, "__reactProps$");
	if (isRecord(props)) {
		const fromProps = pickFacts(props);
		if (fromProps && isLiveFacts(fromProps)) return fromProps;
	}
	for (let depth = 0; depth < FIBER_WALK && isRecord(fiber); depth++) {
		for (const key of ["memoizedProps", "pendingProps"] as const) {
			const value = fiber[key];
			if (isRecord(value)) {
				const facts = pickFacts(value);
				if (facts) return facts;
			}
		}
		fiber = fiber.return;
	}
	return isRecord(props) ? pickFacts(props) : null;
}

export function transcriptIsTyping(root: ParentNode = document): boolean {
	return root.querySelector(TYPING) !== null;
}

export function isLiveAgent(el: Element, transcriptTyping = false): boolean {
	if (hasFlag(el, "data-awaiting")) return false;
	if (hasFlag(el, "data-composing")) return true;
	if (el.querySelector(LIVE_SELECTORS) !== null) return true;
	const facts = readFiberFacts(el);
	if (facts) {
		if (facts.awaitingUserResponse != null) return false;
		if (isLiveFacts(facts)) return true;
	}
	return transcriptTyping && isCurrentAgent(el);
}

export function listAgentButtons(root: ParentNode = document): HTMLElement[] {
	const scope = root.querySelector?.("aside.sand-agents-sidebar") ?? root;
	const seen = new Set<string>();
	const out: HTMLElement[] = [];
	for (const node of scope.querySelectorAll(AGENT_BUTTON)) {
		if (!(node instanceof HTMLElement)) continue;
		const id = agentIdOf(node);
		if (!id || seen.has(id)) continue;
		seen.add(id);
		out.push(node);
	}
	return out;
}

export function snapshotChats(root: ParentNode = document, transcriptTyping = transcriptIsTyping(root)): ChatSnapshot[] {
	return listAgentButtons(root).map((button) => {
		const awaiting = hasFlag(button, "data-awaiting");
		return {
			id: agentIdOf(button),
			title: agentTitleOf(button),
			preview: agentPreviewOf(button),
			live: !awaiting && isLiveAgent(button, transcriptTyping),
			current: isCurrentAgent(button),
			awaiting,
			button,
		};
	});
}

export function findAgentButton(id: string, root: ParentNode = document): HTMLElement | null {
	if (!id) return null;
	return listAgentButtons(root).find((button) => agentIdOf(button) === id) ?? null;
}

/** Open a bot/chat the way 1.3.0 does: click its sidebar row. */
export function navigateToChat(id: string, root: ParentNode = document): boolean {
	const button = findAgentButton(id, root);
	if (!button) return false;
	button.click();
	return true;
}

export function diffFinishes(prev: ReadonlyMap<string, ChatSnapshot>, next: readonly ChatSnapshot[]): FinishEvent[] {
	const finishes: FinishEvent[] = [];
	for (const snap of next) {
		const was = prev.get(snap.id);
		if (!was?.live) continue;
		if (snap.live || snap.awaiting) continue;
		finishes.push({
			id: snap.id,
			title: snap.title,
			preview: snap.preview || was.preview,
			current: snap.current,
			button: snap.button,
		});
	}
	return finishes;
}

export function indexSnapshots(snaps: readonly ChatSnapshot[]): Map<string, ChatSnapshot> {
	const map = new Map<string, ChatSnapshot>();
	for (const snap of snaps) map.set(snap.id, snap);
	return map;
}

export interface ScanResult {
	first: boolean;
	snaps: ChatSnapshot[];
	finishes: FinishEvent[];
}

export interface ChatMonitor {
	scan(): ScanResult;
	flush(): ScanResult;
	start(onTick: (result: ScanResult) => void): () => void;
	stop(): void;
}

export function createChatMonitor(options?: {
	root?: ParentNode;
	intervalMs?: number;
	observeRoot?: Node;
}): ChatMonitor {
	const root = options?.root ?? document;
	const intervalMs = options?.intervalMs ?? 250;
	let prev: Map<string, ChatSnapshot> | null = null;
	let timer: ReturnType<typeof setInterval> | undefined;
	let mo: MutationObserver | null = null;
	let raf = 0;
	let stopped = true;
	let listener: ((result: ScanResult) => void) | null = null;

	const scan = () => {
		const snaps = snapshotChats(root);
		const first = prev === null;
		const finishes = first ? [] : diffFinishes(prev, snaps);
		prev = indexSnapshots(snaps);
		return { first, snaps, finishes };
	};

	const flush = () => {
		const result = scan();
		listener?.(result);
		return result;
	};

	const stop = () => {
		stopped = true;
		listener = null;
		if (timer !== undefined) clearInterval(timer);
		timer = undefined;
		mo?.disconnect();
		mo = null;
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
	};

	return {
		scan,
		flush,
		start(onTick) {
			stop();
			stopped = false;
			listener = onTick;
			onTick(scan());
			const tick = () => {
				if (stopped) return;
				onTick(scan());
			};
			const schedule = () => {
				if (stopped || raf) return;
				raf = requestAnimationFrame(() => {
					raf = 0;
					tick();
				});
			};
			timer = setInterval(schedule, intervalMs);
			const target = options?.observeRoot ?? (root instanceof Node ? root : document.documentElement);
			mo = new MutationObserver(schedule);
			mo.observe(target, {
				childList: true,
				subtree: true,
				attributes: true,
				attributeFilter: [...ATTRS],
			});
			return stop;
		},
		stop,
	};
}
