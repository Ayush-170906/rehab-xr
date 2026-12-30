import test from "node:test";
import assert from "node:assert/strict";
import { progress } from "./progress.js";
import { suggestedTarget } from "./suggestion.js";
import { redFlags } from "./redFlags.js";
import { patientRows } from "./patientRows.js";

const now = new Date("2026-12-30T12:00:00Z");
const day = (ago) => new Date(now.getTime() - ago * 86400000).toISOString();
// A saved hand session has no accuracy.
const hand = (ago, maxAngle, extra = {}) => ({
  exercise: "hand-grip", side: "left", maxAngle, targetAngle: 80, targetReps: 6, maxSafeAngle: 100,
  repsCompleted: 6, createdAt: day(ago), ...extra,
});
const chosen = { exercise: "hand-grip", side: "left" };

test("a hand has a current reach but no average form", () => {
  const numbers = progress([hand(1, 85), hand(3, 70)], chosen, now);
  assert.equal(numbers.current, 85);
  assert.equal(numbers.averageForm, null);
});

test("no higher opening is suggested, because form is not judged", () => {
  const sessions = [hand(1, 90, { accuracy: 100 }), hand(2, 90, { accuracy: 100 })];
  assert.equal(suggestedTarget(sessions, { ...chosen, targetAngle: 80, targetReps: 6, maxSafeAngle: 100 }, now), null);
});

test("a drop in opening is flagged in percent", () => {
  const flags = redFlags([hand(0, 60), hand(2, 74), hand(4, 74), hand(6, 74)], now);
  assert.ok(flags.some((flag) => flag.text.startsWith("Best reach 60%, 14% below the last 3 sessions")), JSON.stringify(flags));
});

test("the patient list never mentions a limit for a hand", () => {
  const rows = patientRows([{ patientId: "a" }], { a: [hand(1, 60)] }, now);
  assert.equal(rows[0].reason, "Reached 60%");
});
