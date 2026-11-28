import { navigateToChat } from "../../sdk/chat-activity.ts";

export const HOST_CLASS = "vpp-ct-host";
export const DURATION_MAX = 20;
export const PREVIEW_MAX = 120;

export interface ToastSettings {
	keepUntilDismissed: boolean;
	duration: number;
	showPreview: boolean;
}

export interface ToastModel {
	id: string;
	title: string;
	preview: string;
}

const NS = "http://www.w3.org/2000/svg";

function clampDuration(seconds: number): number {
	if (!Number.isFinite(seconds)) return 6;
	return Math.min(DURATION_MAX, Math.max(0, seconds));
}

function svgIcon(kind: "check" | "x"): SVGSVGElement {
	const svg = document.createElementNS(NS, "svg");
	svg.setAttribute("aria-hidden", "true");
	if (kind === "check") {
		svg.setAttribute("viewBox", "0 0 24 24");
		svg.setAttribute("width", "16");
		svg.setAttribute("height", "16");
		svg.setAttribute("fill", "none");
		svg.setAttribute("stroke", "currentColor");
		svg.setAttribute("stroke-width", "2");
		svg.setAttribute("stroke-linecap", "round");
		svg.setAttribute("stroke-linejoin", "round");
		const circle = document.createElementNS(NS, "circle");
		circle.setAttribute("cx", "12");
		circle.setAttribute("cy", "12");
		circle.setAttribute("r", "10");
		const path = document.createElementNS(NS, "path");
		path.setAttribute("d", "m9 12 2 2 4-4");
		svg.append(circle, path);
		return svg;
	}
	svg.setAttribute("viewBox", "0 0 15 15");
	svg.setAttribute("width", "14");
	svg.setAttribute("height", "14");
	svg.setAttribute("fill", "currentColor");
	const path = document.createElementNS(NS, "path");
	path.setAttribute("fill-rule", "evenodd");
	path.setAttribute("clip-rule", "evenodd");
	path.setAttribute(
		"d",
		"M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z",
	);
	svg.append(path);
	return svg;
}

export function createToastController(options?: { navigate?: (id: string) => boolean; mount?: ParentNode }) {
	let toast: ToastModel | null = null;
	let host: HTMLElement | null = null;
	let hideTimer: ReturnType<typeof setTimeout> | undefined;
	let hideAt = 0;
	let remain = 0;
	let paused = false;
	let keys: AbortController | null = null;
	const navigate = options?.navigate ?? ((id: string) => navigateToChat(id));

	const clearTimer = () => {
		if (hideTimer) clearTimeout(hideTimer);
		hideTimer = undefined;
		paused = false;
		remain = 0;
	};

	const hide = () => {
		clearTimer();
		keys?.abort();
		keys = null;
		toast = null;
		host?.remove();
		host = null;
	};

	const shouldPersist = (settings: ToastSettings) => settings.keepUntilDismissed || clampDuration(settings.duration) <= 0;

	const armTimer = (settings: ToastSettings) => {
		clearTimer();
		if (!host || shouldPersist(settings)) return;
		const ms = clampDuration(settings.duration) * 1000;
		hideAt = Date.now() + ms;
		hideTimer = setTimeout(hide, ms);
	};

	const pauseTimer = () => {
		if (!hideTimer) return;
		remain = Math.max(0, hideAt - Date.now());
		clearTimeout(hideTimer);
		hideTimer = undefined;
		paused = true;
	};

	const resumeTimer = (settings: ToastSettings) => {
		if (!paused) return;
		paused = false;
		if (remain <= 0) {
			hide();
			return;
		}
		hideAt = Date.now() + remain;
		hideTimer = setTimeout(hide, remain);
		void settings;
	};

	const show = (model: ToastModel, settings: ToastSettings) => {
		const titleText = model.title || "Chat";
		const preview = settings.showPreview ? model.preview.slice(0, PREVIEW_MAX) : "";
		const subText = preview || "Reply finished";
		if (toast?.id === model.id && host?.isConnected) {
			toast = model;
			const title = host.querySelector(".vpp-ct__title");
			const sub = host.querySelector(".vpp-ct__preview");
			if (title) title.textContent = titleText;
			if (sub) sub.textContent = subText;
			return;
		}
		hide();
		toast = model;
		const root = document.createElement("div");
		root.className = HOST_CLASS;
		root.setAttribute("role", "status");
		root.setAttribute("aria-live", "polite");
		const card = document.createElement("div");
		card.className = "vpp-ct";
		const main = document.createElement("button");
		main.type = "button";
		main.className = "vpp-ct__main";
		const icon = document.createElement("span");
		icon.className = "vpp-ct__icon";
		icon.append(svgIcon("check"));
		const body = document.createElement("span");
		body.className = "vpp-ct__body";
		const title = document.createElement("span");
		title.className = "vpp-ct__title";
		title.textContent = titleText;
		const sub = document.createElement("span");
		sub.className = "vpp-ct__preview";
		sub.textContent = subText;
		body.append(title, sub);
		main.append(icon, body);
		const x = document.createElement("button");
		x.type = "button";
		x.className = "vpp-ct__x";
		x.setAttribute("aria-label", "Dismiss");
		x.append(svgIcon("x"));
		card.append(main, x);
		root.append(card);
		keys = new AbortController();
		const { signal } = keys;
		main.addEventListener(
			"click",
			() => {
				const id = toast?.id ?? model.id;
				hide();
				navigate(id);
			},
			{ signal },
		);
		x.addEventListener(
			"click",
			(event) => {
				event.stopPropagation();
				hide();
			},
			{ signal },
		);
		root.addEventListener("pointerenter", pauseTimer, { signal });
		root.addEventListener("pointerleave", () => resumeTimer(settings), { signal });
		(options?.mount ?? document.body ?? document.documentElement).append(root);
		host = root;
		armTimer(settings);
	};

	return {
		show,
		hide,
		armTimer,
		get id() {
			return toast?.id ?? null;
		},
		get host() {
			return host;
		},
	};
}
