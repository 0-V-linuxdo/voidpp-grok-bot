import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-message-stars",
  name: "Message Stars",
  description: "Star any message from its More menu (default) or hover toolbar. Starred marks turn orange, and the star immediately left of conversation search opens this chat's list.",
  version: "0.1.6",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  styles: "styles.css",
  settings: {
    showInHeader: {
      type: "boolean",
      label: "Show starred list in the chat header",
      description: "Place a star immediately to the left of the conversation search button. Hover or click it to open this chat's starred messages.",
      default: true,
    },
    starInMoreMenu: {
      type: "boolean",
      label: "Put Star in the message More menu",
      description: "When on, Star/Unstar appears inside the three-dot overflow menu on each message, not as a separate hover-toolbar button. The header list stays left of search.",
      default: true,
    },
  },
});
