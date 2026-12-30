import { test } from "node:test";
import assert from "node:assert/strict";
import { planErrors } from "./exercises.js";
import { isLocalDatabase, sampleData } from "./sampleData.js";

const today = new Date("2027-01-15T10:00:00Z");
const { patients, protocols, sessions } = sampleData(today);

test("three sample patients, one plan each, eight sessions each", () => {
  assert.deepEqual(patients.map((p) => p.name), ["Ramesh", "Meena", "Arjun"]);
  assert.ok(patients.every((p) => p.sample && p.patientId.startsWith("sample-")));
  assert.equal(protocols.length, 3);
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
