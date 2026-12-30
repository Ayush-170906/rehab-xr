# ROADMAP.md — phases to the final

**Plan basis:** one main builder, 3–5 hours a day, no headset, everything on one laptop.
**Dates:** Round 1 on 30 Dec 2026. Final on 17–18 Jan 2027 (24 hours, from the PDF). Confirm the Round 2 dates with the organisers.

**Rules**
1. One task per prompt and per commit. Finish it with [CHECKLIST.md](CHECKLIST.md).
2. A phase ends only when its **gate** passes. If a gate slips by more than a day, cut from the list at the bottom instead of rushing.
3. The demo must run at the end of every phase.

Status: `[ ]` todo, `[~]` partly done, `[x]` done. FR numbers refer to [PRD.md](PRD.md).

| Phase | Dates | Goal |
|---|---|---|
| 0 | 30 Dec | Submit Round 1 |
| 1 | 31 Dec – 2 Jan | Tracking is smooth and right |
| 2 | 3 – 4 Jan | Three exercises, safe limit |
| 3 | 5 – 7 Jan | AR arc over the camera |
| 4 | 8 – 9 Jan | Design system, demo patients |
| 5 | 10 – 11 Jan | Pain check, alerts, dashboard |
| 6 | 12 – 13 Jan | Report and 3D replay |
| 7 | 14 Jan | Hand grip or catch-up |
| 8 | 15 – 16 Jan | Offline build, testing, rehearsal |
| Final | 17 – 18 Jan | Fix and pitch only |

## Phase 0 — Submit Round 1 (30 Dec)
| | ID | Task | Done when |
|---|---|---|---|
| [ ] | R-25 | Merge `gaurav` into `main` | The public repo shows the working version |
| [ ] | R-26 | Run the Round 1 list in [DEMO.md](DEMO.md) and submit | Confirmation saved |

**Gate:** submitted.

## Phase 1 — Tracking (31 Dec – 2 Jan)
| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [~] | R-27 | Developer panel: poses per second, processing time, raw and smoothed angle, resolution | 01 | Starting numbers are in TEST-PLAN.md |
| [x] | R-28 | Move camera and model code to `hooks/usePoseTracking.js`, no behaviour change | 01 | Mock and camera modes behave as before |
| [x] | R-29 | Stop running the hand model outside hand grip | 01 | Before and after numbers recorded |
| [~] | R-30 | 640×480 at 30 fps; one pose per new camera frame | 01 | 25 or more poses per second |
| [~] | R-31 | Stop re-rendering the page on every pose; remove canvas glow | 01 | Processing time recorded |
| [~] | R-32 | One Euro filter replaces the current smoothing | 01 | Movement to screen 150 ms or less; steady when still |
| [~] | R-33 | Choose left or right arm | 03 | Moving the other arm changes nothing |
| [~] | R-19 | Compare 2D and 3D angles with a protractor; choose per exercise | 01 | Error table filled in; decision logged |

**Gate (open):** 25 poses per second, within ±10°, 10 real reps counted as 10 in camera mode. The code is built; the camera measurements are still needed.

## Phase 2 — Exercises and safety (3 – 4 Jan)
| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [x] | R-34 | `utils/exercises.js`; move shoulder flexion into it | 04 | Tests pass, behaviour unchanged |
| [~] | R-17 | Add shoulder abduction, then elbow flexion | 04 | 10 real reps each count correctly |
| [x] | R-35 | Exercise, arm and safe limit in the plan (API and form) | 21 | Target above the limit is rejected on both sides |
| [~] | R-36 | Over-limit warning; safety voice cues are never held back (B-013) | 10 | Fires at once, no false alarm in 10 reps |
| [~] | R-16 | Lean check | 06 | Leaning pauses the rep |
| [x] | R-37 | Stop button with partial save | 08 | "5 of 8" is saved correctly |

**Gate (open):** all three exercises done live with the safe limit working. Run the combined camera check in TEST-PLAN.md section 0.

## Phase 3 — AR arc (5 – 7 Jan)
| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [x] | R-38 | `videoToOverlay` mapping with tests for mirroring and cropping | 05 | A dot stays on the wrist at every window size |
| [~] | R-14 | Arc, target ring, safe-limit mark on the joint | 05 | Follows the patient; right side and angle |
| [~] | R-39 | Ghost arm | 05 | Shows the full movement, then fades |
| [~] | R-08 | Good, near and fix states with a mark on the joint | 06 | Matches the UIUX.md state table |
| [~] | R-40 | Position guide per exercise | 02 | Starts only when the needed joints are visible |
| [x] | R-41 | Rep marks and personal best | 12 | Visible without distracting |

**Gate (open):** someone who has never seen the app completes 3 reps without help. Built; needs the camera check (TEST-PLAN.md section 0).

## Phase 4 — Design and patients (8 – 9 Jan)
| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [x] | R-42 | Colour, type and spacing variables; IBM Plex Sans (approve the package first) | — | Old colours gone; no purple |
| [x] | R-43 | Full-screen exercise view and finish screen | 11 | Match UIUX.md 5.2 and 5.3 |
| [x] | R-44 | Patients collection, seed script, patient switcher | 20 | Three sample patients, marked as sample |
| [x] | R-10 | Copy target, reps, arm and limit into each session | 11 | Old sessions still load |
| [x] | R-45 | Patient "today" screen | 21 | Shows the active plan |

**Gate (open):** the whole journey looks like one product at 1366×768. Built and checked with a fake camera; the owner's three camera sessions are still to do.

## Phase 5 — Pain, alerts, dashboard (10 – 11 Jan)
| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [x] | R-46 | Pain score before and after | 09 | Both stored and shown |
| [x] | R-47 | `utils/redFlags.js` with tests | 24 | Each PRD rule has a passing and a failing test |
| [x] | R-48 | Patient list sorted by urgency | 24 | Meena appears first, with the reason |
| [x] | R-12 | Key numbers, history table, target and limit on the chart | 22, 23 | Text matches the data |
| [x] | R-49 | +5° suggestion moves to the therapist and respects the safe limit | 25 | The patient can't change the plan |
| [ ] | R-50 | Physiotherapist reviews thresholds and wording (optional) | — | Notes in DECISIONS.md |

**Gate:** the therapist screen answers "who needs me today?" in 5 seconds.

## Phase 6 — Report and replay (12 – 13 Jan)
| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [x] | R-51 | One-page report with print styles | 26 | Saves as a clean A4 PDF |
| [x] | R-52 | Record joint positions at 10 per second, with the checkbox | 27 | Nothing is stored when it is off |
| [x] | R-53 | Replay API and player | 27 | A saved session plays back |

**Gate:** both work from the patient's page (Play in the history table, "Open report" at the top). Passed with a fake camera; one real recording is still to do (TEST-PLAN row 14).

## Phase 7 — Hand grip or catch-up (14 Jan)
| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [ ] | R-54 | Hand grip (built; the 10 real grips are still to do) | 14 | 10 real grips count correctly |
| [x] | R-55 | Starting-range check | 13 | Best of 3 is shown |
| [-] | R-15 | WebXR view in an emulator (dropped by the owner: no headset) | 32 | Webcam mode unchanged |

**Gate:** none. If any earlier gate is open, spend this day there.

## Phase 8 — Harden and rehearse (15 – 16 Jan). No new features.
| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [ ] | R-20 | Serve tracking files and font locally (built; passes with outside addresses blocked) | 30 | Full session with Wi-Fi off |
| [ ] | R-56 | One start command; API on `127.0.0.1` only and closed to other websites (built; not yet tried after a restart) | 30 | Works after a restart |
| [ ] | R-57 | Run all of TEST-PLAN.md (pretend-camera rows done; TEST-PLAN 0b is the owner's) | — | Results filled in |
| [ ] | R-22 | Record the backup video | — | On the laptop and a USB stick |
| [ ] | R-23 | Slides; every figure has a checked source (slides made; rehearsals to do) | — | 5 timed rehearsals |

**Gate:** two full demos in a row without touching the code.

## Phase 9 — Demonstration and everyday use (added by the owner, 2026-12-30)
| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [x] | R-58 | Male and female demonstration beside the patient | 33 | All four exercises shown, mirrored, hidden on request |
| [x] | R-59 | Therapist notes | 34 | Saved, printed, still one page |
| [x] | R-60 | Add and remove practice patients | 35 | Nothing of theirs left after removing |
| [x] | R-61 | Progress on the Today screen | 36 | Right sentences, fits 1366×768 |

**Gate (open):** a person copies the figure without help, with a real camera.

## Phase 10 — Dashboards and programme (added by the owner, 2026-12-30)
Branch `dashboards`. Feature stop 12 Jan; unfinished steps are dropped so Phase 8 keeps its days.

| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [x] | R-62 | Several exercises, exercise days, pause; therapist tabs | 37 | Therapist sets it, patient follows it |
| [x] | R-63 | Today's list, next exercise, pain carried over | 37, 38 | Two exercises in one go |
| [x] | R-64 | Reviewed alerts, change history, today's state in the list | 39, 40 | Alert clears and comes back with a new session |
| [x] | R-65 | Message, comment, My progress | 41 to 43 | Both directions shown |
| [x] | R-66 | Phone-size screens | 44 | Checked at 360, 375, 768 and 1366 px |
| [x] | R-67 | Real camera: two exercises in a row (TEST-PLAN rows 25 and 26) | 37 | Owner's check, before merging |

**Gate:** passed. Owner's camera check, then merged into `gaurav`.

| | ID | Task | FR | Done when |
|---|---|---|---|---|
| [x] | R-68 | Arm backwards | 45 | TEST-PLAN row 27 passes with a real camera |
| [x] | R-69 | Thumb to fingertips | 46 | TEST-PLAN rows 28 and 29 pass with a real hand |
| [x] | R-70 | Hand to mouth | 47 | TEST-PLAN rows 30 and 31 pass with a real camera |
| [x] | R-71 | Shoulder shrug | 48 | TEST-PLAN rows 32 and 33 pass with a real camera |
| [x] | R-72 | Hold at the top | 49 | TEST-PLAN rows 34 and 35 pass with a real camera |
| [x] | R-73 | Body outline | 50 | TEST-PLAN rows 36 and 37 pass with a real camera |
| [x] | R-74 | Before-and-after replay | 51 | Two sample sessions play side by side |

## Final (17 – 18 Jan)
Tag the rehearsed version first (`git tag final-ready`). Then fix only what breaks the demo, and rehearse.

## Cut order (cut from the top)
1. WebXR (R-15)
2. Starting-range check (R-55)
3. Hand grip (R-54)
4. Personal-best marks (R-41)
5. 3D replay (R-52, R-53)
6. Report (R-51)

Never cut: tracking, arm choice, safe limit, stop button, AR arc, pain check, offline.

## Finished before this plan
R-01 to R-07, R-09, R-11 and R-13, on `gaurav`. They were tested in mock mode; Phase 1 checks R-01, R-06 and R-07 with a real camera.

## Dropped
| ID | Task | Why |
|---|---|---|
| R-18, R-21 | Hosting | Laptop only, by choice |
| R-24 | Hindi and Marathi | English only, by choice |
