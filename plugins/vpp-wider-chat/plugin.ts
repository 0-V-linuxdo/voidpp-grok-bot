import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-wider-chat",
  name: "Wider Chat",
  description: "Set a maximum width for transcript bubbles on large screens.",
  version: "0.1.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  settings: {
    width: {
      type: "number",
      label: "Max bubble width (rem)",
      default: 64,
      min: 24,
      max: 120,
      step: 1,
    },
  },
});
