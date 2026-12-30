import { test } from "node:test";
import assert from "node:assert/strict";
import { createExerciseSession, finishExerciseSession, stepExerciseSession } from "./exerciseSession.js";

const STEP = 1000 / 30;
const plan = {
  exercise: "shoulder-flexion", side: "right", targetAngle: 120, targetReps: 20, maxSafeAngle: 135,
};

// One rep: 2 s up and 2 s down, 30 readings a second. `frame(value)` builds each reading.
function move(session, { peak, reps = 1, frame, start = 0, from = 10 }) {
  let now = start;
  const steps = [];
  for (let rep = 0; rep < reps; rep += 1) {
    for (let i = 0; i < 120; i += 1) {
      const value = from + ((peak - from) * (1 - Math.cos((2 * Math.PI * i) / 120))) / 2;
      steps.push(stepExerciseSession(session, frame(value), now));
      now += STEP;
    }
  }
  // Rest so the last rep can be counted.
  for (let i = 0; i < 30; i += 1) {
    steps.push(stepExerciseSession(session, frame(from), now));
    now += STEP;
  }
  return { steps, now };
}

const straight = (value) => ({ angle: value, elbowAngle: 178, tilt: 0 });

test("10 good reps count 10", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 125, reps: 10, frame: straight });
  assert.equal(steps.at(-1).reps, 10);
});

test("reps with a bent elbow do not count", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 125, reps: 5, frame: (v) => ({ angle: v, elbowAngle: 130, tilt: 0 }) });
  assert.equal(steps.at(-1).reps, 0);
  assert.ok(steps.some((step) => step.message === "Keep your elbow straight — rep paused" && step.tone === "fix"));
});

test("reps that stop short do not count", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 100, reps: 5, frame: straight });
  assert.equal(steps.at(-1).reps, 0);
});

test("the session finishes once, at the target number of reps", () => {
  const session = createExerciseSession({ ...plan, targetReps: 2 });
  const { steps } = move(session, { peak: 125, reps: 4, frame: straight });
  assert.equal(steps.filter((step) => step.finishedNow).length, 1);
  assert.equal(steps.at(-1).reps, 2);
  assert.equal(session.summary.reps, 2);
  assert.equal(session.summary.endedEarly, false);
  assert.equal(session.summary.targetReps, 2);
  assert.equal(session.summary.exercise, "shoulder-flexion");
});

test("finishing twice keeps the first summary", () => {
  const session = createExerciseSession(plan);
  move(session, { peak: 125, reps: 1, frame: straight });
  const first = finishExerciseSession(session, 9000, { early: true });
  assert.equal(finishExerciseSession(session, 99000), first);
});

test("a hidden joint gives no step", () => {
  assert.equal(stepExerciseSession(createExerciseSession(plan), { angle: null, elbowAngle: null, tilt: null }, 0), null);
});

test("passing the safe limit warns at once and spoils the rep", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 155, reps: 1, frame: straight });
  assert.equal(steps.at(-1).reps, 0);
  assert.equal(session.stats.overLimitCount, 1);
  const warning = steps.find((step) => step.tone === "over");
  assert.equal(warning.message, "Lower your arm");
  assert.equal(warning.cue, "Lower your arm");
});

test("a bent elbow above the limit shows the safety warning, not the form cue", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 155, reps: 1, frame: (v) => ({ angle: v, elbowAngle: 130, tilt: 0 }) });
  assert.ok(steps.some((step) => step.tone === "over" && step.message === "Lower your arm"));
  assert.equal(session.stats.overLimitCount, 1);
});

test("the warning still works after the session is finished", () => {
  const session = createExerciseSession({ ...plan, targetReps: 1 });
  const first = move(session, { peak: 125, frame: straight });
  const second = move(session, { peak: 155, frame: straight, start: first.now });
  assert.ok(second.steps.some((step) => step.tone === "over"));
  assert.equal(second.steps.at(-1).reps, 1);
});

test("10 normal reps raise no false warning", () => {
  const session = createExerciseSession(plan);
  move(session, { peak: 128, reps: 10, frame: straight });
  assert.equal(session.stats.overLimitCount, 0);
});

// Upright at rest, tilted by `lean` degrees while the arm is raised.
const leans = (lean, base = 0) => (v) => ({ angle: v, elbowAngle: 178, tilt: v > 40 ? base + lean : base });

test("leaning during the raise earns no rep and says so", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 125, reps: 3, frame: leans(20) });
  assert.equal(steps.at(-1).reps, 0);
  assert.ok(steps.some((step) => step.message === "Stand tall — rep paused" && step.tone === "fix"));
});

test("a small lean still counts", () => {
  const session = createExerciseSession(plan);
  assert.equal(move(session, { peak: 125, reps: 3, frame: leans(8) }).steps.at(-1).reps, 3);
});

test("someone who always stands a little tilted is not flagged", () => {
  const session = createExerciseSession(plan);
  assert.equal(move(session, { peak: 125, reps: 3, frame: leans(0, 10) }).steps.at(-1).reps, 3);
});

test("a bent elbow is named before a lean", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 125, frame: (v) => ({ angle: v, elbowAngle: 130, tilt: v > 40 ? 25 : 0 }) });
  assert.ok(!steps.some((step) => step.message.startsWith("Stand tall")));
});

const abduction = { ...plan, exercise: "shoulder-abduction", targetAngle: 90, maxSafeAngle: 105 };
const elbow = { ...plan, exercise: "elbow-flexion", targetAngle: 120, maxSafeAngle: 135 };
const bend = (upperArm) => (value) => ({ angle: upperArm, elbowAngle: 180 - value, tilt: 0 });

for (const [name, base, good, bad, peaks] of [
  ["sideways raise", abduction, straight, (v) => ({ angle: v, elbowAngle: 130, tilt: 0 }), [95, 70, 125]],
  ["elbow bend", elbow, bend(5), bend(40), [125, 100, 150]],
]) {
  const [normal, short, over] = peaks;
  test(`${name}: 10 good reps count, bad form and short reps do not`, () => {
    const reps = (frame, peak, count) => move(createExerciseSession(base), { peak, reps: count, frame }).steps.at(-1).reps;
    assert.equal(reps(good, normal, 10), 10);
    assert.equal(reps(bad, normal, 5), 0);
    assert.equal(reps(good, short, 5), 0);
  });
  test(`${name}: passing the limit warns and earns nothing`, () => {
    const session = createExerciseSession(base);
    const { steps } = move(session, { peak: over, reps: 5, frame: good });
    assert.equal(steps.at(-1).reps, 0);
    assert.equal(session.stats.overLimitCount, 5);
  });
}

test("a hidden wrist gives no elbow reading", () => {
  assert.equal(stepExerciseSession(createExerciseSession(elbow), { angle: 5, elbowAngle: null, tilt: 0 }, 0), null);
});

test("stopping keeps finished reps only, and only once", () => {
  const session = createExerciseSession({ ...plan, targetReps: 8 });
  const done = move(session, { peak: 125, reps: 5, frame: straight });
  stepExerciseSession(session, straight(125), done.now + 500); // a rep half done
  const summary = finishExerciseSession(session, done.now + 600, { early: true });
  assert.equal(summary.reps, 5);
  assert.equal(summary.targetReps, 8);
  assert.equal(summary.endedEarly, true);
  assert.equal(finishExerciseSession(session, done.now + 900, { early: true }), summary);
  assert.equal(stepExerciseSession(session, straight(20), done.now + 1000).message, "Session stopped.");
});

test("stopping before any rep reports nothing done", () => {
  const summary = finishExerciseSession(createExerciseSession(plan), 1000, { early: true });
  assert.equal(summary.reps, 0);
  assert.equal(summary.durationSec, 0);
});

const tones = (steps) => steps.map((step) => step.tone).filter((tone, i, all) => tone !== all[i - 1]);

test("one good rep goes moving, near, reached, then moving again", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 125, frame: straight });
  assert.deepEqual(tones(steps), ["normal", "near", "good", "normal"]);
  assert.ok(steps.some((step) => step.message === "Almost there"));
  assert.ok(steps.some((step) => step.message === "Good. Now lower slowly"));
});

test("an elbow bend says to open slowly after the target", () => {
  const session = createExerciseSession(elbow);
  const { steps } = move(session, { peak: 125, frame: bend(5) });
  assert.ok(steps.some((step) => step.message === "Good. Now open slowly"));
});

test("each problem names the joint to mark", () => {
  const bent = move(createExerciseSession(plan), { peak: 125, frame: (v) => ({ angle: v, elbowAngle: 130, tilt: 0 }) });
  assert.equal(bent.steps.find((step) => step.tone === "fix").fixAt, "elbow");
  const lean = move(createExerciseSession(plan), { peak: 125, frame: leans(20) });
  assert.equal(lean.steps.find((step) => step.tone === "fix").fixAt, "shoulder");
  const loose = move(createExerciseSession(elbow), { peak: 125, frame: bend(40) });
  assert.equal(loose.steps.find((step) => step.tone === "fix").fixAt, "shoulder");
});

test("after passing the limit the patient is told to go back to rest", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 155, frame: straight });
  const last = steps.map((step) => step.tone).lastIndexOf("over");
  assert.equal(steps[last + 1].message, "Go back to rest, then try again");
});

test("the count is spoken as a number", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 125, reps: 2, frame: straight });
  assert.deepEqual(steps.map((step) => step.cue).filter(Boolean), ["Rep 1", "Rep 2"]);
});

// A frame function whose elbow (or tilt) misbehaves between two readings.
function glitch(from, to, bad) {
  let i = 0;
  return (value) => {
    const inside = i >= from && i < to;
    i += 1;
    return { angle: value, elbowAngle: 178, tilt: 0, ...(inside ? bad : {}) };
  };
}

test("a 200 ms flicker of the elbow is ignored", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 125, frame: glitch(40, 46, { elbowAngle: 150 }) });
  assert.ok(!steps.some((step) => step.tone === "fix"));
  assert.equal(session.stats.formErrors, 0);
  assert.equal(steps.at(-1).reps, 1);
});

test("a 200 ms lean is ignored", () => {
  const session = createExerciseSession(plan);
  move(session, { peak: 125, frame: glitch(40, 46, { tilt: 30 }) });
  assert.equal(session.stats.formErrors, 0);
});

test("an elbow that stays bent is flagged after about 300 ms", () => {
  const session = createExerciseSession(plan);
  const { steps } = move(session, { peak: 125, frame: glitch(40, 120, { elbowAngle: 130 }) });
  const first = steps.findIndex((step) => step.tone === "fix");
  assert.ok(first >= 49 && first <= 58, `first warning at reading ${first}`);
  assert.equal(session.stats.formErrors, 1);
});
