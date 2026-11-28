import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-auto-collapse",
  name: "Auto Collapse",
  description: "Collapse collapsible code blocks in replies as they appear.",
  version: "0.1.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
});
