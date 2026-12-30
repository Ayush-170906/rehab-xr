import { test } from "node:test";
import assert from "node:assert/strict";
import { createOneEuro } from "./oneEuro.js";

const STEP = 1000 / 30;

test("holds a shaking still angle within 1 degree", () => {
  const filter = createOneEuro();
  const out = [];
  for (let i = 0; i < 120; i += 1) out.push(filter(i % 2 ? 92 : 88, i * STEP));
  const settled = out.slice(60);
  assert.ok(Math.max(...settled) - Math.min(...settled) < 1);
});

test("follows a moving arm with under 3 degrees of lag at 60 degrees per second", () => {
  const filter = createOneEuro();
  let truth = 0;
  let filtered = 0;
  for (let i = 0; i <= 45; i += 1) {
    truth = 20 + 60 * (i * STEP) / 1000;
    filtered = filter(truth, i * STEP);
  }
  assert.ok(truth - filtered < 3, `lag ${truth - filtered}`);
});

test("starts fresh after tracking was lost", () => {
  const filter = createOneEuro();
  filter(90, 0);
  assert.equal(filter(10, 400), 10);
});
