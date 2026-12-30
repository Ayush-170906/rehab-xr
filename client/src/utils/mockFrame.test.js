import { test } from "node:test";
import assert from "node:assert/strict";
import { completePlan, EXERCISES, exerciseReading } from "./exercises.js";
import { mockFrame } from "./mockFrame.js";
import { armMetrics } from "./poseMetrics.js";
import { createPositionTracker, stabilizePosition } from "./positionGuide.js";

for (const exercise of Object.keys(EXERCISES)) {
  for (const side of ["left", "right"]) {
    const plan = completePlan({ exercise, side });
    test(`the pretend patient does ${exercise} with the ${side} arm`, () => {
      for (const value of [10, 60, 120]) {
        const reading = exerciseReading(exercise, armMetrics(mockFrame(plan, value), side, "2d"));
        assert.ok(Math.abs(reading.value - value) < 0.5, `${value} read as ${reading.value}`);
        assert.equal(reading.formOk, true);
      }
    });
    test(`the pretend patient stands correctly for ${exercise}, ${side} arm`, () => {
      const { stand, needsWrist } = EXERCISES[exercise];
      const tracker = createPositionTracker();
      stabilizePosition(mockFrame(plan, 10), side, 0, tracker, stand, needsWrist);
      assert.equal(stabilizePosition(mockFrame(plan, 10), side, 1000, tracker, stand, needsWrist).key, "perfect");
    });
  }
}
