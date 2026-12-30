import { EXERCISES } from "./exercises.js";

// One sentence about what to do next time, most important first.
export function advice({ exercise, reps, formErrors, overLimitCount, maxSafeAngle, endedEarly }) {
  if (overLimitCount > 0) {
    return `Stay below ${maxSafeAngle}°. You passed it ${overLimitCount} ${overLimitCount === 1 ? "time" : "times"}.`;
  }
  if (formErrors > 0 && formErrors * 2 >= reps) {
    return `Next time, ${EXERCISES[exercise].formCue.toLowerCase()}.`;
  }
  if (endedEarly) return "Rest, then carry on when you feel ready.";
  return "Smooth and steady. Keep going like this.";
}
