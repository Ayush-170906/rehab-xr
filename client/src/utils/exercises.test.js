import { test } from "node:test";
import assert from "node:assert/strict";
import { amount, completePlan, exerciseReading, planErrors, standText } from "./exercises.js";

const plan = {
  exercise: "shoulder-flexion", side: "right", targetAngle: 120, targetReps: 8, maxSafeAngle: 135,
};

test("shoulder exercises measure the raise and need a straight elbow", () => {
  assert.deepEqual(exerciseReading("shoulder-flexion", { angle: 90, elbowAngle: 170 }), { value: 90, formOk: true });
  assert.equal(exerciseReading("shoulder-abduction", { angle: 90, elbowAngle: 130 }).formOk, false);
  assert.equal(exerciseReading("shoulder-flexion", { angle: 90, elbowAngle: null }).formOk, true);
  assert.equal(exerciseReading("shoulder-flexion", { angle: null, elbowAngle: 170 }), null);
});

test("elbow bend measures the elbow and needs a still upper arm", () => {
  assert.deepEqual(exerciseReading("elbow-flexion", { angle: 10, elbowAngle: 60 }), { value: 120, formOk: true });
  assert.equal(exerciseReading("elbow-flexion", { angle: 40, elbowAngle: 60 }).formOk, false);
  assert.equal(exerciseReading("elbow-flexion", { angle: 10, elbowAngle: null }), null);
});

test("an old plan gets an arm and a safe limit", () => {
  assert.deepEqual(completePlan({ exercise: "shoulder-flexion", targetAngle: 120, targetReps: 8 }), plan);
  assert.equal(completePlan({ exercise: "shoulder-flexion", targetAngle: 175, targetReps: 8 }).maxSafeAngle, 180);
  assert.equal(completePlan({ exercise: "elbow-flexion" }).targetAngle, 120);
});

test("a valid plan has no errors", () => {
  assert.deepEqual(planErrors(plan), {});
  assert.deepEqual(planErrors({ exercise: "shoulder-flexion", targetAngle: 120, targetReps: 8 }), {});
});

test("the target cannot be higher than the safe limit", () => {
  assert.equal(
    planErrors({ ...plan, targetAngle: 140, maxSafeAngle: 130 }).targetAngle,
    "The target can't be higher than the safe limit.",
  );
});

test("values outside the exercise are refused", () => {
  assert.ok(planErrors({ ...plan, exercise: "elbow-flexion", targetAngle: 160, maxSafeAngle: 160 }).targetAngle);
  assert.ok(planErrors({ ...plan, exercise: "squat" }).exercise);
  assert.ok(planErrors({ ...plan, exercise: "constructor" }).exercise);
  assert.ok(planErrors({ ...plan, side: "both" }).side);
  assert.ok(planErrors({ ...plan, targetAngle: "120" }).targetAngle);
  assert.ok(planErrors({ ...plan, maxSafeAngle: null }).maxSafeAngle);
  assert.ok(planErrors({ ...plan, targetReps: 2.5 }).targetReps);
});

test("an elbow bend gets more room before the safe limit than a raise", () => {
  assert.equal(completePlan({ exercise: "elbow-flexion" }).maxSafeAngle, 150);
  assert.equal(completePlan({ exercise: "elbow-flexion", targetAngle: 90 }).maxSafeAngle, 120);
  assert.equal(completePlan({ exercise: "shoulder-abduction" }).maxSafeAngle, 105);
});

test("says where to stand, naming the arm", () => {
  assert.equal(standText({ exercise: "shoulder-flexion", side: "left" }),
    "Stand side-on, about 2 m away, with your left arm nearest the camera.");
  assert.equal(standText({ exercise: "shoulder-abduction", side: "right" }), "Face the camera, about 2 m away.");
  assert.match(standText({ exercise: "elbow-flexion", side: "right" }), /hand in view/);
});

test("amount writes a value in the exercise's own unit", () => {
  assert.equal(amount("shoulder-flexion", 123.6), "124°");
  assert.equal(amount("no-longer-exists", 90), "90°");
});
