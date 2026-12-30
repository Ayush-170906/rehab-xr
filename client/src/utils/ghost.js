// The ghost arm shows the movement: up in 3 seconds, down in 3.
export const CYCLE_MS = 6000;
const LOW = 5;
const FOLLOWING = 15; // this far above rest, the patient is doing the movement
const IDLE_MS = 6000;

export function ghostAngle(ms, target) {
  return LOW + ((target - LOW) * (1 - Math.cos((2 * Math.PI * ms) / CYCLE_MS))) / 2;
}

// Before the first rep it shows whenever the arm rests; afterwards only after a long rest.
export function ghostShown({ reps, value, rest, restingMs }) {
  if (value > rest + FOLLOWING) return false;
  return reps === 0 || restingMs >= IDLE_MS;
}
