# Phase 6: Report and Replay — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session, no sub-agents. Steps use `- [ ]` for tracking.

**Goal:** From one patient's page, the therapist can print a one-page report and watch how the patient moved.

**Architecture:** The report is a normal page with print styles; the browser makes the PDF. While exercising, joint positions are kept in memory only, 10 times a second. They are sent to a separate collection only if the patient ticks the box. One pure file, `replay.js`, records, samples and plays them.

**Tech stack:** React 18, Recharts 2, Three.js 0.172 with React Three Fiber 8, Express 4, Mongoose 9, `node:test`. No new packages.

**Spec:** `PRD.md` FR-26, FR-27 and section 9; `UIUX.md` 5.3, 5.5, 5.6, 5.7; `TRD.md` replay data, API table and section 8; `ROADMAP.md` Phase 6 (R-51, R-52, R-53).

## Context
The therapist can now see who needs attention, but can't take anything away on paper, and can't see *how* a movement was done, only its numbers. Both are in the demo script ("Dr. Priya sees it now, and can replay the movement").

### Your decisions
- Sample sessions **do** play, with a computer-made skeleton labelled "Sample movement, not a recording".
- The report is written for the **therapist**: compact numbers, alerts, space for notes.

### What I found
| Finding | What the plan does |
|---|---|
| The spec stores only joint positions, but the player must show the angle and form errors. An angle worked out again from 3D points would not match the saved reach, because the app measures in the flat picture | Each stored moment also carries the angle and form mark the app showed (Task 2) |
| The box is ticked **after** the exercise, so positions must be held until then | Memory only. Dropped on "Don't save", "Done", leaving, or an unticked box (Task 3) |
| `npm run seed` deletes sample sessions. Replays would stay behind, linked to nothing | The reset deletes their replays first (Task 2) |
| Requests over the size limit now answer "Internal server error" | They answer 413 with a clear message (Task 2) |
| The report could show plan values typed but not saved | It uses the saved plan only (Task 1) |
| B-010 (already logged): any website open in the browser can read the API | Matters more with movement data. Stays in Phase 8 (R-56); the BUGS entry gets this note |

No new camera sessions have been saved under the sample patients since Phase 5.

## Global constraints
- "Camera frames, images and audio are never stored, uploaded or logged." No face or hand landmarks.
- Movement is sent "only when the patient ticks 'Save movement replay'". The box is off by default, every time.
- Exact texts: "Save movement replay (joint positions, no video)"; "Joint positions only. No video was recorded."; "Prototype measurements from a webcam. Not a clinical assessment."
- Sample data is never shown as real. No medical claims.
- Colours only from the existing variables; no purple, violet or indigo; nothing under 14px; never colour alone; everything usable by keyboard.
- One local commit per task on `gaurav`. Push when you say so.

## The screens
```
REPORT (A4)                                     REPLAY
[Back]            [Print or save as PDF]        < Back   Ramesh, 30 Dec. Raise arm forward, right arm
------------------------------------------
Ramesh, 52. Frozen shoulder    Sample data            o-----o        (exercised arm thicker,
14 Dec to 29 Dec 2026, last 10 sessions               |     |\        brand colour)
Needs attention: (alerts, or "No alerts")             o-----o \o
Plan: Raise arm forward, right arm.                              \o
  Target 120°, safe limit 135°, 8 reps           96°   Form error
Reach 124°   Form 90%   Last 7 days 3            [angle line, target and limit, marks]
[chart: reach, target, limit]                    [====o---------------]  0:12 of 0:49
Date Exercise Reach Reps Form Pain  (10 rows)    [Pause]  Speed (0.5x)(1x)   Turn view [--o--]
Therapist's notes
______________________________________           Joint positions only. No video was recorded.
Prototype measurements from a webcam. ...

FINISH: pain question, result, then   [ ] Save movement replay (joint positions, no video)   [Save session]
```

---

### Task 1: One-page report (R-51)
**Create** `client/src/components/Report.jsx`, `ReachChart.jsx`, `client/src/utils/report.js` with a test. **Modify** `TherapistDash.jsx`, `HistoryTable.jsx`, `styles.css`.

**Produces:**
- `reportData(sessions, plan, now): { rows, from, to, flags, numbers, chart }`. `rows`: the newest 10 records, skipped days included. `from`/`to`: their dates, null when empty. `chart`: those rows for the plan's exercise and arm, oldest first, without skipped days. `flags` and `numbers` reuse `redFlags` and `progress` on **all** sessions, so they match the dashboard.
- `chartRows(sessions, { exercise, side })` and `<ReachChart data width? height? />`, moved out of `TherapistDash` and used by both.

- [ ] Save this plan as `docs/plans/phase-6-report-replay.md`.
- [ ] Failing tests: 12 sessions give 10 rows and the right two dates; a skipped day is a row but not a chart point; another arm is a row but not a chart point; no sessions gives empty rows, null dates and no crash; a drop is still flagged when the sessions it is compared with are older than the 10 rows.
- [ ] "Open report" at the top right of the patient page, off until sessions and plan have loaded. No saved plan for this exercise: the report says "No saved plan for this exercise".
- [ ] "Back" returns with unsaved plan edits intact and focus on "Open report".
- [ ] The chart has a fixed size in the report, because a chart that resizes itself is often cut off when printing. Key and dots print without background colours.
- [ ] Print styles: A4, 12 mm margins; header, buttons and page footer hidden; notes fill the space left. The PDF's suggested name is "RehabXR report Ramesh 2026-12-30"; the page title is restored afterwards.
- [ ] Check: make a real PDF with the installed Chrome (headless, script in the scratch folder, nothing installed). Exactly 1 page for Ramesh, Meena, Arjun, and a worst case with every alert and 10 rows that passed the limit. Look at each PDF.
- [ ] Commit `feat: add one-page patient report`.

### Task 2: Record, store and protect movement (R-52, and the API of R-53)
**Create** `client/src/utils/replay.js` with a test, `server/models/Replay.js`. **Modify** `server/server.js`, `server/routes/api.js`, `server/seed.js`.

**Produces:**
- `JOINTS = [11,12,13,14,15,16,23,24]`, `HZ = 10`, `MAX_FRAMES = 1800`
- One frame is 26 numbers: x, y, z of 8 joints in metres (3 decimals), the angle, and a mark (0 fine, 1 form error, 2 above the safe limit). `[]` means not tracked.
- `createRecorder()`, `record(recorder, world, step, now)`, `recorder.frames`
- `replayError(frames): string | null`, used by the server
- `POST /api/sessions/:id/replay` with `{ frames }` gives 201; `GET` gives `{ replay }` or 404; `GET /sessions` adds `hasReplay` to each session.

- [ ] Failing recorder tests: 30 readings a second give 10 frames a second; a gap up to 300 ms repeats the last frame, a longer one is `[]`, so playback time stays true; nothing is added after 1,800 frames; `world: null` adds nothing; only the 8 joints are kept, never the face.
- [ ] Failing `replayError` tests: accepts 26 numbers or `[]`; refuses no frames, only empty frames, 1,801 frames, 25 numbers, text, `NaN`, a position beyond ±3 m, an angle outside 0–180, a mark of 3.
- [ ] Body limit 1 MB on this route only, placed before the general 32 KB limit. Too large answers 413.
- [ ] The session must exist and not be a skipped day (404 / 400). Sending the same replay twice keeps the first and answers OK, so "Try again" is always safe.
- [ ] `seed.js` deletes the replays of sample sessions before the sessions themselves.
- [ ] Check on `rehabxr_test`: all of the above; a full 1,800-frame replay is accepted; a 40 KB plan is still refused; after a reset no replay is left for sample patients, and another patient's replay is untouched.
- [ ] Commit `feat: store movement replays on request`.

### Task 3: The checkbox (R-52, screens)
**Modify** `PoseTracker.jsx`, `App.jsx`, `FinishScreen.jsx`, `styles.css`.

**Consumes:** `createRecorder`, `record`. **Produces:** `summary.frames`; `onSave(painAfter, keepReplay)`; `saveState.replay: "saved" | "failed" | undefined`.

- [ ] Record in `measure()` with the frame's 3D points, after a valid step and before it is published, so the last moment is included. Never in mock mode. A new session, plan or mode starts an empty recording.
- [ ] Checkbox above "Save session", off by default, shown only when something was recorded.
- [ ] Save the session first, then the replay. If only the replay fails: "Session saved. The movement replay was not saved." with "Try again", which sends only the replay, so no session is doubled.
- [ ] "Don't save" is off while saving.
- [ ] Browser check with the fake camera, watching the network: box off sends **no** replay request; box on sends one; API stopped between the two gives the message above.
- [ ] The Finish screen still fits 1366×768 without scrolling.
- [ ] Commit `feat: let the patient save a movement replay`.

### Task 4: The player (R-53)
**Create** `client/src/components/ReplayView.jsx`, `client/src/utils/sampleReplay.js` with a test. **Modify** `replay.js` and its test, `HistoryTable.jsx`, `TherapistDash.jsx`, `api.js`, `styles.css`.

**Produces:** `poseAt(frames, seconds): { joints, angle, mark } | null`; `sampleReplay(session): frames`; `loadReplay(session): frames` (throws on failure); `<HistoryTable onPlay? />`: without it, no Replay column, as in the report.

- [ ] Failing `poseAt` tests: halfway between two frames is the middle; no blending into or out of `[]`; the last moment holds; before 0 is the first frame.
- [ ] Failing `sampleReplay` tests, for all 24 sample sessions: `replayError` is null, the highest angle equals the session's reach, the number of rises to the target equals its reps, form marks equal its form errors, the length equals its time. Built from `mockFrame`, so no new body maths.
- [ ] History column "Replay": "Play" for sample sessions and those with `hasReplay`, otherwise "–". Each button names its date and exercise for screen readers.
- [ ] Skeleton of 8 joints and the lines between them, drawn with the installed Three.js, seen from the camera (not mirrored); exercised arm thicker. Nothing is invented: no head, no hands. "Turn view" is a slider, so mouse and keyboard both work.
- [ ] Timeline: angle line, dashed target, thick limit; a triangle for form errors and a square for above the limit, with a key in words. Untracked time is a gap in the line, and the view says "Not tracked".
- [ ] Play/Pause, scrub, 0.5× and 1×. Starts by itself, except with reduced motion. Stops at the end; Play then starts again.
- [ ] Longer sessions say "First 3 minutes of the session". Failed loading says "Couldn't load the replay" with "Try again". Back returns focus to the button that was pressed.
- [ ] Commit `feat: replay a session as a moving skeleton`.

### Task 5: Check and document
- [ ] Full story in the browser on `rehabxr_test` with a fake camera that also gives 3D points: exercise, tick, save, open Therapist, play it, open the report. Then reset, and check the replay is gone. Delete `rehabxr_test`.
- [ ] API stopped: sample patients still have a report ("Sample data, not connected") and sample replays.
- [ ] Report and replay at 1366×768, 1920×1080 and 768 px wide; replay by keyboard only; no console errors; the camera is off on both screens.
- [ ] Update CONSTRAINTS (also the angle and form mark; held in memory until the choice), TRD (frame format, `hasReplay`), ARCHITECTURE, UIUX, PRD, ROADMAP, HANDOVER (Phase 5 is pushed), DIFFS, DECISIONS, BUGS (B-010 note), TEST-PLAN, DEMO.
- [ ] `npm test` and build, then commit `docs: record phase 6`. Your real database needs no change and no reset.
- [ ] **For you (5 minutes):** one real session with the box ticked, play it, and save the report as a PDF from Chrome.

## Gate
The report saves as one clean A4 page, a saved session plays back, and nothing is sent when the box is off. Report and replay both open from the patient's page.

## Review focus: likely to go wrong, and where it is checked
1. Movement sent or left in the database without a tick, or after a reset (Tasks 2 and 3).
2. A replay that runs too fast because lost tracking was skipped (Task 2 test).
3. A failed replay losing or doubling the session (Task 3).
4. The report spilling onto a second page on a bad day, when it matters most (Task 1 worst case).
5. A sample skeleton taken for a real recording (Task 4 label, shown the whole time).

## Not in this phase
Deleting a single replay, comparing two replays, emailing the report. Hand grip and starting range (Phase 7). Offline files and closing the API to other sites (Phase 8).

If time runs short, your cut order drops the replay before the report. That is why the report comes first.

## Working rhythm
Tasks run one after another and need nothing from you until the last step.
