import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-export-chat",
  name: "Export Chat",
  description: "Export the conversation as JSON, Markdown, plain text, or HTML from the chat header or the conversation menu.",
  version: "0.2.6",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  styles: "styles.css",
  settings: {
    showButton: {
      type: "boolean",
      label: "Show Export in chat header",
      default: true,
    },
  },
});
