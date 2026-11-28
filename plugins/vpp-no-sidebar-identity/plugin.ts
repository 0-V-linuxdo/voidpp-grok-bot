import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-no-sidebar-identity",
  name: "No Sidebar Identity",
  description: "Hide the account name next to the sidebar avatar. Avatar and Connect apps stay.",
  version: "0.1.1",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  settings: {
    hideName: {
      type: "boolean",
      label: "Hide account name",
      default: true,
    },
  },
});
