import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const SKIP = new Set(["node_modules", ".next", "beta-ui", ".git", "docs"]);
const css = readFileSync(join(root, "app/globals.css"), "utf8");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : [];
  });
}

/** One theme's token block, from its selector to its closing brace. */
function themeBlock(selector: string): string {
  const text = css.replace(/\r\n/g, "\n");
  const start = text.indexOf(`\n${selector}\n`);
  expect(start).toBeGreaterThan(-1);
  return text.slice(start, text.indexOf("\n}\n", start));
}

function token(block: string, name: string): string {
  const value = new RegExp(`\\s${name}: ([^;]+);`).exec(block)?.[1];
  expect(value, name).toBeDefined();
  return value!;
}

/** A theme's glass fill share and backdrop tone, which must mix `base`. */
function recipe(block: string, base: string) {
  const mix = new RegExp(`var\\(${base}\\) (\\d+)%`).exec(token(block, "--glass-bg"));
  expect(mix, `--glass-bg mixes ${base}`).not.toBeNull();
  return { fill: Number(mix![1]) / 100, tone: Number(token(block, "--glass-tone")) };
}

/** An opaque `oklch(L C h)` token as sRGB 0 to 255, the way the browser
 *  draws it. */
function srgb(value: string): number[] {
  const m = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(value);
  expect(m, value).not.toBeNull();
  const [L, C, h] = m!.slice(1).map(Number);
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m2 = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m2 + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m2 - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m2 + 1.707614701 * s,
  ];
  return linear.map((c) => {
    const v = Math.min(1, Math.max(0, c));
    return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  });
}

function contrast(a: number[], b: number[]): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = ([r, g, bl]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bl);
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function glassBlock(): string {
  const start = css.indexOf("@utility glass {");
  expect(start).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("\n}\n", start));
}

describe("glass", () => {
  it("is defined once, from tokens", () => {
    expect(css.match(/@utility glass \{/g)).toHaveLength(1);
    for (const token of ["--glass-bg:", "--glass-bg-solid:", "--glass-border:", "--glass-blur:"]) {
      expect(css).toContain(token);
    }
    expect(glassBlock()).toContain("blur(var(--glass-blur))");
  });

  it("falls back to a solid surface without blur support or with reduced transparency", () => {
    const block = glassBlock();
    // The default, outside @supports, is the solid one.
    expect(block.slice(0, block.indexOf("@supports"))).toContain("var(--glass-bg-solid)");
    const reduced = block.slice(block.indexOf("prefers-reduced-transparency"));
    expect(reduced).toContain("var(--glass-bg-solid)");
    expect(reduced).toContain("backdrop-filter: none");
  });

  it("keeps dark muted text at 4.5:1 over pure white art", () => {
    // The worst case in the dark: white art, darkened by the backdrop tone,
    // under the page's near-black.
    const dark = themeBlock(".dark {");
    const { fill, tone } = recipe(dark, "--background");
    const surface = srgb(token(dark, "--background")).map(
      (c, i) => fill * c + (1 - fill) * [255, 255, 255][i] * tone
    );
    expect(contrast(srgb(token(dark, "--muted-foreground")), surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps light muted text and the active tab at 4.5:1 over pure black art", () => {
    // The light mirror: black art under the card's white, nothing darkened.
    const light = themeBlock(":root,\n.light {");
    const { fill, tone } = recipe(light, "--card");
    expect(tone).toBe(1);
    const surface = srgb(token(light, "--card")).map((c) => fill * c);
    expect(contrast(srgb(token(light, "--muted-foreground")), surface)).toBeGreaterThanOrEqual(4.5);
    // The phone tab bar marks the current tab with violet text on a 15%
    // primary tint (components/shell/bottom-tab-bar).
    const violet = srgb(token(light, "--violet-text"));
    const tint = srgb(token(light, "--primary")).map((c, i) => 0.15 * c + 0.85 * surface[i]);
    expect(contrast(violet, tint)).toBeGreaterThanOrEqual(4.5);
  });

  it("casts no shadow, so ring borders survive", () => {
    expect(glassBlock()).not.toContain("box-shadow");
  });

  it("is the only blur a component sets", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(root)) {
      const text = readFileSync(file, "utf8");
      if (/\bbackdrop-blur(-\w+)?\b|backdrop-filter/.test(text)) offenders.push(relative(root, file));
    }
    expect(offenders).toEqual([]);
  });
});
