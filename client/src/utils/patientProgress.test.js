import test from "node:test";
import assert from "node:assert/strict";
import { patientProgress } from "./patientProgress.js";

const now = new Date("2026-12-30T12:00:00");
const plan = { exercise: "shoulder-flexion", side: "right" };
const on = (daysAgo, maxAngle, extra = {}) => ({ ...plan, maxAngle, createdAt: new Date(now.getTime() - daysAgo * 86400000).toISOString(), ...extra });

test("this week's sessions and best, with the gain over the week before", () => {
  assert.deepEqual(patientProgress([on(0, 124), on(2, 118), on(4, 110), on(9, 107)], plan, now), [
    "This week: 3 sessions, best 124°.",
    "That is 17° more than the week before.",
  ]);
});

test("a small gain or a lower reach is not pointed out", () => {
  assert.deepEqual(patientProgress([on(1, 110), on(8, 106)], plan, now), ["This week: 1 session, best 110°."]);
  assert.deepEqual(patientProgress([on(1, 90), on(8, 120)], plan, now), ["This week: 1 session, best 90°."]);
});

test("after three days away the patient is welcomed back", () => {
  assert.deepEqual(patientProgress([on(4, 100)], plan, now), ["Welcome back. Your last session was 4 days ago.", "This week: 1 session, best 100°."]);
  assert.deepEqual(patientProgress([on(10, 100)], plan, now), ["Welcome back. Your last session was 10 days ago."]);
});

test("a first visit says so, and skipped days don't count", () => {
  assert.deepEqual(patientProgress([], plan, now), ["This is your first session."]);
  assert.deepEqual(patientProgress([on(1, undefined, { skipped: true })], plan, now), ["This is your first session."]);
});

test("another arm or a session past the safe limit is never the best", () => {
  const sessions = [on(0, 100), on(1, 170, { side: "left" }), on(2, 160, { overLimitCount: 2 })];
  assert.deepEqual(patientProgress(sessions, plan, now), ["This week: 2 sessions, best 100°."]);
});

test("a hand is written in percent", () => {
  const hand = { exercise: "hand-grip", side: "left" };
  assert.deepEqual(patientProgress([{ ...hand, maxAngle: 86, createdAt: now.toISOString() }], hand, now), ["This week: 1 session, best 86%."]);
});
