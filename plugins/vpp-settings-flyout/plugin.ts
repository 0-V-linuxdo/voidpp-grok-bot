import { definePlugin } from "@better-grok-bot/sdk";
import { AUTHORS, HOMEPAGE, LICENSE } from "../../sdk/dom.ts";

export default definePlugin({
  id: "vpp-settings-flyout",
  name: "Settings Flyout",
  description: "Sidebar Plugins icon opens Settings → Plugins (plugin cards). Fallback flyout if Settings cannot be opened.",
  version: "0.1.14",
  authors: AUTHORS,
  license: LICENSE,
  homepage: HOMEPAGE,
  apiVersion: 1,
  runtime: "runtime.ts",
  styles: "styles.css",
});
