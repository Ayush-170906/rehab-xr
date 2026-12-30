// The routes against a real, throwaway database on this computer. Skipped when MongoDB isn't running.
import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import mongoose from "mongoose";
import apiRoutes from "./api.js";
import Change from "../models/Change.js";
import Patient from "../models/Patient.js";
import Protocol from "../models/Protocol.js";
import Session from "../models/Session.js";

const uri = "mongodb://127.0.0.1:27017/rehabxr-test";
const running = await mongoose.connect(uri, { serverSelectionTimeoutMS: 1500 }).then(() => true, () => false);
const skip = running ? false : "MongoDB is not running on this computer";

let server;
let base;
if (running) {
  const app = express();
  app.use(express.json());
  app.use("/api", apiRoutes);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
}

after(async () => {
  if (!running) return;
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.close();
});

async function call(method, path, body) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

const plan = (exercise, extra) => ({ patientId: "p1", exercise, side: "right", targetAngle: 90, targetReps: 8, ...extra });
const programme = (extra) => ({ order: ["elbow-flexion"], days: [0, 1, 2, 3, 4, 5, 6], paused: false, ...extra });
const person = async () => (await call("GET", "/patients")).body.patients[0];
const changes = async () => (await call("GET", "/patients/p1/changes")).body.changes;

beforeEach(async () => {
  if (!running) return;
  await mongoose.connection.dropDatabase();
  await Patient.create({ patientId: "p1", name: "Test", condition: "stroke" });
});

test("a record from before programmes keeps the exercise saved last", { skip }, async () => {
  await Protocol.create(plan("shoulder-flexion", { updatedAt: new Date(2026, 0, 1) }));
  await Protocol.create(plan("elbow-flexion"));
  const { programme: found } = await person();
  assert.deepEqual(found.exercises.map((each) => each.exercise), ["elbow-flexion"]);
  assert.deepEqual([found.days.length, found.paused], [7, false]);
});

test("saving a plan adds the exercise and writes down what changed", { skip }, async () => {
  await call("POST", "/protocol", plan("elbow-flexion"));
  const saved = await call("POST", "/protocol", plan("shoulder-flexion"));
  assert.deepEqual(saved.body.patient.programme.exercises.map((each) => each.exercise), ["elbow-flexion", "shoulder-flexion"]);
  await call("POST", "/protocol", plan("shoulder-flexion")); // the same again
  assert.equal((await changes()).length, 2);
  await call("POST", "/protocol", plan("shoulder-flexion", { targetAngle: 95 }));
  const [latest] = await changes();
  assert.deepEqual([latest.kind, latest.before.targetAngle, latest.after.targetAngle], ["plan", 90, 95]);
});

test("a target above the safe limit saves nothing", { skip }, async () => {
  const { status } = await call("POST", "/protocol", plan("elbow-flexion", { targetAngle: 120, maxSafeAngle: 100 }));
  assert.equal(status, 400);
  assert.equal(await Protocol.countDocuments(), 0);
  assert.equal(await Change.countDocuments(), 0);
});

test("a programme is checked, then saved and written down", { skip }, async () => {
  await call("POST", "/protocol", plan("elbow-flexion"));
  await call("POST", "/protocol", plan("shoulder-flexion"));
  for (const bad of [{ order: [] }, { order: ["elbow-flexion", "elbow-flexion"] }, { days: [] }, { days: [7] }, { paused: "yes" }, { order: ["hand-grip"] }]) {
    assert.equal((await call("PUT", "/patients/p1/programme", programme(bad))).status, 400, JSON.stringify(bad));
  }
  assert.equal((await call("PUT", "/patients/nobody/programme", programme())).status, 404);
  const { body } = await call("PUT", "/patients/p1/programme", programme({ order: ["shoulder-flexion"], days: [5, 1], paused: true }));
  assert.deepEqual(body.patient.programme.days, [1, 5]);
  assert.deepEqual(body.patient.programme.exercises.map((each) => each.exercise), ["shoulder-flexion"]);
  assert.deepEqual((await changes()).map((change) => change.kind).sort(), ["days", "order", "paused", "plan", "plan"]);
  const resumed = await call("PUT", "/patients/p1/programme", programme({ order: ["shoulder-flexion"] }));
  assert.ok(resumed.body.patient.programme.resumedAt);
});

test("the message and the review are checked", { skip }, async () => {
  assert.equal((await call("PUT", "/patients/p1/message", { message: "x".repeat(301) })).status, 400);
  assert.equal((await call("PUT", "/patients/p1/message", { message: 5 })).status, 400);
  assert.equal((await call("PUT", "/patients/p1/message", { message: " Go slowly " })).body.patient.message, "Go slowly");
  for (const bad of [{}, { upTo: "soon" }, { upTo: new Date(Date.now() + 3600000).toISOString() }, { upTo: new Date().toISOString(), note: "x".repeat(201) }]) {
    assert.equal((await call("POST", "/patients/p1/review", bad)).status, 400, JSON.stringify(bad));
  }
  const { body } = await call("POST", "/patients/p1/review", { upTo: new Date().toISOString(), note: "Called her" });
  assert.equal(body.patient.review.note, "Called her");
});

test("a session may carry a short comment", { skip }, async () => {
  const session = { patientId: "p1", exercise: "elbow-flexion", maxAngle: 90, repsCompleted: 8, accuracy: 90, durationSec: 60 };
  assert.equal((await call("POST", "/sessions", { ...session, comment: 4 })).status, 400);
  assert.equal((await call("POST", "/sessions", { ...session, comment: "x".repeat(201) })).status, 400);
  assert.equal((await call("POST", "/sessions", { ...session, comment: " Felt stiff " })).body.session.comment, "Felt stiff");
  assert.equal((await call("POST", "/sessions", { ...session, comment: "  " })).body.session.comment, undefined);
});

test("removing a practice patient leaves nothing behind", { skip }, async () => {
  const { patient } = (await call("POST", "/patients", { name: "Practice", age: 40, condition: "stroke" })).body;
  await call("POST", "/protocol", { ...plan("elbow-flexion"), patientId: patient.patientId });
  await call("POST", "/sessions", { patientId: patient.patientId, exercise: "elbow-flexion", painBefore: 8, skipped: true });
  assert.equal((await call("DELETE", `/patients/${patient.patientId}`)).status, 200);
  for (const model of [Protocol, Session, Change]) assert.equal(await model.countDocuments({ patientId: patient.patientId }), 0);
});

test("a hold is checked, saved with the plan and the session, and written down", { skip }, async () => {
  for (const holdSec of [11, -1, 1.5, "3"]) assert.equal((await call("POST", "/protocol", plan("elbow-flexion", { holdSec }))).status, 400, String(holdSec));
  await call("POST", "/protocol", plan("elbow-flexion"));
  const saved = await call("POST", "/protocol", plan("elbow-flexion", { holdSec: 3 }));
  assert.equal(saved.body.patient.programme.exercises[0].holdSec, 3);
  const [latest] = await changes();
  assert.deepEqual([latest.before.holdSec, latest.after.holdSec], [undefined, 3]);
  const session = { patientId: "p1", exercise: "elbow-flexion", maxAngle: 90, repsCompleted: 8, accuracy: 90, durationSec: 60 };
  assert.equal((await call("POST", "/sessions", { ...session, holdSec: 20 })).status, 400);
  assert.equal((await call("POST", "/sessions", { ...session, holdSec: 3 })).body.session.holdSec, 3);
  const removed = await call("POST", "/protocol", plan("elbow-flexion", { holdSec: 0 }));
  assert.equal(removed.body.patient.programme.exercises[0].holdSec, undefined);
});
