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

// Seconds from the first frame to the last.
export const replayLength = (frames) => (frames.length - 1) / HZ;

// The body at one moment: { joints: { 11: [x, y, z], … }, angle, mark }, or null when not tracked.
export function poseAt(frames, seconds) {
  const place = Math.min(Math.max(seconds * HZ, 0), frames.length - 1);
  const index = Math.floor(place + 1e-6); // 0.3 * 10 is a little under 3
  const from = frames[index];
  if (!from.length) return null;
  const next = frames[index + 1];
  const to = next?.length ? next : from;
  const share = Math.max(place - index, 0);
  const at = (i) => from[i] + (to[i] - from[i]) * share;
  return {
    joints: Object.fromEntries(JOINTS.map((joint, i) => [joint, [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)]])),
    angle: at(ANGLE),
    mark: from[MARK],
  };
}

// Where each form error or passed limit begins.
export const errorStarts = (frames) => frames
  .map((frame, index) => ({ index, mark: frame[MARK], angle: frame[ANGLE] }))
  .filter(({ index, mark }) => mark > 0 && frames[index - 1]?.[MARK] !== mark);

// The angle over time as [index, angle] lines, broken where nothing was tracked.
export function angleLines(frames) {
  const lines = [];
  frames.forEach((frame, index) => {
    if (!frame.length) return;
    if (!frames[index - 1]?.length) lines.push([]);
    lines.at(-1).push([index, frame[ANGLE]]);
  });
  return lines;
}
