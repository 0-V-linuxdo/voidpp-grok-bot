import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-custom-sidebar-identity",
  name: "Custom Sidebar Identity",
  description: "Replace the sidebar avatar and display name. Empty fields keep the official values.",
  version: "0.1.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  styles: "styles.css",
  settings: {
    displayName: {
      type: "string",
      label: "Display name",
      description: "Shown next to the sidebar avatar. Leave empty to keep the official name.",
      default: "",
      placeholder: "Shown next to the sidebar avatar",
    },
    avatarUrl: {
      type: "string",
      label: "Avatar URL",
      description: "https://… or data:image… URL. Leave empty to keep the official avatar.",
      default: "",
      placeholder: "https://… or data:image…",
    },
    avatarSize: {
      type: "number",
      label: "Expanded avatar size (px)",
      description: "Sidebar avatar diameter when the sidebar is expanded. Official size is 36. The collapsed 88px rail stays 36.",
      default: 40,
      min: 24,
      max: 64,
      step: 1,
    },
    applyToMenu: {
      type: "boolean",
      label: "Apply to Settings account card",
      description: "Also replace the avatar and name on the Settings account card. Official 1.3.0 has no avatar/name header in the account dropdown.",
      default: true,
    },
  },
});
