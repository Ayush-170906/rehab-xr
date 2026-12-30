# Phase 2: Exercises and Safety — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session, no sub-agents. Steps use `- [ ]` for tracking.

**Goal:** The therapist picks one of three exercises, an arm, a target and a safe limit. The patient does it with form checks, a warning past the limit and a Stop button.

**Architecture:** One table describes every exercise; the browser and the server both use it. All rep, form and safety rules move out of `PoseTracker.jsx` into one tested engine that both camera and mock mode run through.

**Tech stack:** React 18, Express 4, Mongoose 9, `node:test`. **No new packages.**

**Spec:** `PRD.md` FR-04, 06, 08, 10, 21 and section 8; `TRD.md` sections 3, 5, 6; `ROADMAP.md` Phase 2.

## Context
Today the app has one exercise, no safe limit and no way to stop early. Those are "never cut" items for the final.

**Phase 1's gate is still open:** you haven't tried the new tracking with a real camera. This plan therefore proves the logic with simulated movement, and ends with **one combined camera check for both phases**. If tracking turns out to be slow or wrong, that gets fixed before Phase 3 starts.

Problems found while planning, fixed on the way:

| Problem | Where | Task |
|---|---|---|
| Switching from mock mode to the camera keeps the fake best reach and accuracy, which can then be **saved as a real session** (new, B-015) | `PoseTracker.jsx` | 1 |
| Turning the camera off mid-session loses the reps but keeps the rest (B-014) | `PoseTracker.jsx` | 1 |
| A safety voice cue is dropped if another cue played in the last 2.5 s (B-013) | `voiceCues.js` | 2 |
| The patient's summary has a button that raises the target, with no limit (B-012) | `App.jsx`, `SessionSummary.jsx` | 4 |

## Global constraints
- The target can never be above the safe limit, on screen or in the API. The patient screen never changes the plan.
- The app **warns**; never describe the safe limit as protection. Thresholds are starting values, not medical advice.
- Webcam frames are never stored or sent. Mock sessions are never saved. Old plans and sessions must keep loading.
- No purple. Buttons at least 48px. Every colour state also has words.
- One local commit per task on `gaurav`. Push after the gate, or when you say so.

## Exercise table
| | Shoulder flexion | Shoulder abduction | Elbow flexion |
|---|---|---|---|
| id | `shoulder-flexion` | `shoulder-abduction` | `elbow-flexion` |
| Name on screen | Raise arm forward | Raise arm sideways | Bend elbow |
| Stand | Side-on | Facing the camera | Side-on |
| Measured | Hip–shoulder–elbow | Hip–shoulder–elbow | 180° − elbow angle |
| Target range | 30–180° | 30–180° | 30–150° |
| Default target | 120° | 90° | 120° |
| Rest | 35° or less | 35° or less | 30° or less |
| Form rule | Elbow 160° or straighter | Elbow 160° or straighter | Upper arm within 30° of the body |
| Form cue | Keep your elbow straight | Keep your elbow straight | Keep your upper arm still |
| Lean check | Yes | Yes | No |
| Over-limit cue | Lower your arm | Lower your arm | Open your elbow slowly |

All use the 2D angle until the protractor check says otherwise. A plan with no safe limit gets **target + 15°**, capped at the exercise maximum.

---

### Task 1: One engine for all rules (R-34)
Shoulder flexion only; the same behaviour, apart from the two bug fixes.

**Create** `client/src/utils/exercises.js` and `client/src/utils/exerciseSession.js`, each with a `.test.js`. **Modify** `PoseTracker.jsx`, `sessionSummary.js`.

**Produces**
```js
// exercises.js: plain data and pure functions; also imported by the server
EXERCISES[id]                        // the table above
exerciseReading(id, { angle, elbowAngle })  // { value, formOk } | null when a needed joint is hidden
completePlan(plan)                   // fills side "right" and maxSafeAngle
planErrors(plan)                     // { field: message }, {} when valid

// exerciseSession.js
createExerciseSession(plan)
stepExerciseSession(session, { angle, elbowAngle, tilt }, nowMs)
  // { value, reps, maxAngle, message, tone: "normal" | "fix" | "over" | "done", cue, finishedNow } | null
finishExerciseSession(session, nowMs, { early })  // summary for the finish screen
// plan = { exercise, side, targetAngle, targetReps, maxSafeAngle }
```
- [x] Save this plan as `docs/plans/phase-2-exercises.md`.
- [x] Write failing tests that feed 30 readings a second, 2 s up and 2 s down: 10 reps to 125° (target 120°) count 10; 5 with a 130° elbow count 0; 5 to 100° count 0.
- [x] Implement by moving the filters, `recordFrame`, `updateRepCounter` and messages out of `measure()`. Reuse `createOneEuro` for both angles, and `sessionSummary.js`, renaming its `elbowBent` to `badForm`.
- [x] `PoseTracker` takes one `plan` prop in place of `targetAngle`, `targetReps` and `side`. Camera and mock both call `stepExerciseSession`.
- [x] A new engine session starts on: new session, plan change, **or switching between mock and camera** (B-015). Turning the camera off and on **keeps** the session (B-014).
- [x] Check in the browser: mock session finishes; mock, then camera, starts from 0.
- [x] Commit `refactor: run reps and form through one exercise engine`.

### Task 2: Safe limit and voice that is never held back (R-36)
**Modify** `angleMath.js`, `exerciseSession.js`, `voiceCues.js`, `PoseTracker.jsx`, `App.jsx`, `styles.css`.

- [x] Write failing tests for the rep counter:
```js
// target 120, safe limit 135
// 3 readings in a row above 135: over-limit starts, one event
// 2 readings above, then below: no event
// after an event the rep earns nothing until the arm is back at rest; the next good rep counts
// bad form must not switch the check off: a bent elbow at 140 still raises the event
// 10 reps peaking at 125: 10 reps, 0 events
```
- [x] Extend `createRepCounter({ …, maxSafeAngle = Infinity })` and `updateRepCounter(state, value, { formOk = true } = {})`, which also returns `overLimit` (true while over) and `overStarted`. Check the limit **before** form.
- [x] Write failing tests for `voiceCues.js` with a stand-in speech object: a `"safety"` cue plays 100 ms after another cue and interrupts any other cue, including "Step back"; the same cue still waits 5 s; ordinary cues keep the 2.5 s gap.
- [x] Add priority `safety: 3`. It skips the 2.5 s gap and interrupts lower priorities.
- [x] While over the limit: red panel over the camera with the over-limit cue in large text, red skeleton, same text beside the 3D ring. Message order: over limit, form, done, normal.
- [x] Mock movement peaks halfway between target and limit, at most 8° over the target, so it never triggers the warning.
- [x] Commit `feat: warn when the arm passes the safe limit`.

### Task 3: Lean check (R-16)
**Modify** `poseMetrics.js`, `exerciseSession.js`.

**Produces:** `torsoTilt(frame, side): number | null`, the tilt of the hip-to-shoulder line in degrees, from the 2D picture.

- [x] Write failing tests: upright gives 0 ± 0.5; a 20° lean gives 20 ± 0.5 in a 1280×720 picture; a session leaning 20° during the raise earns no rep and says "Stand tall"; 8° still counts; a person who starts 10° tilted and stays there is not flagged.
- [x] Normal posture is the average tilt of the first 10 readings at rest, then stays fixed for the session. Leaning means more than 15° away from it. Smooth the tilt with `createOneEuro`.
- [x] If the elbow is bent too, show the elbow cue first.
- [x] Commit `feat: pause the rep when the patient leans`.

### Task 4: The therapist's plan (R-35, plus R-10 brought forward from Phase 4)
Bringing R-10 forward means the session format changes once, not twice.

**Modify** `server/models/Protocol.js`, `Session.js`, `server/routes/api.js`, `App.jsx`, `TherapistDash.jsx`, `SessionSummary.jsx`, `patient.js`.

| Data | New fields |
|---|---|
| Protocol | `side`, `maxSafeAngle` |
| Session (optional, so old ones load) | `side`, `targetAngle`, `targetReps`, `maxSafeAngle`, `overLimitCount`, `endedEarly` |

- [x] Write failing tests for `planErrors`: target 140 with limit 130 gives "The target can't be higher than the safe limit."; elbow target 160 is refused; unknown exercise and unknown side are refused; text instead of a number is refused; `{}` for a valid plan.
- [x] The server imports `planErrors`, `completePlan` and `EXERCISES` from `../../client/src/utils/exercises.js`, so both sides share one set of rules. It answers 400 with the same messages.
- [x] Add `GET /api/protocol/active?patientId=`: the patient's **most recently saved** plan, passed through `completePlan`. This replaces the `active` field in TRD.md: nothing extra to keep in step.
- [x] Validate every new session field for type and range.
- [x] Dashboard form: exercise, arm (Left, Right), target, safe limit, reps. Choosing an exercise loads its saved plan, or its defaults; **nothing reaches the patient until "Save plan"**. A slow reply for a previous choice must not overwrite the current one.
- [x] If the limit is less than 10° above the target, show: "Leave at least 10° to avoid false warnings." It informs, and doesn't block saving.
- [x] Chart, heading and history follow the chosen exercise. Without saved sessions, abduction and elbow show "No sessions yet. They appear here after the patient saves one." The sample chart stays for shoulder flexion and stays labelled.
- [x] Patient view: load the active plan; show name, arm, target and safe limit. Remove the "Which arm?" choice added in Phase 1.
- [x] The +5° suggestion never goes above the safe limit and loses its Apply button (B-012). It reads "Your therapist may raise the target to 125°." The therapist's button comes with R-49 in Phase 5.
- [x] Test the API on port 5055 with a separate database, `rehabxr_test`, and delete that database afterwards. Include an old plan without the new fields.
- [x] Commit `feat: set exercise, arm and safe limit in the plan`.

### Task 5: Sideways raise and elbow bend (R-17)
**Modify** `exercises.js`, `positionGuide.js`, `PoseTracker.jsx`, `DebugPanel.jsx`.

- [x] Write failing tests: the Task 1 simulation for both exercises (10 good give 10, 5 bad form give 0, 5 short give 0, 5 over the limit give 0 and 5 events). For elbow flexion, bad form is the upper arm 40° from the body, and a hidden wrist gives no reading.
- [x] `stabilizePosition(frame, side, now, tracker, stand)`, with `stand` `"side" | "front"`. New key `turn_front`, "Turn to face the camera.", when the shoulder ratio is 0.45 or less. `blockingKey` also stops measuring on it. Test: facing passes for abduction and is refused for the other two.
- [x] For elbow flexion, "Step back" also covers a hidden wrist.
- [x] Mock mode works for all three exercises, using each one's own rest and target.
- [x] Commit `feat: add sideways raise and elbow bend`.

### Task 6: Stop button (R-37)
- [x] Large "Stop" button (64px) over the camera while a session is running, in camera and mock mode.
- [x] It calls `finishExerciseSession(…, { early: true })` and opens the summary: "You completed 5 of 8 reps." No blame. "Save & finish" stores `endedEarly: true` and the finished reps.
- [x] Stopping before any rep shows "No reps completed." with "Start again" and no save button.
- [x] A rep half done when Stop is pressed doesn't count. Pressing twice opens one summary. Test both on the engine.
- [x] An early session under 90% of its reps doesn't count toward the +5° suggestion.
- [x] Commit `feat: stop a session early and keep the finished reps`.

### Task 7: Check, document, combined camera check
- [x] Browser run with the fake camera and fake pose model from Phase 1, for each exercise: 1 good rep, bad form, lean, over limit, Stop, save, chart. Use `rehabxr_test` for saves.
- [x] Update ARCHITECTURE, FLOW, TRD, PRD status, BUGS, DECISIONS, ROADMAP, HANDOVER, TEST-PLAN, DIFFS, MODELS. Commit.
- [ ] **Your combined camera check** (about 20 minutes, one sitting, helper needed for the angles). I'll give you a short numbered sheet:

| # | Do | Pass |
|---|---|---|
| 1 | 30 s of slow raises side-on, press "Copy row" | 25 or more poses per second |
| 2 | Phone slow-motion film of arm and screen | 150 ms or less |
| 3 | Hold 45°, 90°, 135° (elbow: 45°, 90°, 120°) with a protractor, per exercise | Within 10° |
| 4 | 10 good reps of each exercise | 10 each |
| 5 | 5 bad-form and 5 short reps of each | 0 each |
| 6 | Limit set 15° above target: 10 normal reps, then 2 past the limit | 0 false warnings, then 2 immediate ones |
| 7 | Lean on purpose; stop after 5 of 8 | "Stand tall"; saved as 5 of 8 |

Test only on a healthy person, with the limit well inside their comfortable range.

## Gate
All seven rows pass, plus tests, build and a mock session for each exercise. This closes **both** Phase 1 and Phase 2. If rows 1–3 fail, tracking is fixed before Phase 3.

## Review focus: likely to go wrong, and where it is checked
1. Bent elbow **and** over the limit: the safety warning must win (Task 2 test).
2. An old saved plan without a safe limit: it must still load and work (Task 4 API test).
3. The therapist changes the exercise dropdown but doesn't save: the patient's plan stays the same (Task 4 browser check).
4. Mock results leaking into a real session (Task 1 browser check).
5. Raising the arm past the limit while turned the wrong way: nothing can be measured, so there is no warning. A known limit, written in PRD.md section 8.

## Not in this phase
AR arc, pain check, alerts, demo patients, therapist's +5° button, redesign, hand grip.

## Working rhythm
Tasks run one after another; Tasks 1 to 6 need nothing from you. I stop only at the combined camera check.
