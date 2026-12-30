import { test } from "node:test";
import assert from "node:assert/strict";
import { patientRows } from "./patientRows.js";
import { sampleData } from "./sampleData.js";

const now = new Date(2027, 0, 15, 10);
const person = (patientId) => ({ patientId, name: patientId });
const session = (daysAgo, extra) => ({
  exercise: "shoulder-flexion", side: "right", maxAngle: 100, maxSafeAngle: 135, overLimitCount: 0,
  painBefore: 3, painAfter: 3, createdAt: new Date(2027, 0, 15 - daysAgo, 10), ...extra,
});
const row = (sessions) => patientRows([person("p")], { p: sessions }, now)[0];

test("red flags come first, more flags higher, then failed loading, reminders and on track", () => {
  const sessionsById = {
    fine: [session(1)],
    idle: [session(5)],
    unknown: null,
    one: [session(1, { painAfter: 8 })],
    two: [session(1, { painAfter: 8, overLimitCount: 1 })],
  };
  const rows = patientRows(Object.keys(sessionsById).map(person), sessionsById, now);
  assert.deepEqual(rows.map((r) => r.patient.patientId), ["two", "one", "unknown", "idle", "fine"]);
  assert.deepEqual(rows.map((r) => r.needsAttention), [true, true, true, true, false]);
});

test("Meena is first in the samples", () => {
  const { patients, sessions } = sampleData(now);
  const byId = Object.fromEntries(patients.map((p) => [p.patientId, sessions.filter((s) => s.patientId === p.patientId).reverse()]));
  const rows = patientRows(patients, byId, now);
  assert.equal(rows[0].patient.name, "Meena");
  assert.equal(rows[0].reason, "Pain rose from 3 to 7 yesterday");
  assert.deepEqual(rows.slice(1).map((r) => [r.patient.name, r.needsAttention, r.reason]), [
    ["Ramesh", false, "Reached 124°, 17° more than a week earlier"],
    ["Arjun", false, "Reached 82°, under the 90° limit"],
  ]);
});

test("a new patient has no sessions yet", () => {
  assert.equal(row([]).reason, "No sessions yet");
});

test("failed loading is never on track", () => {
  assert.equal(row(null).reason, "Couldn't load sessions");
  assert.equal(row(undefined).needsAttention, true);
});

test("a gain compares the same exercise and arm", () => {
  assert.equal(row([session(1, { maxAngle: 120 }), session(9, { maxAngle: 100, side: "left" })]).reason, "Reached 120°, under the 135° limit");
  assert.equal(row([session(1, { maxAngle: 120, maxSafeAngle: undefined })]).reason, "Reached 120°");
});
