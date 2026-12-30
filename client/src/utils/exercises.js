// One table for every exercise. The browser and the server both use it, so keep it free of
// browser code.

const ELBOW_STRAIGHT = 160; // degrees; less than this counts as a bent elbow
const UPPER_ARM_STILL = 30; // degrees from the body allowed during an elbow bend

const straightElbowRaise = ({ angle, elbowAngle }) => (
  angle === null ? null : { value: angle, formOk: elbowAngle === null || elbowAngle >= ELBOW_STRAIGHT }
);

const ELBOW_DOWN = 55; // degrees from the body allowed while bringing the hand to the mouth

const NOD_LIMIT = 10; // the head may tip this far, in percent of the shoulder width

const SIDE_ON = "Stand side-on, about 2 m away, with your {side} arm nearest the camera.";

// unit: what the number means. limited: has a safe limit. scored: form can be judged.
const ARM = { unit: "°", part: "arm", limited: true, scored: true };

const shoulder = {
  ...ARM,
  min: 30,
  safeMargin: 15, // default safe limit above the target
  max: 180,
  rest: 35,
  formCue: "Keep your elbow straight",
  overCue: "Lower your arm",
  checksLean: true,
  needsWrist: false,
  pivot: "shoulder",
  fixAt: "elbow",
  returnCue: "Good. Now lower slowly",
  read: straightElbowRaise,
};

export const MAX_HOLD = 10; // seconds

export const TOUCH_ORDER = ["index", "middle", "ring", "little"];
const touchCue = (reps) => `Touch your thumb to your ${TOUCH_ORDER[reps % TOUCH_ORDER.length]} finger`;

export const EXERCISES = {
  "shoulder-flexion": {
    ...shoulder, name: "Raise arm forward", stand: "side", standText: SIDE_ON, defaultTarget: 120, startCue: "Raise your arm toward the target",
  },
  "shoulder-abduction": {
    ...shoulder, name: "Raise arm sideways", stand: "front", standText: "Face the camera, about 2 m away.", defaultTarget: 90, startCue: "Raise your arm out to the side",
  },
  "shoulder-extension": {
    ...shoulder,
    name: "Arm backwards",
    stand: "side",
    standText: SIDE_ON,
    backward: true, // the target is behind the body
    min: 30,
    max: 60,
    defaultTarget: 40,
    rest: 15,
    startCue: "Take your arm back toward the target",
    overCue: "Bring your arm forward",
    returnCue: "Good. Now bring it back slowly",
    // In front of the body counts as rest: only a backward reach is measured.
    read: ({ angle, elbowAngle, behind }) => (angle === null ? null : { value: behind ? angle : 0, formOk: elbowAngle === null || elbowAngle >= ELBOW_STRAIGHT }),
  },
  "elbow-flexion": {
    ...ARM,
    name: "Bend elbow",
    stand: "side",
    standText: "Sit or stand side-on, with your {side} arm nearest the camera and your hand in view.",
    min: 30,
    max: 150,
    safeMargin: 30, // a natural full bend is about 145 degrees
    defaultTarget: 120,
    rest: 30,
    formCue: "Keep your upper arm still",
    overCue: "Open your elbow slowly",
    startCue: "Bend your elbow",
    checksLean: false,
    needsWrist: true,
    pivot: "elbow",
    fixAt: "shoulder",
    returnCue: "Good. Now open slowly",
    read: ({ angle, elbowAngle }) => (
      angle === null || elbowAngle === null ? null : { value: 180 - elbowAngle, formOk: angle <= UPPER_ARM_STILL }
    ),
  },
  "hand-to-mouth": {
    ...ARM,
    name: "Hand to mouth",
    stand: "side",
    standText: "Sit or stand side-on, with your {side} arm nearest the camera and your hand in view.",
    min: 100,
    max: 150,
    safeMargin: 30,
    defaultTarget: 130,
    rest: 30,
    upperShare: 0.3, // how far the upper arm comes forward, for each degree the elbow bends
    formCue: "Keep your elbow down",
    overCue: "Open your elbow slowly",
    startCue: "Bring your hand to your mouth",
    returnCue: "Good. Now lower your hand",
    checksLean: true, // taking the mouth to the hand is the usual shortcut
    needsWrist: true,
    pivot: "elbow",
    fixAt: "shoulder",
    // The bend reaches the target only with the hand at the mouth.
    read: ({ angle, elbowAngle, atMouth, target = Infinity }) => (
      angle === null || elbowAngle === null ? null : { value: atMouth ? 180 - elbowAngle : Math.min(180 - elbowAngle, target - 1), formOk: angle <= ELBOW_DOWN }
    ),
  },
  "shoulder-shrug": {
    name: "Shoulder shrug",
    unit: "%",
    part: "shoulder",
    limited: false,
    scored: true,
    lift: true, // measured from the patient's own relaxed shoulders (shrug.js)
    stand: "shoulders",
    standText: "Face the camera, about 1.5 m away. Let your shoulders relax first.",
    min: 50,
    max: 100,
    defaultTarget: 70,
    rest: 30,
    formCue: "Keep your head up",
    startCue: "Lift your shoulders toward your ears",
    returnCue: "Good. Now let them down slowly",
    checksLean: false,
    needsWrist: false,
    fixAt: "shoulder",
    read: ({ angle, nod = 0 }) => (angle === null ? null : { value: angle, formOk: Math.abs(nod) <= NOD_LIMIT }),
  },
  "hand-grip": {
    name: "Open and close hand",
    unit: "%",
    part: "hand",
    limited: false,
    scored: false,
    stand: "hand",
    standText: "Sit facing the camera, about half a metre away. Hold up your {side} palm.",
    min: 50,
    max: 100,
    defaultTarget: 80,
    rest: 30,
    startCue: "Open your hand",
    returnCue: "Good. Now close slowly",
    needsWrist: false,
    // The engine's "angle" is the opening in percent here.
    read: ({ angle }) => (angle === null ? null : { value: Math.min(angle, 100), formOk: true }),
  },
  "finger-touch": {
    name: "Thumb to fingertips",
    unit: "%",
    part: "hand",
    limited: false,
    scored: false,
    stand: "hand",
    standText: "Sit facing the camera, about half a metre away. Hold up your {side} palm.",
    min: 50,
    max: 100,
    defaultTarget: 90,
    rest: 30,
    touch: true, // one rep is one touch, finger after finger
    startCue: touchCue(0),
    cueAt: touchCue,
    returnCue: "Good. Now open your hand",
    needsWrist: false,
    // The engine's "angle" is how close the thumb is to the finger whose turn it is, in percent.
    read: ({ angle }) => (angle === null ? null : { value: angle, formOk: true }),
  },
};

export const isExercise = (id) => typeof id === "string" && Object.hasOwn(EXERCISES, id);

// The number that is tracked, and whether the form is acceptable. Null when a joint is hidden.
export function exerciseReading(id, pose) {
  return EXERCISES[id].read(pose);
}

// An old record may name an exercise that no longer exists; those were all angles.
export const amount = (id, value) => `${Math.round(value)}${isExercise(id) ? EXERCISES[id].unit : "°"}`;

export const standText = ({ exercise, side }) => EXERCISES[exercise].standText.replace("{side}", side);

// Fills what older saved plans don't have.
export function completePlan(plan) {
  const exercise = EXERCISES[plan.exercise];
  const targetAngle = plan.targetAngle ?? exercise.defaultTarget;
  return {
    exercise: plan.exercise,
    side: plan.side ?? "right",
    targetAngle,
    targetReps: plan.targetReps ?? 8,
    // Opening a hand has no safe limit: 100% is as far as the reading goes, so nothing warns.
    maxSafeAngle: exercise.limited ? plan.maxSafeAngle ?? Math.min(exercise.max, targetAngle + exercise.safeMargin) : exercise.max,
    ...(plan.holdSec > 0 && { holdSec: plan.holdSec }), // seconds to stay at the top
  };
}

// { field: message }; empty when the plan is valid. `side` and `maxSafeAngle` may be left out.
export function planErrors(plan) {
  if (!isExercise(plan?.exercise)) return { exercise: "Choose an exercise." };
  const { min, max, limited, unit } = EXERCISES[plan.exercise];
  const inRange = (value) => Number.isFinite(value) && value >= min && value <= max;
  const errors = {};
  if (plan.side !== undefined && plan.side !== "left" && plan.side !== "right") errors.side = "Choose left or right.";
  if (!inRange(plan.targetAngle)) errors.targetAngle = `Enter ${unit === "%" ? "a number" : "an angle"} from ${min} to ${max}.`;
  if (limited && plan.maxSafeAngle !== undefined) {
    if (!inRange(plan.maxSafeAngle)) errors.maxSafeAngle = `Enter a limit from ${min} to ${max}.`;
    else if (!errors.targetAngle && plan.targetAngle > plan.maxSafeAngle) {
      errors.targetAngle = "The target can't be higher than the safe limit.";
    }
  }
  if (plan.holdSec !== undefined && !(Number.isInteger(plan.holdSec) && plan.holdSec >= 0 && plan.holdSec <= MAX_HOLD)) {
    errors.holdSec = `Enter whole seconds from 0 to ${MAX_HOLD}.`;
  }
  if (!Number.isInteger(plan.targetReps) || plan.targetReps < 1 || plan.targetReps > 100) {
    errors.targetReps = "Enter a whole number from 1 to 100.";
  }
  return errors;
}
