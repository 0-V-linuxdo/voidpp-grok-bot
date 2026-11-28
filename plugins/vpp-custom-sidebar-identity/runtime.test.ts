import { beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { registerTestDom } from "../../sdk/register-test-dom.ts";

beforeAll(() => registerTestDom());

import plugin from "./plugin.ts";
import {
  AVATAR,
  CARD_NAME,
  OFFICIAL_SIZE,
  PILL,
  SIZE_DEFAULT,
  SIZE_MAX,
  SIZE_MIN,
  SIZE_VAR,
  applyIdentity,
  clampAvatarSize,
  isCollapsedSidebar,
  officialNameSpan,
  parseAvatarUrl,
  restoreIdentity,
} from "./runtime.ts";

const PHOTO = "https://cdn.example/custom.png";
const OFFICIAL_PHOTO = "https://cdn.example/official.png";

function expandedSidebar(photo = true): HTMLElement {
  const aside = document.createElement("aside");
  aside.className = "sand-agents-sidebar";
  aside.innerHTML = `
    <div class="sand-agents-sidebar__header"><button aria-label="Search"></button></div>
    <div class="sand-agents-sidebar__footer" data-sidebar-footer>
      <div data-sidebar-account>
        <button data-sidebar-account-pill title="Official" aria-labelledby="acct-name">
          <span class="sand-kit-base-avatar" style="width:36px;height:36px">${
            photo
              ? `<img alt="" src="${OFFICIAL_PHOTO}">`
              : "NP"
          }</span>
          <span id="acct-name">Official</span>
        </button>
      </div>
    </div>
  `;
  return aside;
}

function collapsedSidebar(): HTMLElement {
  const aside = document.createElement("aside");
  aside.className = "sand-agents-sidebar";
  aside.innerHTML = `
    <div class="sand-agents-sidebar__rail-new">
      <button aria-label="Collapse sidebar"></button>
      <button aria-label="New Bot"></button>
    </div>
    <div class="sand-agents-sidebar__footer" data-sidebar-footer>
      <div class="sand-kit-user-profile sand-agents-sidebar__account" data-collapsed="true">
        <button aria-label="Account">
          <span>
            <span class="sand-kit-base-avatar">NP</span>
          </span>
        </button>
      </div>
    </div>
  `;
  return aside;
}

function accountCard(): HTMLElement {
  const card = document.createElement("div");
  card.innerHTML = `
    <div class="sand-account-card__identity">
      <span class="sand-account-card__avatar"><img class="sand-account-card__avatar-image" alt="" src="${OFFICIAL_PHOTO}"></span>
      <div class="sand-account-card__body" role="status">
        <span class="sand-account-card__name">Official</span>
        <span class="sand-account-card__meta">user@example.com</span>
      </div>
    </div>
  `;
  return card;
}

function settings(partial: Partial<{ displayName: string; avatarUrl: string | null; avatarSize: number; applyToMenu: boolean }> = {}) {
  return {
    displayName: "",
    avatarUrl: null as string | null,
    avatarSize: SIZE_DEFAULT,
    applyToMenu: true,
    ...partial,
  };
}

describe("vpp-custom-sidebar-identity", () => {
  test("is a new community plugin with Void++ defaults", () => {
    expect(plugin.id).toBe("vpp-custom-sidebar-identity");
    expect(plugin.version).toBe("0.1.0");
    expect(plugin.runtime).toBe("runtime.ts");
    expect(plugin.styles).toBe("styles.css");
    expect(plugin.settings?.displayName).toMatchObject({ type: "string", default: "" });
    expect(plugin.settings?.avatarUrl).toMatchObject({ type: "string", default: "" });
    expect(plugin.settings?.avatarSize).toMatchObject({ type: "number", default: SIZE_DEFAULT, min: SIZE_MIN, max: SIZE_MAX });
    expect(plugin.settings?.applyToMenu).toMatchObject({ type: "boolean", default: true });
  });
});

describe("parseAvatarUrl and clampAvatarSize", () => {
  test("keeps official values for empty or invalid avatar URLs", () => {
    expect(parseAvatarUrl("")).toBeNull();
    expect(parseAvatarUrl("  ")).toBeNull();
    expect(parseAvatarUrl("not-a-url")).toBeNull();
    expect(parseAvatarUrl("javascript:alert(1)")).toBeNull();
    expect(parseAvatarUrl("data:text/html,nope")).toBeNull();
    expect(parseAvatarUrl(PHOTO)).toBe(PHOTO);
    expect(parseAvatarUrl("http://example.com/a.png")).toBe("http://example.com/a.png");
    expect(parseAvatarUrl("data:image/png;base64,abc")).toBe("data:image/png;base64,abc");
  });

  test("clamps avatar size to 24–64 and defaults to 40", () => {
    expect(clampAvatarSize(SIZE_DEFAULT)).toBe(40);
    expect(clampAvatarSize(36)).toBe(36);
    expect(clampAvatarSize(23)).toBe(24);
    expect(clampAvatarSize(80)).toBe(64);
    expect(clampAvatarSize(Number.NaN)).toBe(40);
  });
});

describe("expanded sidebar identity", () => {
  test("empty fields keep the official name, title, and photo", () => {
    const root = document.createElement("div");
    root.append(expandedSidebar());
    applyIdentity(root, settings());
    const pill = root.querySelector(PILL) as HTMLElement;
    const name = officialNameSpan(pill)!;
    const img = root.querySelector<HTMLImageElement>(`${AVATAR} img`)!;
    expect(name.textContent).toBe("Official");
    expect(pill.getAttribute("title")).toBe("Official");
    expect(img.getAttribute("src")).toBe(OFFICIAL_PHOTO);
    expect(root instanceof HTMLElement && root.style.getPropertyValue(SIZE_VAR)).toBe("40px");
    restoreIdentity(root);
  });

  test("replaces the official name, title, and photo, then restores them", () => {
    const root = document.createElement("div");
    root.append(expandedSidebar());
    applyIdentity(root, settings({ displayName: "Ada", avatarUrl: PHOTO }));
    const pill = root.querySelector(PILL) as HTMLElement;
    const name = officialNameSpan(pill)!;
    const img = root.querySelector<HTMLImageElement>(`${AVATAR} img`)!;
    expect(name.textContent).toBe("Ada");
    expect(pill.getAttribute("title")).toBe("Ada");
    expect(img.getAttribute("src")).toBe(PHOTO);
    expect(name.matches(`${PILL} > span:not(${AVATAR})`)).toBe(true);

    restoreIdentity(root);
    expect(name.textContent).toBe("Official");
    expect(pill.getAttribute("title")).toBe("Official");
    expect(img.getAttribute("src")).toBe(OFFICIAL_PHOTO);
  });

  test("injects a photo over a monogram avatar and restores the initials", () => {
    const root = document.createElement("div");
    root.append(expandedSidebar(false));
    const host = root.querySelector(AVATAR)!;
    expect(host.textContent?.trim()).toBe("NP");
    applyIdentity(root, settings({ avatarUrl: PHOTO }));
    const img = host.querySelector("img")!;
    expect(img.getAttribute("src")).toBe(PHOTO);
    expect(img.hasAttribute("data-vpp-csi-injected")).toBe(true);
    expect(host.textContent?.trim()).not.toBe("NP");
    restoreIdentity(root);
    expect(host.querySelector("img")).toBeNull();
    expect(host.textContent?.trim()).toBe("NP");
  });

  test("does not write a title when no-sidebar-identity has already stripped it", () => {
    const root = document.createElement("div");
    root.append(expandedSidebar());
    const pill = root.querySelector(PILL) as HTMLElement;
    pill.removeAttribute("title");
    applyIdentity(root, settings({ displayName: "Ada" }));
    expect(pill.hasAttribute("title")).toBe(false);
    expect(officialNameSpan(pill)?.textContent).toBe("Ada");
    restoreIdentity(root);
  });
});

describe("collapsed rail and Settings account card", () => {
  test("detects the official 88px rail and does not inject a name there", () => {
    const expanded = expandedSidebar();
    const collapsed = collapsedSidebar();
    expect(isCollapsedSidebar(expanded)).toBe(false);
    expect(isCollapsedSidebar(collapsed)).toBe(true);
    expect(collapsed.querySelector(PILL)).toBeNull();

    const root = document.createElement("div");
    root.append(collapsed);
    applyIdentity(root, settings({ displayName: "Ada", avatarUrl: PHOTO }));
    expect(root.querySelector(PILL)).toBeNull();
    expect([...root.querySelectorAll("span")].some((el) => el.textContent === "Ada" && !el.closest(AVATAR))).toBe(false);
    const img = root.querySelector<HTMLImageElement>(`${AVATAR} img`)!;
    expect(img.getAttribute("src")).toBe(PHOTO);
    restoreIdentity(root);
    expect(root.querySelector(`${AVATAR} img`)).toBeNull();
    expect(root.querySelector(AVATAR)?.textContent?.trim()).toBe("NP");
  });

  test("replaces the Settings account card when applyToMenu is on, and leaves it official when off", () => {
    const root = document.createElement("div");
    root.append(expandedSidebar(), accountCard());
    applyIdentity(root, settings({ displayName: "Ada", avatarUrl: PHOTO, applyToMenu: true }));
    expect(root.querySelector(CARD_NAME)?.textContent).toBe("Ada");
    expect(root.querySelector<HTMLImageElement>(".sand-account-card__avatar img")?.getAttribute("src")).toBe(PHOTO);

    applyIdentity(root, settings({ displayName: "Ada", avatarUrl: PHOTO, applyToMenu: false }));
    expect(root.querySelector(CARD_NAME)?.textContent).toBe("Official");
    expect(root.querySelector<HTMLImageElement>(".sand-account-card__avatar img")?.getAttribute("src")).toBe(OFFICIAL_PHOTO);
    expect(root.querySelector(PILL)?.textContent).toContain("Ada");
    restoreIdentity(root);
  });
});

describe("size CSS", () => {
  test("enlarges expanded footer avatars and keeps the collapsed rail at official 36px", () => {
    const css = readFileSync(join(import.meta.dir, "styles.css"), "utf8");
    expect(css).toContain(":not(:has(.sand-agents-sidebar__rail-new))");
    expect(css).toContain(":not(:has(.sand-agents-sidebar__rail-actions))");
    expect(css).toContain("[data-sidebar-footer] .sand-kit-base-avatar");
    expect(css).toContain(`var(${SIZE_VAR}, ${OFFICIAL_SIZE}px)`);
    expect(css).not.toContain("img[alt=\"pfp\"]");
  });
});
