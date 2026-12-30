import { test } from "node:test";
import assert from "node:assert/strict";
import { planErrors } from "./exercises.js";
import { programmeErrors } from "./programme.js";
import { redFlags } from "./redFlags.js";
import { isLocalDatabase, sampleData } from "./sampleData.js";
import { suggestedTarget } from "./suggestion.js";

const today = new Date("2027-01-15T10:00:00Z");
const { patients, protocols, sessions } = sampleData(today);

test("three sample patients, their plans and eight sessions each", () => {
  assert.deepEqual(patients.map((p) => p.name), ["Ramesh", "Meena", "Arjun"]);
  assert.ok(patients.every((p) => p.sample && p.patientId.startsWith("sample-")));
  assert.equal(protocols.length, 4);
  for (const patient of patients) assert.deepEqual(programmeErrors(patient.programme), {}, patient.name);
  for (const patient of patients) {
    assert.equal(sessions.filter((s) => s.patientId === patient.patientId).length, 8);
  }
});

test("every sample plan is valid", () => {
  for (const plan of protocols) assert.deepEqual(planErrors(plan), {}, plan.patientId);
});

test("every sample session is marked, recent, past and within its limit", () => {
  for (const session of sessions) {
    assert.equal(session.sample, true);
    assert.ok(session.maxAngle <= session.maxSafeAngle, `${session.patientId} ${session.maxAngle}`);
    const age = today - session.createdAt;
    assert.ok(age > 0 && age <= 21 * 86400000);
  }
});

const newestFirst = (patientId) => sessions.filter((s) => s.patientId === patientId).reverse();

test("each session fits the target it had", () => {
  for (const session of sessions) {
    assert.deepEqual(planErrors(session), {}, session.patientId);
    if (session.repsCompleted > 0) assert.ok(session.maxAngle >= session.targetAngle, `${session.patientId} ${session.maxAngle}`);
  }
});

test("the story on the day of the reset: only Meena needs attention, only Ramesh is ready for more", () => {
  const flags = (id) => redFlags(newestFirst(id), today).map((flag) => flag.rule);
  assert.deepEqual(flags("sample-meena"), ["pain", "range"]);
  assert.deepEqual(flags("sample-ramesh"), []);
  assert.deepEqual(flags("sample-arjun"), []);
  const suggestion = (id) => suggestedTarget(newestFirst(id), protocols.find((p) => p.patientId === id), today);
  assert.equal(suggestion("sample-ramesh"), 125);
  assert.equal(suggestion("sample-meena"), null);
  assert.equal(suggestion("sample-arjun"), null);
});

test("the reset command only runs on a database on this computer", () => {
  assert.equal(isLocalDatabase("mongodb://127.0.0.1:27017/rehabxr"), true);
  assert.equal(isLocalDatabase("mongodb://localhost/rehabxr"), true);
  for (const uri of [
    "mongodb+srv://user:pass@cluster0.example.net/rehabxr",
    "mongodb://db.example.com:27017/rehabxr",
    "mongodb://localhost.example.com/rehabxr",
    "mongodb://127.0.0.1:27017,db.example.com/rehabxr",
  ]) assert.equal(isLocalDatabase(uri), false, uri);
});
