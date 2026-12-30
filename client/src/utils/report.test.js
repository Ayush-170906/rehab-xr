import { test } from "node:test";
import assert from "node:assert/strict";
import { chartRows, reportData } from "./report.js";

const plan = { exercise: "shoulder-flexion", side: "right", targetAngle: 120, maxSafeAngle: 135 };
const now = new Date(2027, 0, 15, 10);
const day = (daysAgo) => new Date(2027, 0, 15 - daysAgo, 10);
const session = (daysAgo, extra) => ({
  exercise: "shoulder-flexion", side: "right", maxAngle: 100, accuracy: 90, targetAngle: 120, maxSafeAngle: 135,
  createdAt: day(daysAgo), ...extra,
});
const skip = (daysAgo) => ({ exercise: "shoulder-flexion", skipped: true, painBefore: 8, createdAt: day(daysAgo) });

test("the newest 10 records and the dates they cover", () => {
  const { rows, from, to } = reportData(Array.from({ length: 12 }, (_, i) => session(i + 1)), plan, now);
  assert.equal(rows.length, 10);
  assert.deepEqual([from, to], [day(10), day(1)]);
});

test("skipped days and another arm are in the table, not in the chart", () => {
  const sessions = [skip(1), session(2, { side: "left" }), session(3, { maxAngle: 81.6 }), session(4, { maxAngle: 70, sample: true })];
  const { rows, chart } = reportData(sessions, plan, now);
  assert.equal(rows.length, 4);
  assert.deepEqual(chart.map((point) => [point.reach, point.target, point.limit, point.sample]), [[70, 120, 135, true], [82, 120, 135, false]]);
});

test("the chart shows at most 12 sessions, the newest, oldest first", () => {
  const chart = chartRows(Array.from({ length: 14 }, (_, i) => session(i, { maxAngle: 100 - i })), plan);
  assert.equal(chart.length, 12);
  assert.deepEqual([chart[0].reach, chart[11].reach], [89, 100]);
});

test("no sessions gives an empty report", () => {
  const report = reportData([], plan, now);
  assert.deepEqual([report.rows, report.from, report.to, report.flags, report.chart], [[], null, null, [], []]);
  assert.equal(report.numbers.current, null);
});

test("alerts look further back than the 10 rows", () => {
  const others = Array.from({ length: 9 }, () => session(1, { exercise: "elbow-flexion", maxAngle: 90 }));
  const { flags } = reportData([session(1, { maxAngle: 80 }), ...others, session(3), session(4), session(5)], plan, now);
  assert.deepEqual(flags.map((flag) => flag.rule), ["range"]);
});
