import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-message-timestamps",
  name: "Message Timestamps",
  description: "Show a local time stamp on transcript rows.",
  version: "0.1.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  styles: "styles.css",
  settings: {
    showDate: {
      type: "boolean",
      label: "Include date for older messages",
      default: true,
    },
  },
});
