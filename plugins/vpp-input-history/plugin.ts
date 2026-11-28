import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-input-history",
  name: "Input History",
  description:
    "Recall previous prompts with Arrow Up / Arrow Down, like a shell. Esc restores your draft. The counter above the composer opens the history list.",
  version: "0.2.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  styles: "styles.css",
  settings: {
    max: {
      type: "number",
      label: "Stored prompts",
      default: 100,
      min: 10,
      max: 500,
      step: 1,
    },
  },
});
