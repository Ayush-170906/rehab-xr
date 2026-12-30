# MENTAL-MODEL.md — the system in plain English

**In one line:** the camera measures how high the arm goes, the app counts the reps, and the therapist sets how high is high enough.

1. **See.** The browser finds the shoulders, elbows, wrists and hips in each camera frame. Nothing is sent anywhere.
2. **Position.** You pick an arm and stand side-on. It says "turn sideways", "step back" or "come closer", and measures nothing until you are placed well.
3. **Measure.** The arm angle is the angle at the shoulder between the line to the hip and the line to the elbow. Arm down is near 0°, straight up near 180°. Only the chosen arm is measured.
4. **Count.** A rep is: reach the target angle, then come back to 35° or lower. It counts on the way down.
5. **Coach.** A bent elbow, a lean, or (for elbow bends) a moving upper arm pauses the rep and says what to fix. Passing the safe limit warns at once and spoils that rep. **Stop** ends the session and keeps the finished reps.
6. **Show.** An arc on the patient's own joint fills as the arm moves, with a ring at the target, a red bar at the safe limit and a ghost arm showing the movement.
7. **Report.** The therapist picks the exercise, arm, target, safe limit and reps, and watches a chart. The chart shows sample data until real sessions exist.

**Mock mode** fakes a smoothly moving arm so the demo works without a camera.

## Things that will surprise you
- A bent elbow (under 160°) pauses rep credit until you straighten it.
- At the target rep count the session ends and a summary appears; mock sessions are not saved.
- "Shoulder flexion" and "abduction" look the same to this formula; it doesn't check the direction of the raise.
