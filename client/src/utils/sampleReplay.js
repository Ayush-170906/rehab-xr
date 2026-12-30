// A made-up movement for a sample session, built from its own numbers. Never shown as a recording.
import { EXERCISES } from "./exercises.js";
import { mockFrame } from "./mockFrame.js";
import { createRecorder, HZ, record } from "./replay.js";
import { ARMS } from "./poseMetrics.js";

const METRES = 0.00325; // per picture pixel: shoulder to hip is then half a metre
const HIP_Y = 344;
const HALF_WIDTH = 0.17; // metres from the middle of the body to a shoulder
const REST = 10;
const FAILED_TRIES = 3; // shown when no rep was completed
const FAULT = 40; // degrees at its worst
const FAULT_FRAMES = 8;
const FAULT_SHOWN = 25; // degrees from which the app would say so

// The flat pretend patient as body points in metres; side-on, the two sides get their depth.
function worldPoints({ exercise, side }, angle, fault) {
  const { landmarks, width, height } = mockFrame({ exercise, side }, angle, fault);
  const near = Object.values(ARMS[side]);
  const depth = EXERCISES[exercise].stand === "side" ? HALF_WIDTH : 0;
  return landmarks.map(({ x, y }, index) => ({
    x: (x * width - width / 2) * METRES,
    y: (y * height - HIP_Y) * METRES,
    z: near.includes(index) ? -depth : depth,
  }));
}

export function sampleReplay(session) {
  const { maxAngle, targetAngle, repsCompleted, formErrors, durationSec } = session;
  const tries = repsCompleted || FAILED_TRIES;
  const length = Math.floor((durationSec * HZ) / tries);
  const top = Math.floor(length / 2);
  const faultFrom = Math.floor(top / 2);
  const recorder = createRecorder();

  for (let i = 0; i < durationSec * HZ; i++) {
    const attempt = Math.floor(i / length);
    const step = i % length;
    // The first try is the best one; completed reps after it reach the target, failed ones less.
    const peak = attempt === 0 ? maxAngle : repsCompleted ? targetAngle : maxAngle - 5 * attempt;
    const share = attempt >= tries ? 0 : step <= top ? step / top : (length - step) / (length - top);
    const value = REST + ((peak - REST) * (1 - Math.cos(Math.PI * share))) / 2;
    const during = attempt < Math.min(formErrors, tries) && step >= faultFrom && step <= faultFrom + FAULT_FRAMES;
    const fault = during ? FAULT * Math.sin((Math.PI * (step - faultFrom)) / FAULT_FRAMES) : 0;
    record(recorder, worldPoints(session, value, fault), { value, tone: fault >= FAULT_SHOWN ? "fix" : "normal" }, (i * 1000) / HZ);
  }
  return recorder.frames;
}
