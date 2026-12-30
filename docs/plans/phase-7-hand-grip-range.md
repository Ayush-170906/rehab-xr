# Phase 7: Hand Grip and Range Check — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session, no sub-agents. Steps use `- [ ]` for tracking.

**Goal:** A patient can do a fourth exercise, opening and closing the hand, and can check today's comfortable range before any exercise.

**Architecture:** Hand grip is one more row in the exercise table, measured in percent instead of degrees, and it goes through the same rep engine. A session loads either the body model or the hand model, never both. The range check wraps the same engine with its own messages.

**Tech stack:** React 18, MediaPipe Tasks Vision 0.10.35 (`HandLandmarker`, already installed), Express 4, Mongoose 9, `node:test`. No new packages.

**Spec:** `PRD.md` FR-13, FR-14; `TRD.md` section 3; `ROADMAP.md` Phase 7 (R-54, R-55).

## Context
The three exercises so far are all arm movements. Hand opening is common in stroke recovery and gives the therapist one more choice to show the judges. The range check answers "how far can you go today?" before the target is chased.

### Your decisions
- Build hand grip **and** the range check. WebXR (R-15) is dropped.
- The three sample patients and their stories stay as they are. The therapist picks hand grip in the plan form.
- The range check is optional, and its result is saved for the therapist.

### What I found
| Finding | What the plan does |
|---|---|
| The spec scales opening to the patient's *own* open hand. Then every patient reaches about 100% every day, and progress is invisible | One fixed scale for everybody, so 60% today and 70% next week can be compared. The two end values are estimates until your camera check |
| The spec stores a separate `gripPercent`. Every chart, alert and suggestion already reads `maxAngle` | Keep `maxAngle`; the exercise says whether it means ° or %. One field, no second path |
| Opening the hand has no safe limit in the spec | No limit is shown, asked for or warned about |
| Nothing about form can be judged for a hand. A stored "100% form" would be invented | No form score for hand grip: "–" on screen, nothing stored, and no "+5" suggestion, which depends on form |
| "No face or hand landmarks" may be sent | Hand sessions have no movement replay; the checkbox doesn't appear |
| The hand model's 3D points have the same numbering as other body points in the replay recorder | Hand frames never carry 3D points, so finger positions can't end up in a replay (tested) |
| After the range check the patient stands 2 m from the laptop | The exercise starts by itself; no button to walk to |
| Your rule: passing the safe limit once means "Needs attention" | Passing it during the range check counts too |

The camera checks of Phases 1 to 6 are still open. Nothing here depends on them, but the longer they wait, the later any tracking fault shows up.

## Global constraints
- "Camera frames, images and audio are never stored, uploaded or logged." No hand landmarks leave the browser.
- "Never accept or suggest a target above the maximum safe angle. The patient screen must not change the plan." The range check only informs the therapist.
- No medical claims. Default values are for the demo, not prescriptions.
- Colours only from the existing variables; no purple, violet or indigo; nothing under 14px; never colour alone.
- One local commit per task on `gaurav`. Push when you say so.

## The screens
```
TODAY                                         HAND GRIP, live
Open and close hand, left hand                Open and close hand       ( target arc over the fingers )
6 reps to 80% open.                           Left hand                    \  |  |  /
Sit facing the camera, about half a metre     64%                           \ |  | /     fingertips touch
away. Hold up your left palm.                 3 of 6 reps                    [palm]      the arc at the target
[Start exercise] [Check my range first]       "Open your hand"

RANGE CHECK (any exercise)                    THERAPIST
Range check                                   Current reach 124°   Average form 86%
96°                                           Last range check 96°, 30 Dec
2 of 3 reaches
"Go as far as is comfortable"  (no target shown; safe limit still warns)
then: "Your best today is 96°. Now the exercise."  -> starts by itself after 4 s
```

---

### Task 1: Units, with no visible change
**Modify** `client/src/utils/exercises.js` and its test, and every place that prints "°": `ArcOverlay`, `FinishScreen`, `HistoryTable`, `MoveFigure`, `PoseTracker`, `ReachChart`, `Report`, `TherapistDash`, `TodayScreen`, `advice.js`, `patientRows.js`, `redFlags.js`.

**Produces:** in each table row `unit: "°"`, `part: "arm"`, `limited: true`, `scored: true`; `amount(exercise, value): string`, for example `"124°"`.

- [ ] Save this plan as `docs/plans/phase-7-hand-grip-range.md`.
- [ ] Failing test: `amount("shoulder-flexion", 123.6)` is `"124°"`; an unknown exercise in an old record falls back to degrees and doesn't crash.
- [ ] Replace the printed units. `ReplayView` and `DebugPanel` stay: they only ever show angles.
- [ ] All 178 existing tests pass unchanged, which shows that nothing visible moved.
- [ ] Commit `refactor: let each exercise name its unit`.

### Task 2: Hand grip for the patient (R-54)
**Create** `client/src/utils/handGrip.js` and `mockHand.js`, each with a test. **Modify** `exercises.js`, `usePoseTracking.js`, `positionGuide.js`, `PoseTracker.jsx`, `MoveFigure.jsx`, `TodayScreen.jsx`, `FinishScreen.jsx`, `App.jsx`.

**Produces:**
- Table row `hand-grip`: "Open and close hand", unit "%", part "hand", stand "hand", target 50–100, default 80, rest 30, `limited: false`, `scored: false`. Its plan always has `maxSafeAngle` 100, and the reading never exceeds 100, so the warning can't fire.
- `handOpening(hand, size): number | null`: average distance from wrist (0) to the four fingertips (8, 12, 16, 20), divided by palm length (0 to 9), scaled to 0–100 between `CLOSED = 1.0` and `OPEN = 1.8`. The thumb is left out.
- `palmShown(hand, size, side): boolean`, from the order of the knuckles (5 and 17) around the wrist.
- `gripArc(hand, size, percent)`: centre at the wrist, radius where the fingertips are at that percent.
- `mockHand(plan, value)`: 21 points whose opening is `value`.
- `usePoseTracking({ model: "pose" | "hand" })`; hand frames have `hand` and `world: null`.

- [ ] Failing tests, opening: flat hand 100, fist 0, halfway about 50; the same at any distance, turned 45° and in a wide picture; a missing point gives null.
- [ ] Failing tests, palm: right palm accepted for "right" and refused for "left"; the back of the right hand refused for "right"; still correct with a fist and a tilted hand.
- [ ] Failing tests, `mockHand`: opening matches the value within 1 for 0 to 100, for both hands.
- [ ] Failing tests, engine: 6 openings to 85% count 6 reps; opening to 70% counts none; closing only to 40% counts none; 100% never warns.
- [ ] Failing test, recorder: a hand frame adds nothing to a replay.
- [ ] Position messages, one at a time: "Hold your left hand up in the picture.", "Show the palm of your left hand.", "Move your hand a little closer.", "Move your hand back a little.", "Good position. Start when you are ready." Nothing is measured while the hand is missing or the wrong way round.
- [ ] Drawing, on the existing canvas: thin hand lines, the target arc over the fingers, the current opening filling toward it, a mark for the personal best. The number stays in the left panel, because text on the canvas would be mirrored.
- [ ] Today: "6 reps to 80% open." without "Don't pass". Finish: "opened your hand to 86%", no form number. A drawn hand replaces the figure on both.
- [ ] The hand model loads only for this exercise, from the same Google address as the body model. Leaving the screen closes it and stops the camera.
- [ ] Commit `feat: add the hand grip exercise`.

### Task 3: Hand grip for the therapist and the server (R-54)
**Modify** `server/routes/api.js`, `server/models/Session.js`, `TherapistDash.jsx`, `ReachChart.jsx`, `Report.jsx`, `HistoryTable.jsx`, `progress.js`, `suggestion.js`, and their tests.

- [ ] Failing tests: average form ignores hand sessions, and is "–" when there are no others; no suggestion for hand grip; a drop of 10 or more is still flagged and reads "Best reach 60%, 14% below the last 3 sessions".
- [ ] Plan form: "Hand" instead of "Arm", "Target opening" in %, no safe limit field. The errors say "Enter a number from 50 to 100."
- [ ] Chart from 0 to 100 with no limit line and no limit in its key. The report says "Plan: target 80%, 6 reps per session." History shows "–" for form and replay.
- [ ] Server: `maxAngle` above 100 is refused for hand grip; `accuracy` is not required for it and is dropped if sent; the other three exercises keep today's rules.
- [ ] Check on `rehabxr_test`: save a hand plan and session, read both back; refuse a target of 40, a target of 110 and a reach of 120; an arm session without `accuracy` is still refused.
- [ ] Commit `feat: show hand grip to the therapist`.

### Task 4: Range check (R-55)
**Create** `client/src/utils/rangeCheck.js` with a test. **Modify** `TodayScreen.jsx`, `App.jsx`, `PoseTracker.jsx`, `ArcOverlay.jsx`, `FinishScreen.jsx`, `progress.js`, `TherapistDash.jsx`, `Report.jsx`, `Session.js`, `api.js` (server).

**Produces:**
- `createRangeCheck(plan)`, `stepRangeCheck(check, pose, now): step & { reaches, best, done }`. It wraps `stepExerciseSession` with a target of rest + 15 and 3 reps, and keeps the highest point of each reach.
- `summary.startingRange`, saved as an optional number on the session.
- `progress(...).range: { value, date } | null`, for the chosen exercise and side.

- [ ] Failing tests: reaches to 80, 96 and 90 give 96; a reach with bad form or past the safe limit is not one of the three and never becomes the best; a small wobble is not a reach; passing the limit raises the same warning; works for hand grip.
- [ ] "Check my range first" on Today, next to "Start exercise". It needs the pain score too, and is not offered when pain is high.
- [ ] On screen: "Range check", "2 of 3 reaches", no target ring, no ghost arm. The safe limit stays visible. After the third reach: "Your best today is 96°. Now the exercise.", spoken too, and the exercise starts after 4 seconds.
- [ ] Reps start at 0 after the check. Movement during the check is not recorded for the replay. Limit warnings during the check are added to the session's count.
- [ ] "Stop" during the check ends the session as today; an unfinished check saves no range. Switching to mock mode or back starts the check again.
- [ ] Finish shows "Range check: 96°". The therapist sees "Last range check 96°, 30 Dec", and the report has it in one line. No check yet: nothing is shown.
- [ ] Server: `startingRange` 0–180 (0–100 for hand grip); a session without it is still accepted.
- [ ] Commit `feat: add an optional range check`.

### Task 5: Check and document
- [ ] Full story in the browser on `rehabxr_test`, with a fake camera giving hand points: choose hand grip for Meena, save the plan, check the range, do 6 reps, save, open Therapist, chart, report. Then the same with the range check for Ramesh's arm, passing the limit once during the check: he must appear under "Needs attention".
- [ ] The real hand model loads in Chrome with an empty fake picture and gives no errors. This proves loading, not accuracy.
- [ ] Mock mode for hand grip; API stopped; 1366×768, 1920×1080 and 768 wide; no sideways scroll; no console errors; camera off after leaving.
- [ ] The three arm exercises still work, and Ramesh's report is still one page as a real PDF.
- [ ] Delete `rehabxr_test`. Your real database needs no change and no reset.
- [ ] Update TRD, PRD, UIUX, ARCHITECTURE, ROADMAP (R-15 dropped), HANDOVER (Phase 6 is pushed), MODELS, DECISIONS, DIFFS, TEST-PLAN, DEMO and `docs/physio-review.md` (are 80% and 30% sensible?).
- [ ] `npm test` and build, then commit `docs: record phase 7`.

## For you: the real-camera check (about 10 minutes)
1. Choose hand grip for Meena and save. Do 10 slow grips: 10 must count.
2. Open http://127.0.0.1:4173/?debug=1 and tell me the number for your flat hand and for your fist. I set the two ends of the scale from that.
3. Try the wrong hand and the back of your hand: it must ask for the right one.
4. Do one range check with your arm.

If you have 30 minutes, do TEST-PLAN.md section 0 at the same time.

## Gate
10 real grips count as 10, the best of 3 reaches is shown and saved, and the three arm exercises behave exactly as before.

## Review focus: likely to go wrong, and where it is checked
1. Percent and degrees mixed up on some screen (Task 1 list, Task 5 story).
2. A real hand never reaching 80%, or never closing to 30%, because the scale is an estimate (your check, step 2).
3. Finger positions in a saved replay (Task 2 test).
4. The range check pushing someone past the limit, or hiding that they passed it (Task 4 tests, Task 5 story).
5. The other hand's back looks like the right palm to this check, so it is accepted. Known limit, written in the code and in TRD.

## Not in this phase
WebXR, finger-by-finger results, a hand replay, changing the target from the range check. Offline model files and closing the API to other sites are Phase 8.

If time runs short, your cut order drops the range check first. That is why hand grip comes first.

## Working rhythm
Tasks run one after another and need nothing from you until the camera check.
