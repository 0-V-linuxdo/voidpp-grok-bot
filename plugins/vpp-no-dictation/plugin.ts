import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-no-dictation",
  name: "No Dictation",
  description: "Hide the Start voice input (dictation) control. Voice chat is left alone.",
  version: "0.1.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  settings: {
    hideMic: {
      type: "boolean",
      label: "Hide dictation mic",
      default: true,
    },
  },
});
