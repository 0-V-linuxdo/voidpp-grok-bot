import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-response-notification",
  name: "Response Notification",
  description: "OS notification and optional chime when a reply finishes, including in another chat. Click the notification to open that chat.",
  version: "0.2.0",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  settings: {
    sound: {
      type: "boolean",
      label: "Play a chime",
      description: "Play a notification sound.",
      default: true,
    },
    soundUrl: {
      type: "string",
      label: "Custom sound URL",
      description: "Leave empty for the default done chime.",
      default: "",
      placeholder: "https://example.com/sound.mp3",
    },
    browserNotification: {
      type: "boolean",
      label: "System notification",
      description: "Show a system notification. Click it to open the finished chat.",
      default: true,
    },
    onlyWhenHidden: {
      type: "boolean",
      label: "Only when the window is in the background",
      description: "Only notify when the Grok Bot window is hidden or unfocused.",
      default: true,
    },
  },
});
