# Phase 4: Design and Sample Patients — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session, no sub-agents. Steps use `- [ ]` for tracking.

**Goal:** The whole journey, from choosing a patient to seeing the result, looks like one calm, clinical product and fits a 1366×768 laptop.

**Architecture:** Colours, type and spacing become variables, checked by a test. The patient side becomes three screens: Today, Exercise (camera fills the window) and Finish. Three sample patients live in the database, loaded and reset by one command.

**Tech stack:** React 18, Express 4, Mongoose 9, `node:test`. **One new package, approved by you:** `@fontsource/ibm-plex-sans` 6.0.1 (OFL-1.1).

**Spec:** `UIUX.md` sections 1–6 and 9, `PRD.md` FR-11, 20, 21, `TRD.md` section 5, `ROADMAP.md` Phase 4 (R-42, R-43, R-44, R-45; R-10 is done).

## Context
Everything works, but it still looks like a prototype: 83 different colours, 23 text styles at 12px or smaller, small capitals above every heading, a made-up patient ("Alex Morgan"), and a camera that switches on as soon as the page opens.

### What your camera test showed
Three real sessions are in the database, including **two forward raises**. I had told you that exercise was untested; that was wrong.

| Session | Reps | Best | Form accuracy | Form errors | Over limit |
|---|---|---|---|---|---|
| Raise arm forward | 8/8 | 132° | 94% | **19** | 0 |
| Raise arm forward | 8/8 | 134° | 97% | **7** | 0 |
| Bend elbow | 8/8 | 144° | 100% | 0 | **7** |

- **Form errors:** many errors with high accuracy means each one was very short, roughly a fifth of a second. That is most likely flicker in the elbow reading, not a bent elbow.
- **Over limit:** a natural full elbow bend reaches about 145°, but the default limit is 135°, so it warned almost every other bend.
- Sideways raise has no saved session.

### Your decisions
Font package: yes. Your old test sessions: kept in the database, no longer shown. Reset between judges: by command only.

## Global constraints
- **No purple, violet or indigo**: no hue from 240° to 330°. Text contrast at least 4.5, shapes at least 3.
- IBM Plex Sans only. Sentence case. Nothing under 14px; nothing under 20px on the exercise screen. Buttons at least 48px high, 64px while exercising.
- No small capitals above headings, no decorative shadows or gradients, no text joined with middle dots.
- Sample patients and sample sessions are always marked as sample. The API can't create sample records.
- The exercise rules, safe-limit warning and voice keep working exactly as now, except for Task 1.
- One local commit per task on `gaurav`. Push when you say so.

## The screens
```
TODAY                                         EXERCISE (camera fills the window)
RehabXR   [Patient | Therapist]   Ramesh v    +--------+----------------------+--------+
------------------------------------------    |  98°   |                      | [Mute] |
Good morning, Ramesh                          |        |    live camera       |        |
                                              | 4 of 8 |    with the arc      |        |
Raise arm forward, right arm    [figure with  | ■■■■□□ |                      | [Stop] |
8 reps to 120°. Don't pass 135°  the arc at   +--------+----------------------+--------+
Stand side-on, about 2 m away    the target]  |        Raise your arm toward the ring  |
[ Start exercise ]  Use mock mode             +----------------------------------------+

FINISH
You completed 8 of 8 reps and reached 124°.   [figure with the arc at 124°]
Form accuracy 95%    Time 58 s
Smooth and steady. Keep going like this.
[ Save session ]   Don't save
```
- **Numbers move into the empty side bands** beside the 4:3 picture, so nothing covers the arm. On narrow windows they sit below it.
- At 1366×768 the picture grows from 553 to about 670 pixels high.
- **One drawing used twice:** the figure with the arc shows the target before the exercise and the result after it.

---

### Task 1: Two fixes from your camera test
**Modify** `exerciseSession.js`, `exercises.js`, `BUGS.md`, `HANDOVER.md`, `TEST-PLAN.md`.

- [ ] Save this plan as `docs/plans/phase-4-design.md`. Correct my notes in HANDOVER.md and TEST-PLAN.md with the table above.
- [ ] Failing tests on the engine:
```js
// elbow reads 150° for 200 ms in the middle of a raise: no message, no form error, the rep counts
// elbow reads 130° for the whole raise: flagged within 300 ms, the rep doesn't count
// a lean follows the same rule
// passing the safe limit is NOT delayed: still 3 readings
```
- [ ] Bad form must last **300 ms** before it is shown, spoken, counted as an error or stops a rep. Log as B-016.
- [ ] Failing test: an elbow plan without a limit gets 150°; the shoulder exercises keep target + 15°. Add `safeMargin` to the exercise table (elbow 30, shoulder 15). Log as B-017. It stays a starting value; the therapist sets the real one.
- [ ] Commit `fix: ignore brief form flicker and widen the default elbow limit`.

### Task 2: Colour, type and spacing (R-42)
**Create** `client/src/utils/colours.js`, `client/src/styles.test.js`. **Rewrite** `client/src/styles.css`. **Modify** `main.jsx`, `ArcOverlay.jsx`, `PoseTracker.jsx`, `TherapistDash.jsx`.

- [ ] `npm install @fontsource/ibm-plex-sans@6.0.1` in `client`; import Latin weights 400, 500 and 600 only. Update DEPENDENCIES.md. Confirm the exact file names after installing.
- [ ] Failing test `styles.test.js`:
```js
// colour codes appear only in the :root block of styles.css and in colours.js; the two lists match
// no colour has a hue from 240° to 330°
// ink, muted, brand and the three status text colours reach 4.5 on white and on the page colour
// no font-size under 14px
```
- [ ] Variables from UIUX.md: `--ink --muted --line --page --surface --brand`, the good/near/fix pairs (one for camera, one for text), spacing 4 to 48, radius 6 and 12. `colours.js` holds the same values for the canvas, the 3D layer and the chart.
- [ ] `styles.css` is rewritten as a whole, because nearly every line has fixed colours and sizes. This is an exception to the "no whole-file rewrite" rule; log it.
- [ ] Remove the small capitals, badges ("LIVE", "Session ready"), shadows, gradients and unused classes. Numbers use `tabular-nums`.
- [ ] Commit `style: add design variables and IBM Plex Sans`.

### Task 3: Sample patients (R-44)
**Create** `client/src/utils/sampleData.js` with a test, `client/src/utils/api.js`, `server/models/Patient.js`, `server/seed.js`. **Modify** `Session.js`, `api.js` (routes), `server/package.json`, `App.jsx`, `Navbar.jsx`, `TherapistDash.jsx`, `personalBest.js` callers.

| Patient | Condition | Plan | Story in the samples |
|---|---|---|---|
| Ramesh, 52 | Frozen shoulder | Raise arm forward, right, 120°, limit 135°, 8 reps | 78° to 118° over 3 weeks |
| Meena, 61 | Stroke recovery | Bend elbow, left, 90°, limit 110°, 6 reps | Slow gain, then a small drop |
| Arjun, 34 | After surgery | Raise arm sideways, right, 80°, limit 90°, 8 reps | Steady, always under the limit |

**Produces:** `sampleData(today): { patients, protocols, sessions }`, 8 sessions each, dated backwards from today; `GET /api/patients: { patients }`; `getJson(path)`, `postJson(path, body)`.

- [ ] Failing tests: every sample plan passes `planErrors`; every session is within its limit, dated in the past, at most 3 weeks old, and marked `sample: true`.
- [ ] `npm run seed` in `server` clears **all** sessions and plans of these three sample patients, then loads the samples. It never touches any other patient, and refuses to run on a database that isn't on this computer.
- [ ] `POST /api/sessions` ignores a `sample` value sent by a client.
- [ ] Patient picker in the header, remembered after a reload. Every request uses the chosen patient; a late reply for the previous one is ignored. "Alex Morgan" is gone.
- [ ] Chart: real dates, hollow dots for sample sessions, solid for recorded ones, with a key. The old fixed sample chart is removed; without the API, the app shows the same three patients from `sampleData.js`, labelled "Sample data, not connected".
- [ ] Test the seed and API on `rehabxr_test`: running it twice gives the same result; a different patient's data survives. Delete that database afterwards.
- [ ] Commit `feat: add three sample patients and a demo reset command`.

### Task 4: Today screen (R-45)
**Create** `TodayScreen.jsx`, `MoveFigure.jsx`. **Modify** `App.jsx`, `exercises.js`.

**Produces:** `<MoveFigure plan value best />`, an SVG figure with its arc, built from `mockFrame`, `armArc` and `pointOnArc`, mirrored like the camera; `App` state `screen: "today" | "exercise" | "finish"`.

- [ ] Greeting by time of day, the plan in one sentence, where to stand (from a new `standText` in the exercise table), and the figure at the target.
- [ ] "Start exercise" opens the exercise screen. **The camera starts only now**, not when the page opens. The click also lets the browser play the voice from the first instruction.
- [ ] "Use mock mode" is a quiet second choice.
- [ ] Pain score (Phase 5) and starting-range check (Phase 7) are left out, not shown as disabled.
- [ ] Commit `feat: add the patient's today screen`.

### Task 5: Full-window exercise screen (R-43, first half)
**Modify** `PoseTracker.jsx`, `ArcOverlay.jsx`, `voiceCues.js`, `App.jsx`, `styles.css`.

- [ ] Fixed over the whole window; header hidden. Grid: side band, camera, side band, with the instruction below. When the window is narrower than 3:2, the numbers move under the picture.
- [ ] Left band: angle at 72px, reps, rep marks. Right band: Mute, camera status, Stop (64px).
- [ ] Mute: a test shows nothing is spoken while muted and that muting stops the current cue. The text on screen is unaffected.
- [ ] Camera problems show the reason, how to fix it, "Try again", "Use mock mode" and "Back", with the texts from UIUX.md section 6 for blocked and busy cameras.
- [ ] Leaving by any route switches the camera off.
- [ ] The developer panel still works with `?debug=1`.
- [ ] Commit `feat: let the camera fill the exercise screen`.

### Task 6: Finish screen (R-43, second half)
**Create** `FinishScreen.jsx`, `client/src/utils/advice.js` with a test. **Delete** `SessionSummary.jsx`.

- [ ] Failing tests for `advice(summary)`, one sentence, in this order of importance: passed the safe limit ("Stay below 135°. You passed it 2 times."), many form pauses (one or more per two reps, with that exercise's cue), stopped early ("Rest, then carry on when you feel ready."), otherwise "Smooth and steady. Keep going like this."
- [ ] Result in one sentence, the figure at the reached angle, accuracy, time, advice. "Save session" then "Session saved" and "Done", which returns to Today. "Don't save" returns without saving.
- [ ] No blame for stopping early. No reps: "No reps completed." and "Start again". Mock: "Mock session. Results are not saved."
- [ ] Failed save: "Session not saved. Your results are still here." with "Try again".
- [ ] The heading gets keyboard focus when a screen opens.
- [ ] Commit `feat: show the result on a finish screen`.

### Task 7: Check and document
- [ ] Screenshots of every screen at 1366×768, 1920×1080 and 768px wide, for all three patients, with a fake camera. Compare each with UIUX.md. No page scrolling on Today, Exercise or Finish at 1366×768.
- [ ] One full story in the browser on `rehabxr_test`: therapist changes Ramesh's target, he does the exercise, saves, and the chart gains a solid dot. Then run the seed and confirm it is back to the start.
- [ ] Keyboard only: choose a patient, start, stop, save. Visible focus everywhere.
- [ ] Update the documents, the camera check (three patients, new screens) and the demo script in DEMO.md with the reset command. Commit.
- [ ] **For you (5 minutes):** one real session as each patient. Look for fewer false form warnings than 19 and 7, and no warning on a normal elbow bend for a plan with a 150° limit.

## Gate
The whole journey looks like one product at 1366×768, tests and build pass, and your three sessions save without trouble.

## Review focus: likely to go wrong, and where it is checked
1. The seed deleting something real: it only matches the three sample ids and only runs on this computer (Task 3 test).
2. Switching patient while an answer is loading: one patient's plan shown for another (Task 3 browser check).
3. The 300 ms rule hiding a truly bent elbow (Task 1 test).
4. The camera staying on after leaving the exercise screen (Task 5 check).
5. The arc shifting from the arm when the window is resized during an exercise (Task 7 check).

## Not in this phase
Pain score, alerts, patient list by urgency, dashboard key numbers and history table (Phase 5), report and replay (Phase 6), offline tracking files (Phase 8).

## Working rhythm
Tasks run one after another and need nothing from you until the last step.
