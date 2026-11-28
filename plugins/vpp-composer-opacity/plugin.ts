import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-composer-opacity",
  name: "Composer Opacity",
  description: "Chat input background opacity and backdrop blur. Frost does not clip in-composer popovers or steal pointer events from composer buttons.",
  version: "0.1.2",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  settings: {
    opacity: {
      type: "number",
      label: "Opacity (0–100)",
      default: 100,
      min: 0,
      max: 100,
      step: 1,
    },
    blur: {
      type: "number",
      label: "Backdrop blur (px)",
      default: 16,
      min: 0,
      max: 40,
      step: 1,
    },
  },
});
