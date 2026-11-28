import { describe, expect, test } from "bun:test";
import plugin from "./plugin.ts";
import { composerOpacityCss, PILL } from "./runtime.ts";

function pillRule(css: string, selector: string): string {
  const start = css.indexOf(selector + "{");
  expect(start).toBeGreaterThanOrEqual(0);
  const bodyStart = start + selector.length + 1;
  const bodyEnd = css.indexOf("}", bodyStart);
  expect(bodyEnd).toBeGreaterThan(bodyStart);
  return css.slice(bodyStart, bodyEnd);
}

describe("vpp-composer-opacity", () => {
  test("is a patch bump over the clipping 0.1.0 shell and the 0.1.1 frost hit-target", () => {
    expect(plugin.id).toBe("vpp-composer-opacity");
    expect(plugin.version).toBe("0.1.2");
  });

  test("at 100 opacity paints the pill itself and does not clip", () => {
    const css = composerOpacityCss(100, 16);
    const pill = pillRule(css, PILL);
    expect(pill).toContain("color-mix(in srgb,var(--cursor-bg-elevated) 100%,transparent)");
    expect(pill).toContain("backdrop-filter:none");
    expect(pill).not.toContain("overflow:hidden");
    expect(pill).not.toContain("clip-path:");
    expect(css).not.toContain(`${PILL}::before`);
  });

  test("below 100 clips frost on ::before and leaves the shell overflow visible", () => {
    const css = composerOpacityCss(80, 16);
    const pill = pillRule(css, PILL);
    expect(pill).toContain("overflow:visible");
    expect(pill).toContain("clip-path:none");
    expect(pill).toContain("isolation:isolate");
    expect(pill).not.toContain("overflow:hidden");
    expect(pill).toContain("background-color:transparent");

    const before = pillRule(css, `${PILL}::before`);
    expect(before).toContain("color-mix(in srgb,var(--cursor-bg-elevated) 80%,transparent)");
    expect(before).toContain("backdrop-filter:blur(16px)");
    expect(before).toContain("-webkit-backdrop-filter:blur(16px)");
    expect(before).toContain("overflow:hidden");
    expect(before).toContain("clip-path:inset(0 round 22px)");
    expect(before).toContain("pointer-events:none!important");
    expect(before).toContain("z-index:0");

    expect(css).toContain(`${PILL}>*{z-index:1}`);
    expect(css).toContain(".sand-prompt-actions-row{z-index:2}");
    expect(css).toContain(".sand-prompt-actions-trailing,.sand-prompt-cta-cluster{position:relative;z-index:2;pointer-events:auto}");
    expect(css).not.toContain(".sand-prompt-actions-row{z-index:2;pointer-events:auto}");
    expect(css).not.toMatch(/\.sand-prompt-actions-row\{[^}]*pointer-events:\s*auto/);
  });

  test("below 100 with no blur still avoids clipping children", () => {
    const css = composerOpacityCss(40, 0);
    expect(pillRule(css, PILL)).toContain("overflow:visible");
    const before = pillRule(css, `${PILL}::before`);
    expect(before).toContain("backdrop-filter:none");
    expect(before).toContain("color-mix(in srgb,var(--cursor-bg-elevated) 40%,transparent)");
  });

  test("clamps opacity and blur", () => {
    const css = composerOpacityCss(250, 99);
    expect(css).toContain("color-mix(in srgb,var(--cursor-bg-elevated) 100%,transparent)");
    expect(css).not.toContain(`${PILL}::before`);

    const frosted = composerOpacityCss(-10, 99);
    const before = pillRule(frosted, `${PILL}::before`);
    expect(before).toContain("color-mix(in srgb,var(--cursor-bg-elevated) 0%,transparent)");
    expect(before).toContain("backdrop-filter:blur(40px)");
  });

  test("frost does not steal clicks from the usage control or other trailing buttons", () => {
    const css = composerOpacityCss(70, 16);
    const before = pillRule(css, `${PILL}::before`);
    expect(before).toMatch(/pointer-events:\s*none/);
    const trailing = pillRule(css, ".sand-prompt-actions-trailing,.sand-prompt-cta-cluster");
    expect(trailing).toContain("pointer-events:auto");
    const row = pillRule(css, ".sand-prompt-actions-row");
    expect(row).toContain("z-index:2");
    expect(row).not.toContain("pointer-events:auto");
  });
});
