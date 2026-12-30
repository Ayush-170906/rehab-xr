import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { COLOURS } from "./utils/colours.js";

const here = new URL("./", import.meta.url);
const css = readFileSync(new URL("styles.css", here), "utf8");
const root = css.match(/:root\s*\{[\s\S]*?\}/)[0];
const HEX = /#[0-9a-f]{3,8}\b/gi;

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
function luminance(hex) {
  const [r, g, b] = channels(hex).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
function hue(hex) {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const span = max - Math.min(r, g, b);
  if (span < 0.04) return null; // grey
  let turn = (r - g) / span + 4;
  if (max === r) turn = ((g - b) / span) % 6;
  else if (max === g) turn = (b - r) / span + 2;
  return (turn * 60 + 360) % 360;
}

test("colour codes live only in :root and match colours.js", () => {
  const variables = Object.fromEntries([...root.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/gi)]
    .map(([, name, value]) => [name.replace(/-(\w)/g, (_, c) => c.toUpperCase()), value.toLowerCase()]));
  assert.deepEqual(variables, COLOURS);
  assert.deepEqual(css.replace(root, "").match(HEX), null);
  const components = readdirSync(new URL("components/", here)).filter((name) => name.endsWith(".jsx"));
  for (const name of components) {
    const source = readFileSync(new URL(`components/${name}`, here), "utf8");
    assert.deepEqual(source.match(HEX), null, name);
    assert.ok(!/rgba?\(/.test(source), `${name} uses rgb()`);
  }
});

test("no purple, violet or indigo", () => {
  for (const [name, value] of Object.entries(COLOURS)) {
    const angle = hue(value);
    assert.ok(angle === null || angle < 240 || angle > 330, `${name} ${value}`);
  }
});

test("clinical palette and restrained surfaces stay in place", () => {
  assert.equal(COLOURS.ink, "#0f172a");
  assert.equal(COLOURS.page, "#f8fafc");
  assert.equal(COLOURS.rule, "#e2e8f0");
  assert.equal(COLOURS.brand, "#0f766e");
  assert.equal(COLOURS.fix, "#be123c");
  assert.match(css, /:focus-visible\s*\{\s*outline:\s*3px solid var\(--brand\)/);
  assert.doesNotMatch(css, /box-shadow:|gradient\(|border-left:/i);
});

test("text colours are readable on white and on the page", () => {
  for (const name of ["ink", "muted", "brand", "goodText", "nearText", "fixText"]) {
    for (const back of [COLOURS.surface, COLOURS.page]) {
      assert.ok(contrast(COLOURS[name], back) >= 4.5, `${name} on ${back}`);
    }
  }
});

test("no text is smaller than 14px", () => {
  const sizes = [...css.matchAll(/font-size:\s*(?:clamp\()?(\d+(?:\.\d+)?)px/g)].map((match) => Number(match[1]));
  assert.ok(sizes.length > 5);
  assert.deepEqual(sizes.filter((size) => size < 14), []);
});
