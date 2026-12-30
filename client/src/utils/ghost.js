// The ghost arm shows the movement: up in 3 seconds, down in 3.
export const CYCLE_MS = 6000;
const LOW = 5;
const FOLLOWING = 15; // this far above rest, the patient is doing the movement
const IDLE_MS = 6000;

// The share of the way to the top at `ms`: up, stay there for `holdMs`, and down again.
export function rise(ms, holdMs = 0) {
  const half = CYCLE_MS / 2;
  const time = ms % (CYCLE_MS + holdMs);
  const moving = time < half ? time : time < half + holdMs ? half : time - holdMs;
  return (1 - Math.cos((2 * Math.PI * moving) / CYCLE_MS)) / 2;
}

export function ghostAngle(ms, target, holdMs = 0) {
  return LOW + (target - LOW) * rise(ms, holdMs);
}

// Before the first rep it shows whenever the arm rests; afterwards only after a long rest.
export function ghostShown({ reps, value, rest, restingMs }) {
  if (value > rest + FOLLOWING) return false;
  return reps === 0 || restingMs >= IDLE_MS;
}
