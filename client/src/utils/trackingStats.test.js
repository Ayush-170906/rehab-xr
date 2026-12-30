import { test } from "node:test";
import assert from "node:assert/strict";
import { addSample, createStats, summarizeStats } from "./trackingStats.js";

function steady() {
  const stats = createStats();
  for (let now = 0; now <= 1000; now += 40) addSample(stats, { now, processMs: 12 });
  return stats;
}

test("reports rate and processing time", () => {
  const view = summarizeStats(steady(), 1000);
  assert.equal(view.posesPerSec, 25);
  assert.equal(view.processMs, 12);
  assert.equal(view.latencyMs, null);
});

test("a stall lowers the rate", () => {
  assert.equal(summarizeStats(steady(), 2000).posesPerSec, 12.5);
});

test("medians ignore a single slow frame, p95 shows repeated ones", () => {
  const stats = createStats();
  for (let i = 0; i < 20; i += 1) addSample(stats, { now: i * 40, processMs: i < 18 ? 10 : 90, latencyMs: 80 });
  const view = summarizeStats(stats, 760);
  assert.equal(view.processMs, 10);
  assert.equal(view.processP95, 90);
  assert.equal(view.latencyMs, 80);
});

test("keeps only the last 30 seconds", () => {
  const stats = createStats();
  addSample(stats, { now: 0, processMs: 500 });
  addSample(stats, { now: 31000, processMs: 10 });
  assert.equal(stats.samples.length, 1);
});

test("no samples gives zeros", () => {
  assert.deepEqual(summarizeStats(createStats(), 0), {
    posesPerSec: 0, processMs: 0, processP95: 0, latencyMs: null,
  });
});
