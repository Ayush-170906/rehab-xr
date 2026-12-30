# TRD.md — technical requirements (target design)

What we will build. What exists today is in [ARCHITECTURE.md](ARCHITECTURE.md); update that file as each part lands.

## 1. System
```mermaid
flowchart LR
  Cam[Webcam] --> Track[Pose tracking in browser]
  Track --> Engine[Exercise engine: angle, form, safety, reps]
  Engine --> Overlay[AR overlay on camera]
  Engine --> Voice[Voice cues]
  Engine --> Save[Session + optional replay]
  Save --> API[Express on the laptop]
  API --> DB[(Local MongoDB)]
  DB --> Dash[Dashboard, alerts, report, replay]
```
One laptop runs everything. For the final, Express also serves the built client, so there is one process and one address: `http://localhost:5000`. Browsers allow the camera on localhost without HTTPS.

## 2. Tracking (Phase 1, blocks everything else)
**Reported:** camera mode works but is laggy or wrong. It isn't recorded which version was tested, so measure first.

### Suspects found by reading the code (not yet measured)
| # | Suspect | Fix |
|---|---|---|
| 1 | The hand model runs up to 15 times a second in every session, though no exercise uses it | Load and run it only for hand grip |
| 2 | Camera opened with `video: true`, so the browser picks the resolution | Ask for 640×480 at 30 fps |
| 3 | The loop follows screen refresh, not new camera frames | Use `requestVideoFrameCallback`; process each frame once; never queue |
| 4 | Every pose updates React state in `App` and re-renders the page | Keep per-frame values in refs; update text about 10 times a second |
| 5 | Glow drawn with canvas `shadowBlur` on every line | Draw plain strokes |
| 6 | Smoothing (α 0.25 at about 46 ms) adds roughly 160 ms of delay | One Euro filter: smooth when still, quick when moving |
| 7 | The more raised arm is chosen on each frame, so readings can jump between arms | Measure only the chosen arm |
| 8 | Depth from one camera is an estimate, so 3D angles can be wrong for movement toward the camera | Position guide, plus the comparison below |

**Status 2026-12-30:** fixes 1 to 7 are in the code and unmeasured. For 8, the side-on guide is enforced and 2D is the default until the protractor comparison is done.

Change one at a time and record the before and after numbers in TEST-PLAN.md. Move tracking to a Web Worker only if 25 poses per second is still not reached.

### Angle method: decide by measurement
| Method | Good | Bad |
|---|---|---|
| **2D, aspect-corrected** (x × width, y × height) | Stable when the arm moves across the picture | Wrong when the arm points at the camera |
| **3D world landmarks** (current) | Doesn't depend on the viewing angle in theory | Uses estimated depth |

Hold 45°, 90° and 135° against a protractor for each exercise, compare both, and keep the better method **per exercise**. Expected: 2D wins when the patient stands correctly.

## 3. Exercise engine
One file, `client/src/utils/exercises.js`, describes each exercise as data. Components never contain exercise rules.

| | Shoulder flexion | Shoulder abduction | Elbow flexion | Hand grip |
|---|---|---|---|---|
| id | `shoulder-flexion` | `shoulder-abduction` | `elbow-flexion` | `hand-grip` |
| Stand | Side-on, working arm nearest the camera | Facing the camera | Side-on | Palm to the camera |
| Measure | Hip–shoulder–elbow | Hip–shoulder–elbow | 180° − (shoulder–elbow–wrist) | Hand opening, 0–100% |
| Allowed target | 30–180° | 30–180° | 30–150° | 50–100% |
| Default target | 120° | 90° | 120° | 80% |
| Rest | 35° or less | 35° or less | 30° or less | 30% or less |
| Form rule | Elbow 160° or straighter; no lean | Elbow 160° or straighter; no lean | Upper arm within 30° of the body | Whole hand visible |

- **Lean:** the hip-to-shoulder line tilts more than 15° from where it was at the start.
- **Hand opening (as built, Phase 7):** average wrist-to-fingertip distance of four fingers, divided by palm length (wrist to middle knuckle), from 1.0 (fist, 0%) to 1.8 (flat, 100%). One scale for everybody, so days can be compared; the two ends are estimates until a camera check (`utils/handGrip.js`). `?debug=1` shows the ratio.
- **Palm check:** the order of the knuckles around the wrist. The back of the other hand passes it; known limit.
- **Per finger (`fingerOpenings`):** each finger has its own flat value (index 1.85, middle 1.95, ring 1.85, little 1.55 palm lengths; thumb 0.5 to 1.2 from the little finger's knuckle). A finger gets a tick at the target and loses it 5 below. Ticks are shown live only: not saved or sent, and a rep still counts on the four-finger average. All values are estimates until a camera check.
- **Hand grip has** no safe limit (its plan stores 100), no form score, no "+5" suggestion and no movement replay. The hand model loads only for this exercise.
- **Range check (`utils/rangeCheck.js`):** the same engine with a target of rest + 15 and three reps; a reach with bad form or past the limit doesn't count. The exercise starts 4 seconds later; limit warnings from the check are added to the session.
- Defaults are starting values for the demo, not prescriptions.

### Rep state machine
```mermaid
stateDiagram-v2
  [*] --> Rest
  Rest --> Reached: angle ≥ target, form good
  Reached --> Rest: angle ≤ rest (rep +1)
  Rest --> OverLimit: angle > safe limit
  Reached --> OverLimit: angle > safe limit
  OverLimit --> Rest: angle ≤ rest (no credit)
```
Bad form pauses the machine until it is corrected. An over-limit event needs 3 poses in a row, so one bad reading doesn't raise a false alarm.

**Built in Phase 2:** the table lives in `utils/exercises.js`; rules in `utils/exerciseSession.js`. Upright posture is learned from the first 10 readings at rest. The plan has no `active` field: the patient gets the most recently saved plan.

## 4. AR overlay (Phase 3, built)
**As built:** `components/ArcOverlay.jsx` draws; `utils/overlayMath.js` places and steadies the arc; mock mode sends a pretend patient (`utils/mockFrame.js`) through the same path. The camera box takes the camera's shape, so nothing is cropped. WebXR is not part of it.

- One transparent React Three Fiber canvas exactly over the video, replacing the separate 3D panel.
- Orthographic camera in video pixels. The overlay must copy the video's **mirroring and `object-fit: cover` crop**; one tested function, `videoToOverlay(point)`, does this for everything.
- Draws the angle arc at the joint, target ring, safe-limit mark, ghost arm, personal-best mark and skeleton.
- Ring position: from the joint, along the target angle, at the measured arm length, on the chosen side.
- If the joint is lost for more than 300 ms, fade the overlay and show the position guide. Never leave a frozen target.
- WebXR (stretch): the built-in `renderer.xr` in Three.js; no new package.

## 5. Data model
New fields are marked **new**. Old records must keep loading, so new fields are optional or have defaults.

**Patient (new):** `patientId` (unique), `name`, `condition` (`frozen-shoulder` | `stroke` | `post-surgery`), `sample` (Boolean)

**Protocol**, unique on `patientId` + `exercise`
| Field | Rule |
|---|---|
| targetAngle, targetReps | As today; the range comes from the exercise |
| **side** | `left` or `right` |
| **maxSafeAngle** | Between `targetAngle` and the exercise maximum |
| **active** | One active exercise per patient |

**Session**
| Field | Rule |
|---|---|
| maxAngle, repsCompleted, accuracy, durationSec, formErrors | `maxAngle` is degrees for the arm, percent open (0–100) for a hand. A hand has no `accuracy` or `formErrors`: nothing about its form is judged |
| **startingRange** | Best of three reaches, only when the patient asked for a range check |
| **side**, **targetAngle**, **targetReps**, **maxSafeAngle** | Copied at the start, so history stays true after the plan changes |
| **painBefore**, **painAfter** | Whole number 0–10, or empty |
| **overLimitCount** | 0 or more |
| **endedEarly**, **sample** | Boolean |
| **skipped** | True only for "Not today"; then only patient, exercise and `painBefore` are stored |

**Replay (separate collection):** `sessionId` (unique), `frames: number[][]`, 10 a second, at most 1,800 (3 minutes, about 320 KB). One frame is 26 numbers: x, y, z in metres of joints 11–16, 23 and 24 (3 decimals), the angle the screen showed, and a mark (0 fine, 1 form error, 2 above the safe limit). An empty frame means "not tracked", so playback keeps the real time. The angle is stored because one worked out again from 3D points would not match the saved reach. Rules: `client/src/utils/replay.js`.

## 6. API
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Exists |
| GET | `/api/patients` | **New.** Demo patients |
| GET, POST | `/api/protocol` | Extended with `side`, `maxSafeAngle`, `active` |
| GET | `/api/protocol/active?patientId=` | **New.** What the patient does today |
| GET, POST | `/api/sessions` | Extended fields |
| POST | `/api/sessions/:id/replay` | Body limit 1 MB on this route only; the rest stays at 32 KB. Too large answers 413. Sending it twice keeps the first |
| GET | `/api/sessions/:id/replay` | 404 when none was saved. `GET /api/sessions` adds `hasReplay` to each session |

Every field is checked for type and range on the server. The server also rejects `targetAngle > maxSafeAngle`. A failed replay upload never loses the session: save the session first.

## 7. Logic in small tested files
| File | Job |
|---|---|
| `utils/exercises.js` | Exercise table |
| `utils/angleMath.js` | Angles, reps, safe limit (extend) |
| `utils/oneEuro.js` | Smoothing |
| `utils/overlayMath.js` | Video-to-overlay mapping, ring position |
| `utils/redFlags.js` | Alerts from session history |
| `utils/sessionSummary.js` | Accuracy and totals (extend) |

`PoseTracker.jsx` is already over 800 lines. In Phase 1, move the camera and model handling into `hooks/usePoseTracking.js`, then change behaviour.

## 8. Report and replay
- **Report:** a normal page with print styles, opened with `window.print()`; the browser saves it as PDF. No PDF package.
- **Replay:** the existing Three.js setup draws 8 joints from the stored frames. It is labelled "Joint positions only. No video was recorded." Sample sessions play a made-up movement built from their own numbers, labelled "Sample movement, not a recording."

## 9. Offline (Phase 8, copy the files earlier if possible)
| Needs internet today | Change |
|---|---|
| MediaPipe WASM from jsDelivr | Copy from `node_modules/@mediapipe/tasks-vision/wasm` into the build, so versions always match |
| Pose and hand model files from Google | Keep in `client/public/models/` |
| Font | Bundle through `@fontsource/ibm-plex-sans` |
| Database | Local MongoDB, already installed as a Windows service |

**As built (Phase 8):** `npm run demo` or `start-demo.cmd` builds the client and starts Express, which serves the app and the API on one port. It does **not** reset the sample patients (owner's choice); `npm run reset` does.

## 10. New packages
None beyond [DEPENDENCIES.md](DEPENDENCIES.md). `cors` was removed in Phase 8.

## 11. Failure behaviour
| Failure | What the user sees |
|---|---|
| Camera denied or busy | The reason, how to fix it, "Try again" and "Use mock mode" |
| Model fails to load | Same, with mock mode offered |
| Tracking lost mid-session | Session pauses, position guide returns, reps are kept |
| Save fails | Results stay on screen with "Try again"; nothing is discarded silently |
| Database off | The dashboard shows sample data, labelled as sample |

## 12. Security limits
**As built:** the server listens on `127.0.0.1` only, sends no CORS headers and refuses other host names. There is still no login: anyone using the laptop can read everything.

No login, by decision. That is acceptable only on the laptop with sample people. Before the final, bind the API to `127.0.0.1` and remove open CORS, so nobody on the venue Wi-Fi can reach it.

## 13. Phase 9
- **Demonstration:** `components/Demonstration.jsx` loads a Rocketbox character; `utils/demoPose.js` says where the arms point, `utils/humanRig.js` turns the bones. Same clock as the ghost arm, never past the target, at most 30 pictures a second, mirrored like the camera picture. Hidden during a range check. The body is chosen on screen and remembered per patient in the browser. Measured with the real body model: 6 ms per camera frame with and without it.
- **Notes:** `PUT /api/patients/:id/notes`, at most 600 characters and 10 lines (so the report stays one page).
- **Practice patients:** `POST /api/patients` (name, age 18–100, condition; at most 20) and `DELETE /api/patients/:id`, which removes their plans, sessions and replays. Only `practice-…` ids can be removed.
- **Progress:** `utils/patientProgress.js`.
