import { amount, EXERCISES } from "./exercises.js";
import { painWorse } from "./redFlags.js";

// One sentence about what to do next time, most important first.
export function advice({ exercise, reps, formErrors, overLimitCount, maxSafeAngle, endedEarly, painBefore, painAfter }) {
  if (painWorse(painBefore, painAfter)) {
    const what = painAfter > painBefore ? "Your pain went up." : "Your pain is high.";
    return `${what} Rest, and contact your physiotherapist before the next session.`;
  }
  if (overLimitCount > 0) {
    return `Stay below ${amount(exercise, maxSafeAngle)}. You passed it ${overLimitCount} ${overLimitCount === 1 ? "time" : "times"}.`;
  }
  if (formErrors > 0 && formErrors * 2 >= reps) {
    return `Next time, ${EXERCISES[exercise].formCue.toLowerCase()}.`;
  }
  if (endedEarly) return "Rest, then carry on when you feel ready.";
  return "Smooth and steady. Keep going like this.";
}
