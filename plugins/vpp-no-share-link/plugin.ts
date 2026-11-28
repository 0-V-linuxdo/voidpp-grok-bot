import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-no-share-link",
  name: "No Share Link",
  description: "Hide the header Share button.",
  version: "0.1.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  settings: {
    hideShare: {
      type: "boolean",
      label: "Hide Share",
      default: true,
    },
  },
});
