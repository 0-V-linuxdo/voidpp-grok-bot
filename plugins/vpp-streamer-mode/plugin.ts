import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-streamer-mode",
  name: "Streamer Mode",
  description: "Blur personal information for privacy while streaming.",
  version: "0.2.2",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  styles: "styles.css",
  settings: {
    sidebarAvatar: {
      type: "boolean",
      label: "Blur your avatar in the sidebar",
      default: true,
    },
    sidebarName: {
      type: "boolean",
      label: "Blur your name in the sidebar",
      default: true,
    },
    accountAvatar: {
      type: "boolean",
      label: "Blur your avatar in Settings",
      default: true,
    },
    accountName: {
      type: "boolean",
      label: "Blur your name in Settings",
      default: true,
    },
    accountEmail: {
      type: "boolean",
      label: "Blur your email in Settings",
      default: true,
    },
    accountId: {
      type: "boolean",
      label: "Blur account id in Settings",
      default: true,
    },
    folders: {
      type: "boolean",
      label: "Blur folder names in the sidebar",
      default: true,
    },
    conversations: {
      type: "boolean",
      label: "Blur bot names, previews, and the chat title",
      default: true,
    },
  },
});
