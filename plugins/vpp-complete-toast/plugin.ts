import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-complete-toast",
  name: "Complete Toast",
  description: "In-app toast when a bot finishes a reply while you are in another chat. Click the toast to open that chat.",
  version: "0.2.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  styles: "styles.css",
  settings: {
    keepUntilDismissed: {
      type: "boolean",
      label: "Keep until dismissed",
      description: "Don't auto-close the toast. Dismiss with X, or by opening the chat.",
      default: false,
    },
    duration: {
      type: "number",
      label: "Auto-close seconds",
      description: "Seconds before the toast closes. Ignored when Keep until dismissed is on.",
      default: 6,
      min: 0,
      max: 20,
      step: 1,
    },
    showPreview: {
      type: "boolean",
      label: "Show reply preview",
      description: "Show a short preview of the finished reply.",
      default: true,
    },
  },
});
