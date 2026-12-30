# Phase 9: 3D Demonstration and Everyday Improvements — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session, no sub-agents. Steps use `- [ ]` for tracking.

**Goal:** A 3D stick figure shows the exercise beside the patient's own picture. The therapist can save notes and add practice patients, and the patient sees their progress.

**Architecture:** The figure reuses the 3D bones of the replay, the pretend patient's movement (`mockFrame`, `mockHand`) and the ghost arm's timing. Notes and practice patients are small additions to the existing patient record and API.

**Tech stack:** React 18, Three.js with React Three Fiber, Express 4, Mongoose 9, `node:test`. No new packages, no model files.

## Context
A patient at home now sees where the arm should go, but not what the whole movement looks like. The report's notes box is empty paper, only three fixed patients exist, and the patient never sees their own progress.

### Your decisions
- Stick figure, on screen the whole time, with a button to hide it.
- No PIN and no login. Real patients stay off limits.
- You checked everything on camera **by eye**. Slides will say that; accuracy stays "not yet measured".
- You gave permission for the code changes. I still push only when you say so.

### What I found
| Finding | What the plan does |
|---|---|
| The camera picture is mirrored, the replay figure is not | The figure is drawn as a mirror image: the patient's right arm is on the right of the screen |
| Laptop screen, 1366×768: the camera picture is 874 pixels wide | It becomes about 766 (12% narrower). The figure sits above the angle and rep count, on the left |
| The figure needs a second 3D picture while the camera model runs, and lag was your first complaint | At most 30 pictures a second, low resolution, nothing drawn when hidden or in a hidden tab |
| The ghost arm and the figure would move out of step | Both follow one clock |
| A range check asks for "as far as is comfortable". A figure reaching the target would set a goal | The figure is hidden during the range check |
| "Sample patients only" is a project rule, and a form for new patients invites real names | They are practice patients: labelled as samples everywhere, with a clear warning, and removable |

## Global constraints
- "Sample patients only." No real patient data, no medical claims, no "corrects your form": the figure shows the movement, it doesn't watch the patient.
- "The patient screen must not change the plan." The figure never goes past the target.
- "Camera frames, images and audio are never stored, uploaded or logged."
- Colours only from the shared list; no purple, violet or indigo; nothing under 14px; everything usable by keyboard.
- One local commit per task on `gaurav`.

## The screens
```
EXERCISE                                                        TODAY
+----------------+-------------------------------+---------+    Good morning, Ramesh
| Demonstration  |                               | Back    |    Raise arm forward, right arm
|    O           |      patient's camera,        | Mute    |    8 reps to 120°. Don't pass 135°.
|    |\__        |      with the arc             | Mock    |    This week: 3 sessions, best 124°.
|    |           |                               | Hide    |    That is 17° more than the week before.
| Own pace.      |                               | demo    |
|  96°           |                               |         |    THERAPIST
|  3 of 8 reps   |                               | Stop    |    Notes  [ text ........ ] [Save notes]
+----------------+-------------------------------+---------+    [Add practice patient]
|            Raise your arm toward the target              |
+----------------------------------------------------------+
```

---

### Task 1: The figure
**Create** `client/src/components/Body3D.jsx` (the bones and joints now inside `ReplayView.jsx`), `client/src/components/Demonstration.jsx`, `client/src/utils/demoPose.js` with a test. **Modify** `ReplayView.jsx`, `sampleReplay.js` (export its `worldPoints`), `ghost.js`.

**Produces:**
- `demoPose(plan, value): { points, bones, active }`. For an arm: 8 joints, a head and a nose that shows which way the figure faces. For a hand: 21 points, with curled fingers coming toward the viewer.
- `<Demonstration plan />`: loops with `ghostAngle`, 3 seconds up and 3 down, from rest to the target.

- [ ] Save this plan as `docs/plans/phase-9-demonstration.md`.
- [ ] Failing tests, for all four exercises and both sides: the angle measured on the figure equals `value`; the right arm is on the right of the screen when facing; side-on, the figure faces the same way as the mirrored camera picture; the hand's opening equals `value`; the movement never passes the target.
- [ ] The replay looks and behaves as before (same tests, screenshot compared).
- [ ] Reduced motion: a still figure at the target.
- [ ] Commit `feat: add a 3D demonstration figure`.

### Task 2: Side by side
**Modify** `PoseTracker.jsx`, `ArcOverlay.jsx`, `styles.css`.

- [ ] Figure in the left column with "Demonstration" and "Go at your own pace." always readable. Angle and reps stay below it at their present size.
- [ ] "Hide demonstration" / "Show demonstration"; the choice is remembered in this browser. Hidden, the camera picture gets its old size back.
- [ ] Hidden during a range check. The ghost arm uses the same clock.
- [ ] At 768 px wide the figure goes below the camera picture.
- [ ] Check processing time per camera frame with the figure shown and hidden, on the real body model.
- [ ] Commit `feat: show the demonstration beside the patient`.

### Task 3: Therapist notes
**Modify** `server/models/Patient.js`, `server/routes/api.js`, `TherapistDash.jsx`, `Report.jsx`, `App.jsx`.

- [ ] `PUT /api/patients/:id/notes` with `{ notes }`: text up to 600 characters, empty clears it; 400 for anything else, 404 for an unknown patient. The date is stored too.
- [ ] A notes box on the patient's page with "Save notes" and "Saved 30 Dec". Unsaved text survives opening the report or a replay. A failed save keeps the text.
- [ ] The report prints the saved notes above the empty writing space. Still exactly one A4 page in the worst case with 600 characters.
- [ ] The patient's screens never show the notes. `npm run reset` clears them for the three samples.
- [ ] Commit `feat: save the therapist's notes`.

### Task 4: Practice patients
**Create** `client/src/components/AddPatient.jsx`. **Modify** `api.js` (server), `PatientList.jsx`, `TherapistDash.jsx`, `App.jsx`, `patientRows.js`.

- [ ] `POST /api/patients` with name (1–40 characters), age (18–100) and one of the three conditions. The server makes the id (`practice-…`) and sets `sample: true`. At most 20 practice patients.
- [ ] `DELETE /api/patients/:id` for practice patients only, with their plans, sessions and replays. The three samples and older records can't be removed.
- [ ] The form says: "Practice people only. Don't enter a real patient's name or details."
- [ ] "Remove patient" asks once more and names who will be removed, and that it can't be undone.
- [ ] A new patient appears at once in the list ("No sessions yet", no alert) and in the patient picker, with the default plan.
- [ ] Commit `feat: add and remove practice patients`.

### Task 5: Progress for the patient
**Create** `client/src/utils/patientProgress.js` with a test. **Modify** `App.jsx`, `TodayScreen.jsx`.

**Produces:** `patientProgress(sessions, plan, now): string[]`, at most two short sentences.

- [ ] Failing tests: "This week: 3 sessions, best 124°."; the gain only when it is 5 or more against the week before; a lower reach is **not** pointed out; 3 days or more without a session gives "Welcome back. Your last session was 4 days ago."; first time gives "This is your first session."; skipped days, the other arm, and sessions past the safe limit don't count as a best.
- [ ] Shown on Today under the plan; the screen still fits 1366×768 without scrolling.
- [ ] Commit `feat: show patients their progress`.

### Task 6: Check, slides and documents
- [ ] In Chrome on `rehabxr_test`: all four exercises with the figure, both sides; notes saved, printed and cleared by a reset; a practice patient added, exercised, reported on and removed, with nothing left in the database and the three samples untouched.
- [ ] The demo story twice, outside addresses blocked; API stopped; 1366×768, 1920×1080, 768 wide; keyboard only; no console errors. Look at every new screen.
- [ ] Drop `rehabxr_test`. Your real database is only read; it needs no reset.
- [ ] Slides: a picture of the side-by-side screen in "How it works". Slide 9: "One person tried all four exercises and the finger ticks with a real camera, checked by eye". Accuracy stays "not yet measured". Send you the file.
- [ ] Update PRD, TRD, UIUX, ARCHITECTURE, ROADMAP, CONSTRAINTS (practice patients), DECISIONS, DIFFS, TEST-PLAN (your check, dated, "by eye"), DEMO, HANDOVER.
- [ ] `npm test`, build, commit `docs: record phase 9`.

## For you afterwards: 5 minutes with the camera
1. Do one arm exercise with the figure shown, then hidden. If it feels slower when shown, tell me.
2. Copy the figure's movement: is it clear which arm to use and which way to stand?
3. The same with the hand.

## Gate
Somebody who has never seen the app can copy the figure without an explanation, and the camera feels as quick as before.

## Review focus: likely to go wrong, and where it is checked
1. The figure showing the wrong arm or facing the wrong way (Task 1 tests, your step 2).
2. The second 3D picture slowing the camera (Task 2 check, your step 1).
3. Removing a patient deleting someone else's records (Task 4, Task 6).
4. Long notes pushing the report onto a second page (Task 3).
5. A discouraging or wrong progress message (Task 5 tests).

## Not in this phase
A realistic human model, the figure on the Today screen, a PIN or login, reminders outside the app, a stricter palm check, setting the finger scale from your own hand (it needs your numbers).

## Working rhythm
Tasks run one after another and need nothing from you until the camera check.

## Changed during the work (2026-12-30)
The owner asked for realistic male and female people instead of a stick figure. Models: Microsoft Rocketbox `Male_Adult_01` and `Female_Adult_01` (MIT), textures shrunk, in `client/public/avatars/`. The body is chosen with a Female / Male switch, never guessed from a name. `Body3D.jsx` is not needed; `demoPose.js` and `humanRig.js` pose the models. The replay keeps its joint skeleton.
