# ROADMAP.md — one task per prompt

**Roles (from the PDF):** Dev A = XR and computer vision. Dev B = backend, dashboard, app shell.

**Dates:** Round 1 deadline **30 Dec 2026**. Final round 17–18 Jan 2027. The PDF doesn't say what Round 1 requires: check the organisers' page.

Status: `[ ]` todo, `[~]` in progress, `[x]` done (R-01 and R-06 still need a real-camera check).
R-07 also needs a camera check. R-10 left: `targetReps` on Session. R-12 left: KPI strip and history table.

## P0 — make the core loop true
| | ID | Owner | Task | Done when |
|---|---|---|---|---|
| [x] | R-01 | A | Compute angles from `worldLandmarks` (B-001) | Same pose reads the same on 4:3 and 16:9; spot check against a goniometer or protractor |
| [x] | R-02 | B | Patient view loads the protocol on start (B-003) | Saved goal appears after reload without opening the dashboard |
| [x] | R-03 | B | Validate the goal inputs before they reach the patient view (B-004) | Clearing a field never sends 0 |
| [x] | R-04 | A | End the session at `targetReps`; report duration and max angle | Counting stops; one "session finished" event |
| [x] | R-05 | B | Session summary modal that posts to `/api/sessions` | Finished session appears on the chart. Needs R-04 and the accuracy definition (DECISIONS D-101) |

## P1 — what the PDF promises
| | ID | Owner | Task | Done when |
|---|---|---|---|---|
| [x] | R-06 | A | Bent elbow over 20° blocks rep credit (B-005) | Bent-arm rep isn't counted |
| [x] | R-07 | A | Smooth the angle (EMA, α = 0.25) | Ring doesn't jitter at rest |
| [ ] | R-08 | A | Green / amber / red feedback, red offending joint | Amber within 15° of target |
| [x] | R-09 | B | Reset "Best reach" per session (B-006) | Shows nothing before movement |
| [~] | R-10 | A+B | Add `formErrors` and `targetReps` to Session | Contract, API, client and docs agree |
| [x] | R-11 | B | +5° suggestion after 2 sessions at 90% or more | Banner only; therapist or patient accepts |
| [~] | R-12 | B | Dashboard KPIs, history table, no hardcoded trend (B-007) | Text matches the data shown |
| [x] | R-13 | A | Pin the MediaPipe WASM version (B-008) | URL version equals the installed package |

## P2 — XR and polish
| | ID | Owner | Task | Done when |
|---|---|---|---|---|
| [ ] | R-14 | A | Target ring and ghost arm over the camera feed | Ring sits at the prescribed angle on the patient |
| [ ] | R-15 | A | WebXR headset view | Enters XR on a headset or emulator; webcam mode unchanged |
| [ ] | R-16 | A | Torso-lean check | Leaning is flagged |
| [ ] | R-17 | A+B | Shoulder abduction and elbow flexion | Selectable from the protocol |
| [ ] | R-18 | B | Deploy client and API over HTTPS | Camera works from a phone |

## P3 — win the pitch
| | ID | Owner | Task | Done when |
|---|---|---|---|---|
| [ ] | R-19 | A | Compare app angles with a goniometer or protractor | Table of errors at 45°, 90°, 135°; this backs or drops the ±5° claim |
| [ ] | R-20 | A | Serve MediaPipe WASM and models from the app itself | Camera mode works with venue Wi-Fi off |
| [ ] | R-21 | B | MongoDB Atlas + hosted HTTPS build | Demo works from a phone |
| [ ] | R-22 | A+B | 2-minute demo video | Shows therapist goal → patient session → chart |
| [ ] | R-23 | A+B | Pitch deck: problem, live demo, privacy, business model | Every statistic has a checked source |
| [ ] | R-24 | A | Hindi and Marathi voice cues | Language switch works |
