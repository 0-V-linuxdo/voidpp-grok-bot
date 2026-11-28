import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-better-links",
  name: "Better Links",
  description: "Colorize links in messages, optionally color visited links, and turn bare domains into clickable links.",
  version: "0.2.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  styles: "styles.css",
  settings: {
    linkifyDomains: {
      type: "boolean",
      label: "Linkify bare domains",
      description: "Detect bare domains in messages and make them clickable.",
      default: true,
    },
    enableVisitedColor: {
      type: "boolean",
      label: "Color visited links",
      description: "Apply a different color to links you already visited.",
      default: false,
    },
    linkColor: {
      type: "string",
      label: "Link color",
      description: "Hex color for links in messages, for example #4a9eff.",
      default: "#4a9eff",
      placeholder: "#4a9eff",
    },
    visitedColor: {
      type: "string",
      label: "Visited color",
      description: "Hex color for visited links, for example #9b59b6.",
      default: "#9b59b6",
      placeholder: "#9b59b6",
    },
  },
});
