import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
	id: "vpp-cleaner",
	name: "Cleaner",
	description: "Hide upgrade nags, the mobile download promo, and the Settings → General unified-plan card.",
	version: "0.1.3",
	authors: AUTHORS,
	license: LICENSE,
	homepage: HOMEPAGE,
	apiVersion: 1,
	runtime: "runtime.ts",
	settings: {
		hideUpgrade: {
			type: "boolean",
			label: "Hide upgrade / plan nags",
			default: true,
		},
		hideMobilePromo: {
			type: "boolean",
			label: "Hide Get Grok Bot for mobile",
			default: true,
		},
		hideUnifyUpsell: {
			type: "boolean",
			label: "Hide Settings → General plan card",
			default: true,
		},
	},
});
