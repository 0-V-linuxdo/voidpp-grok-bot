import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-user-quotes",
  name: "User Quotes",
  description: "Left bar and optional italics on quoted lines in your bubbles.",
  version: "0.1.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  settings: {
    italic: {
      type: "boolean",
      label: "Italic quotes",
      default: true,
    },
    quotes: {
      type: "boolean",
      label: "Decorative quotation marks",
      default: false,
    },
  },
});
