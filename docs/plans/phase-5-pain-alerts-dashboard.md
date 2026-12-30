# Phase 5: Pain, Alerts and Dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session, no sub-agents. Steps use `- [ ]` for tracking.

**Goal:** The therapist screen answers "who needs me today?" within 5 seconds, using pain, reach and missed days.

**Architecture:** Pain is asked before and after each exercise and saved with the session. One pure file, `redFlags.js`, turns saved sessions into alerts; the patient list, the patient page and the +5° suggestion all use it. The therapist side becomes two screens: a list sorted by urgency, and one patient.

**Tech stack:** React 18, Recharts 2, Express 4, Mongoose 9, `node:test`. No new packages.

**Spec:** `PRD.md` section 8 and FR-09, 22, 23, 24, 25; `UIUX.md` 5.1, 5.3, 5.4, 5.5; `ROADMAP.md` Phase 5 (R-46, R-47, R-48, R-12, R-49, R-50).

## Context
The app measures movement well, but a therapist must open each patient and read a chart to notice trouble, and pain is never asked.

### Your decisions
- "Not today" because of high pain **is saved** and shown to the therapist.
- Passing the safe limit **even once** puts the patient under "Needs attention".

### What I found in the current code
| Finding | What the plan does |
|---|---|
| Meena's sample drop is only 7°, so the 10° rule would **not** flag her | New sample numbers: 11° drop, pain 3 to 7 (Task 2) |
| The +5° rule would suggest **raising** Meena's target on the day she got worse | No suggestion while a red flag is open (Task 2) |
| The +5° rule counts sessions done at an older, easier target | Only sessions at the current target, exercise and arm count (Task 2) |
| Someone who stops with 0 reps can't save. A bad day would leave **no trace** | 0-rep sessions can be saved, with pain (Task 3) |
| Samples show full reps to 120° with a reach of 78°, which is impossible | Each sample session gets the target of its time (Task 2) |
| If loading fails, a real patient would look like "no sessions", so "On track" | The list says "Couldn't load sessions" instead (Task 4) |

No new camera sessions have been saved since Phase 4, so the flicker fix is still unconfirmed with a real camera.

## Global constraints
- Thresholds are "starting values proposed by the team, not clinical guidance". The prototype notice stays visible.
- "Never accept or suggest a target above the maximum safe angle. The patient screen must not change the plan."
- "Don't describe the safe limit as protection from injury." No diagnosis or medical claims.
- Every alert shows the numbers behind it. Never colour alone.
- Colours only from the existing variables; no purple, violet or indigo; nothing under 14px; buttons at least 48px high.
- Sample patients stay marked as sample.
- One local commit per task on `gaurav`. Push when you say so.

## The screens
```
TODAY                                         PATIENTS (therapist)
Good morning, Ramesh                          Patients
Raise arm forward, right arm    [figure]      Needs attention
8 reps to 120°. Don't pass 135°.                Meena, 61   Stroke recovery
How much pain do you feel right now?              Pain rose from 3 to 7, yesterday
[0][1][2][3][4][5][6][7][8][9][10]                Best reach 74°, 11° below her   [Open]
No pain              Worst pain                   last 3 sessions
[ Start exercise ]  Use mock mode             On track
Choose a pain score to start.                   Ramesh, 52  Frozen shoulder
                                                  Reached 124°, 11° more than     [Open]
7 or more:                                        a week earlier
Your pain is high today. Consider resting       Arjun, 34   After surgery
and contacting your physiotherapist.              Reached 82°, under the 90° limit [Open]
[ Not today ]  Continue anyway                Sample patients for demonstration

ONE PATIENT
< Patients    Ramesh, 52. Frozen shoulder
Current reach 124°    Average form 90%    Sessions in the last 7 days 3
[chart: reach, dashed target, thick safe limit]   Exercise plan
                                                  Suggestion: 125°. [Use 125°]  [Save plan]
Date | Exercise | Reach | Reps | Form | Pain
```
The sketch says "her"; the app will say "the last 3 sessions".

---

### Task 1: Store pain and skipped days (R-46, server)
**Modify** `server/models/Session.js`, `server/routes/api.js`, `client/src/utils/api.js`, `personalBest.js` and its test, `ARCHITECTURE.md`, `TRD.md`.

**Produces:** session fields `painBefore`, `painAfter` (whole number 0–10, optional) and `skipped` (true only for "Not today"). `loadSessions(patientId, exercise?)`: without `exercise`, all exercises, newest first.

- [ ] Save this plan as `docs/plans/phase-5-pain-alerts-dashboard.md`.
- [ ] Failing test: `personalBest` ignores a skipped record.
- [ ] A skipped record needs only `patientId`, `exercise` and `painBefore`. The server drops any movement numbers sent with it, and the model requires those numbers only when `skipped` is not set.
- [ ] Check on `rehabxr_test`: pain 0 and 10 accepted; -1, 11, 2.5 and "3" refused with 400; a skip without pain refused; an old-style session without pain still accepted.
- [ ] Commit `feat: store pain scores and skipped days`.

### Task 2: Alert rules, sample story and suggestion (R-47, half of R-49)
**Create** `client/src/utils/redFlags.js` with a test. **Modify** `suggestion.js`, `sampleData.js` and their tests.

**Produces:**
- `HIGH_PAIN = 7`; `painWorse(before, after): boolean`
- `redFlags(sessions, now): [{ level: "red" | "reminder", rule, text }]`, sessions newest first, all exercises
- `suggestedTarget(sessions, plan, now)`: same meaning as before, stricter

| Rule | Flagged | Not flagged |
|---|---|---|
| Pain rose | 3 to 6 | 3 to 5 |
| High pain after | 6 to 7 | 5 to 6 |
| Passed the limit | 1 time | 0 times |
| Range dropped | exactly 10° below the average of the previous 3 | 9° below; fewer than 3 earlier sessions; other arm or exercise |
| Skipped with pain | latest day has a skip | an older skip, then a normal day |
| Missed (reminder) | newest session 3 calendar days ago | 2 days ago; no sessions ever |

- [ ] Write one failing test per cell above, then the rules.
- [ ] Alerts look at **every record of the latest day**, not only the last one, so a second, easier exercise can't hide a bad first one. Test it. Missing pain never raises a flag.
- [ ] Suggestion tests: older target, other arm, other exercise, skipped record or an open red flag give no suggestion; two good sessions at the current target still give +5°, never above the limit.
- [ ] Samples: dates end 1 day ago (`[19, 16, 13, 11, 8, 6, 3, 1]`); each session has its own target, accuracy and pain, and reach is at least the target whenever reps were completed.
  - Ramesh reaches 82, 88, 94, 101, 107, 113, 121, 124: improving, last two at 90% or better, suggestion 125°.
  - Meena reaches 62, 68, 72, 77, 81, 85, 89, 74: last session 0 of 6 reps, stopped early, pain 3 to 7.
  - Arjun reaches 68, 72, 74, 76, 79, 81, 82, 82: steady, form 86–89%, so no suggestion.
- [ ] Failing test on the samples themselves: Meena has pain and drop flags, Ramesh and Arjun none, on the day of the reset.
- [ ] Commit `feat: add alert rules and matching sample patients`.

### Task 3: Ask for pain (R-46, screens)
**Create** `PainScale.jsx`. **Modify** `TodayScreen.jsx`, `FinishScreen.jsx`, `App.jsx`, `advice.js` and its test, `styles.css`.

**Produces:** `<PainScale legend value onChange />`, a labelled group of 11 radio buttons, usable with arrow keys; `onStart(mock, painBefore)`.

- [ ] Today: "Start exercise" is off until a score is chosen, with "Choose a pain score to start." Mock mode needs no score.
- [ ] 7 or more: the message above, "Not today" as the main button, then "Continue anyway".
- [ ] "Not today" saves the skip, then shows "Saved. Your therapist can see this. Rest today." If saving fails: "Not saved. Please contact your physiotherapist yourself." with "Try again". No double saves.
- [ ] Finish: the pain question comes first; "Save session" is off until it is answered. Not asked after a mock session.
- [ ] With 0 reps, "Save session" is offered as well as "Start again".
- [ ] Failing test for `advice`: worse pain comes before every other advice: "Your pain went up. Rest, and contact your physiotherapist before the next session."
- [ ] "Start again" keeps the first score; returning to Today asks again. Changing patient clears it.
- [ ] Commit `feat: ask for pain before and after the exercise`.

### Task 4: Patient list by urgency (R-48)
**Create** `PatientList.jsx`, `client/src/utils/patientRows.js` with a test. **Modify** `App.jsx`, `Navbar.jsx`, `api.js`, `styles.css`.

**Produces:** `patientRows(patients, sessionsById, now): [{ patient, flags, reason, needsAttention }]`, sorted; `loadAllSessions(people)`: sessions per patient id, or `null` where loading failed.

- [ ] Failing tests: red flags first (more flags higher), then reminders, then on track; Meena is first in the samples; the "on track" reason is the gain over a week, or "Reached X°, under the Y° limit"; "No sessions yet" for a new patient; failed loading gives "Couldn't load sessions", never "On track".
- [ ] Two headings, "Needs attention" and "On track", each row with name, age, condition, every reason in words, and "Open". A list, not cards.
- [ ] "Therapist" opens the list, fresh each time. "Open" shows the patient, "Patients" goes back. The patient picker in the header stays on the patient side only.
- [ ] Commit `feat: list patients by who needs attention`.

### Task 5: One patient (R-12, rest of R-49)
**Modify** `TherapistDash.jsx`, `styles.css`. **Create** `client/src/utils/progress.js` with a test. Use the `dataviz` skill before changing the chart.

**Produces:** `progress(sessions, plan, now): { current, averageForm, thisWeek }`.

- [ ] Failing tests: skipped records never count; current reach and average form (latest 12) use the chosen exercise and arm; the 7-day count covers all exercises; no sessions gives "–", not 0.
- [ ] Alerts with their numbers at the top, above the three key numbers.
- [ ] Chart for the chosen exercise and arm: reach, dashed target, thick safe limit, each as it was on that day, with a key in words. Hollow and solid dots stay.
- [ ] History table for all exercises: Date, Exercise, Reach, Reps, Form, Pain ("3 to 7"). A skipped day shows "Skipped" and its pain; old records show "–". Over-limit sessions say "passed limit 2 times".
- [ ] "Suggestion: 125°. [Use 125°]" only fills the target field. "Save plan" still has to be pressed. After saving, the suggestion goes away.
- [ ] The patient's Finish screen only mentions the suggestion, using the same rule.
- [ ] Commit `feat: show key numbers, history and alerts for one patient`.

### Task 6: Check and document (and R-50)
- [ ] Full story in the browser on `rehabxr_test` with a fake camera: Meena is first; Ramesh scores 2, exercises, scores 6, saves, and moves to "Needs attention"; "Not today" with 8 appears in the list and history; "Use 125°" then "Save plan" reaches the patient. Reset, and the start state is back. Delete `rehabxr_test`.
- [ ] Stop the API: the list still shows the samples, labelled "Sample data, not connected".
- [ ] Every screen at 1366×768, 1920×1080 and 768 px wide. Today and Finish don't scroll at 1366×768. Keyboard-only run, including the pain scale.
- [ ] `docs/physio-review.md`: one page with every threshold and message, and space for answers, ready if you find a physiotherapist.
- [ ] Update PRD section 8 (your two decisions, latest-day rule), UIUX, ROADMAP, HANDOVER, DIFFS, DECISIONS, BUGS, TEST-PLAN and DEMO. DEMO says to **reset on the morning of the demo**: 2 days later all three samples would show "No session for 3 days".
- [ ] Run `npm run seed` on your real database, so the new sample story appears. It replaces only the three sample patients, **including any session you saved as them**; I check for those first and ask you if there are any.
- [ ] Full tests and build, then commit `docs: record phase 5`.
- [ ] **For you (5 minutes):** one real session as Ramesh with pain before and after, then open Therapist and time how long it takes to see who needs help.

## Gate
The therapist screen answers "who needs me today?" in 5 seconds, every rule has a passing and a failing test, and pain is stored and shown.

## Review focus: likely to go wrong, and where it is checked
1. A patient in trouble shown as "On track", through failed loading or a later easy exercise (Tasks 2 and 4 tests).
2. The app suggesting more on a bad day (Task 2 test).
3. Skipped days counting as 0° sessions in the chart, best mark or averages (Tasks 1 and 5 tests).
4. "3 days" wrong around midnight: calendar days, not hours (Task 2 test).
5. One patient's pain score saved for another after switching (Task 3 browser check).

## Not in this phase
Report and 3D replay (Phase 6), hand grip and starting range (Phase 7), offline tracking files (Phase 8). The report button and the Play column are left out, not shown as disabled.

## Working rhythm
Tasks run one after another and need nothing from you until the last step.
