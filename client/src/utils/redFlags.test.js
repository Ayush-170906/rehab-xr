import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarDaysAgo, painWorse, redFlags } from "./redFlags.js";

const now = new Date(2027, 0, 15, 10);
const at = (daysAgo, hour = 10) => new Date(2027, 0, 15 - daysAgo, hour);
const session = (daysAgo, extra) => ({
  exercise: "shoulder-flexion", side: "right", maxAngle: 100, overLimitCount: 0,
  painBefore: 3, painAfter: 3, createdAt: at(daysAgo), ...extra,
});
const rules = (sessions) => redFlags(sessions, now).map((flag) => flag.rule);
// Newest first: one latest session, then three at 100°.
const history = (latest) => [latest, session(3), session(5), session(7)];

test("pain up by 3 is flagged, by 2 is not", () => {
  assert.deepEqual(redFlags([session(1, { painBefore: 3, painAfter: 6 })], now), [
    { level: "red", rule: "pain", text: "Pain rose from 3 to 6 yesterday" },
  ]);
  assert.deepEqual(rules([session(1, { painBefore: 3, painAfter: 5 })]), []);
});

test("pain of 7 after exercise is flagged, 6 is not", () => {
  assert.equal(redFlags([session(0, { painBefore: 6, painAfter: 7 })], now)[0].text, "Pain was 7 after exercise today");
  assert.deepEqual(rules([session(0, { painBefore: 5, painAfter: 6 })]), []);
});

test("missing pain never raises a flag", () => {
  assert.equal(painWorse(3, undefined), false);
  assert.equal(painWorse(undefined, 6), false);
  assert.equal(painWorse(undefined, 7), true);
});

test("passing the safe limit once is flagged", () => {
  assert.equal(redFlags([session(1, { overLimitCount: 1 })], now)[0].text, "Passed the safe limit 1 time yesterday");
  assert.deepEqual(rules([session(1, { overLimitCount: 0 })]), []);
});

test("reach 10° under the average of the previous three is flagged, 9° is not", () => {
  assert.equal(redFlags(history(session(1, { maxAngle: 90 })), now)[0].text, "Best reach 90°, 10° below the last 3 sessions, yesterday");
  assert.deepEqual(rules(history(session(1, { maxAngle: 91 }))), []);
});

test("the range rule needs three earlier sessions of the same exercise and arm", () => {
  const low = session(1, { maxAngle: 50 });
  assert.deepEqual(rules([low, session(3), session(5)]), []);
  assert.deepEqual(rules(history({ ...low, side: "left" })), []);
  assert.deepEqual(rules(history({ ...low, exercise: "shoulder-abduction" })), []);
});

test("a skipped day is flagged while it is the latest day", () => {
  const skip = (daysAgo) => ({ exercise: "shoulder-flexion", skipped: true, painBefore: 8, createdAt: at(daysAgo) });
  assert.equal(redFlags([skip(0), session(2)], now)[0].text, "Skipped today, pain 8");
  assert.deepEqual(rules([session(0), skip(2)]), []);
});

test("three days without a session is a reminder, two are not", () => {
  assert.deepEqual(redFlags([session(3)], now), [{ level: "reminder", rule: "missed", text: "No session for 3 days" }]);
  assert.deepEqual(rules([session(2)]), []);
  assert.deepEqual(rules([]), []);
});

test("days are calendar days, not 24 hour blocks", () => {
  assert.equal(calendarDaysAgo(at(1, 23), new Date(2027, 0, 15, 0, 5)), 1);
  assert.equal(calendarDaysAgo(at(0, 0), new Date(2027, 0, 15, 23, 59)), 0);
});

test("a later easy exercise does not hide an earlier bad one the same day", () => {
  const bad = session(0, { painBefore: 2, painAfter: 8, createdAt: at(0, 8) });
  const easy = session(0, { exercise: "elbow-flexion", createdAt: at(0, 9) });
  assert.deepEqual(rules([easy, bad]), ["pain"]);
});

test("an older bad day is not repeated after a normal one", () => {
  assert.deepEqual(rules([session(0), session(1, { painAfter: 9 })]), []);
});
