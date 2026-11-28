import { beforeAll, describe, expect, test } from "bun:test";
import { registerTestDom } from "../../sdk/register-test-dom.ts";

beforeAll(() => registerTestDom());
import plugin from "./plugin.ts";
import {
  DEFAULT_LINK,
  DEFAULT_VISITED,
  colorizeLinks,
  isValidHex,
  linkify,
  linksCss,
  resolvedHex,
  splitDomains,
} from "./runtime.ts";

describe("vpp-better-links", () => {
  test("is a feature bump with Void++ color defaults", () => {
    expect(plugin.id).toBe("vpp-better-links");
    expect(plugin.version).toBe("0.2.0");
    expect(plugin.settings?.linkifyDomains).toMatchObject({ type: "boolean", default: true });
    expect(plugin.settings?.enableVisitedColor).toMatchObject({ type: "boolean", default: false });
    expect(plugin.settings?.linkColor).toMatchObject({ type: "string", default: DEFAULT_LINK });
    expect(plugin.settings?.visitedColor).toMatchObject({ type: "string", default: DEFAULT_VISITED });
  });
});

describe("splitDomains", () => {
  test("turns bare domains into https links and leaves surrounding text", () => {
    expect(splitDomains("see www.example.com/path, thanks")).toEqual([
      { type: "text", value: "see " },
      { type: "link", value: "www.example.com/path", href: "https://www.example.com/path" },
      { type: "text", value: ", thanks" },
    ]);
    expect(splitDomains("no links here")).toEqual([{ type: "text", value: "no links here" }]);
    expect(splitDomains("visit github.com and x.ai")).toEqual([
      { type: "text", value: "visit " },
      { type: "link", value: "github.com", href: "https://github.com" },
      { type: "text", value: " and " },
      { type: "link", value: "x.ai", href: "https://x.ai" },
    ]);
  });

  test("does not linkify emails or URLs that already have a scheme prefix character", () => {
    expect(splitDomains("write me@example.com please")).toEqual([
      { type: "text", value: "write me@example.com please" },
    ]);
    expect(splitDomains("already https://example.com ok")).toEqual([
      { type: "text", value: "already https://example.com ok" },
    ]);
  });
});

describe("linksCss", () => {
  test("validates hex and emits Void++-style color rules", () => {
    expect(isValidHex("#4a9eff")).toBe(true);
    expect(isValidHex("#9B59B6")).toBe(true);
    expect(isValidHex("#fff")).toBe(false);
    expect(isValidHex("blue")).toBe(false);
    expect(resolvedHex("not-a-color", DEFAULT_LINK)).toBe(DEFAULT_LINK);
    expect(linksCss("#4a9eff", false, "#9b59b6")).toBe(
      ".vpp-colored-link{color:#4a9eff!important;text-decoration-color:#4a9eff!important}",
    );
    expect(linksCss("bad", true, "also-bad")).toBe(
      `.vpp-colored-link{color:${DEFAULT_LINK}!important;text-decoration-color:${DEFAULT_LINK}!important}.vpp-colored-link:visited{color:${DEFAULT_VISITED}!important;text-decoration-color:${DEFAULT_VISITED}!important}`,
    );
  });
});

describe("DOM coloring and linkify", () => {
  test("colors existing markdown links in message prose and skips code", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div class="sand-message-prose">
        <a href="https://already.example/page">already</a>
        <code><a href="https://code.example">code</a></code>
      </div>
      <a href="https://outside.example">outside</a>
    `;
    expect(colorizeLinks(root)).toBe(1);
    expect(root.querySelector(".sand-message-prose")?.classList.contains("vpp-colored-link")).toBe(false);
    expect(root.querySelector('.sand-message-prose a[href="https://already.example/page"]')?.classList.contains("vpp-colored-link")).toBe(true);
    expect(root.querySelector("code a")?.classList.contains("vpp-colored-link")).toBe(false);
    expect(root.querySelector('a[href="https://outside.example"]')?.classList.contains("vpp-colored-link")).toBe(false);
    expect(colorizeLinks(root)).toBe(0);
  });

  test("linkifies bare domains in transcript rows and does not touch existing anchors", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div class="sand-transcript-row">
        <div class="sand-message-prose">Visit example.com today and <a href="https://kept.example">kept.example</a></div>
      </div>
    `;
    expect(linkify(root)).toBe(1);
    const made = root.querySelector("a.vpp-link");
    expect(made?.getAttribute("href")).toBe("https://example.com");
    expect(made?.textContent).toBe("example.com");
    expect(made?.classList.contains("vpp-colored-link")).toBe(true);
    expect(root.querySelector('a[href="https://kept.example"]')?.textContent).toBe("kept.example");
    expect(linkify(root)).toBe(0);
  });
});
