// The movement replay: positions of 8 upper-body joints, 10 times a second. The browser records
// it and the server checks it, so keep this file free of browser code.

export const JOINTS = [11, 12, 13, 14, 15, 16, 23, 24]; // shoulders, elbows, wrists, hips
export const HZ = 10;
export const MAX_FRAMES = 1800; // 3 minutes
const ANGLE = JOINTS.length * 3; // after x, y, z of each joint, in metres
const MARK = ANGLE + 1; // 0 fine, 1 form error, 2 above the safe limit
const FRAME_LENGTH = MARK + 1;
const FAR = 3; // metres from the hips; anything further is not a body
const SHORT_GAP = 2; // missed frames that are filled in; up to 300 ms between two readings

const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits;
const position = (value) => round(Math.min(Math.max(value, -FAR), FAR), 3);

// Kept in memory only, until the patient chooses to save it.
export const createRecorder = () => ({ startedAt: null, frames: [] });

// `world`: the 33 body points in metres, or null. `step`: what the exercise engine just showed.
export function record(recorder, world, step, now) {
  if (!world) return;
  const { frames } = recorder;
  recorder.startedAt ??= now;
  const slot = Math.floor(((now - recorder.startedAt) * HZ) / 1000);
  if (slot < frames.length || slot >= MAX_FRAMES) return;
  // Lost time stays in the recording, so it plays at the speed it happened.
  const missed = slot - frames.length;
  const filler = missed <= SHORT_GAP ? frames.at(-1) : [];
  for (let i = 0; i < missed; i++) frames.push(filler);
  const mark = { fix: 1, over: 2 }[step.tone] ?? 0;
  frames.push([...JOINTS.flatMap((joint) => [world[joint].x, world[joint].y, world[joint].z].map(position)), round(step.value, 1), mark]);
}

const within = (value, min, max) => typeof value === "number" && value >= min && value <= max;
const isFrame = (frame) => frame.length === FRAME_LENGTH
  && frame.every((value, i) => (i < ANGLE ? within(value, -FAR, FAR) : i === ANGLE ? within(value, 0, 180) : [0, 1, 2].includes(value)));

// What is wrong with a replay sent to the server, or null. An empty frame means "not tracked".
export function replayError(frames) {
  if (!Array.isArray(frames) || !frames.length || frames.length > MAX_FRAMES) return `frames must be a list of 1 to ${MAX_FRAMES}`;
  if (!frames.every((frame) => Array.isArray(frame) && (!frame.length || isFrame(frame)))) return `each frame must be empty or ${FRAME_LENGTH} numbers in range`;
  return frames.some((frame) => frame.length) ? null : "frames hold no movement";
}
