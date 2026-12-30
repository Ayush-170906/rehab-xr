# Phase 1: Tracking — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session. Steps use `- [ ]` for tracking.

**Goal:** In camera mode the drawn arm keeps up with the person, the angle is right, and 10 real reps count as 10.

**Architecture:** Measure first. Then shrink the per-frame work, move camera and model code out of the 860-line `PoseTracker.jsx` into one hook, and put each new rule in a small tested file under `utils/`. One change at a time, with a measured row for each.

**Tech stack:** React 18, Vite 6, MediaPipe Tasks Vision 0.10.35, `node:test`. **No new packages.**

**Spec:** `TRD.md` sections 2 and 7, `PRD.md` FR-01, FR-03 and section 7, `ROADMAP.md` Phase 1.

## Context

You reported three problems while **facing the camera**: the skeleton lags, the angle is wrong, reps don't count. What the code and calculations show:

| Problem | Cause | Status |
|---|---|---|
| Lag | Pose runs at most once every 46 ms (`POSE_INFERENCE_INTERVAL_MS`), so 25 per second is impossible | Certain, from code |
| Lag | An unused hand model runs in the same loop, up to 15 times a second | Certain it runs; cost not measured |
| Lag | The laptop has Intel UHD and RTX 3050 graphics; the browser may use the Intel chip | To check |
| Late number and ring | The current smoothing trails by about 140–160 ms. It doesn't affect the skeleton | Calculated |
| Wrong angle | Facing the camera, a forward raise points at the lens. In the flat picture, true 90° reads about 7° and true 120° about 173°. Side-on they read 90° and 120°, and 88° and 119° when turned 20° off | Calculated |
| Reps missed | Any reading under 160° at the elbow pauses the rep. Estimated depth is weakest when the arm points at the lens, so a straight arm can look bent | Likely, to check |
| Hidden trap | The guide judges distance by shoulder width, so standing side-on would wrongly say "too far" and mute coaching | Certain, from code |

## Global constraints
- At least **25 poses per second**; movement to screen **150 ms or less**; angle error **±10° minimum, ±5° goal**.
- Webcam frames are never stored or sent.
- Mock mode, camera switch-off and the prototype notice keep working after every task.
- No purple. Buttons at least 48px high.
- One local commit per task on `gaurav`. Push once, after the gate passes.

## What I need from you
You chose live testing, so I build and check each step in mock mode, then you do a **camera check of about 2 minutes** (7 in total). Use Chrome or Edge, laptop plugged in, same spot and light, about 2 m away. Test the built version, because development mode starts the camera twice:
```powershell
npm --prefix E:\hack\rehab-xr\client run build
```
```powershell
npm --prefix E:\hack\rehab-xr\client run preview -- --host 127.0.0.1
```
Open `http://127.0.0.1:4173/?debug=1`. For Task 8 you also need a helper with a protractor.

## Files
| File | Job |
|---|---|
| Create `client/src/utils/trackingStats.js` | Speed numbers |
| Create `client/src/components/DebugPanel.jsx` | Developer panel, only with `?debug=1` |
| Create `client/src/hooks/usePoseTracking.js` | Camera, model, frame loop |
| Create `client/src/utils/oneEuro.js` | Smoothing |
| Create `client/src/utils/poseMetrics.js` | Arm angle and elbow angle for one arm |
| Create `client/src/utils/positionGuide.js` | "Turn sideways", "step back" rules |
| Modify `PoseTracker.jsx`, `XRScene.jsx`, `App.jsx`, `styles.css` | Use the above |
| Modify `client/package.json` | `"test": "node --test \"src/**/*.test.js\""` (checked: it finds the current 5 tests) |

Each new `utils` file gets a `.test.js` beside it. Reuse `jointAngle`, `createRepCounter`, `updateRepCounter` (`utils/angleMath.js`), `recordFrame`, `summarize` (`utils/sessionSummary.js`) and `speakCue`.

---

## Day 1 (31 Dec)

### Task 1: Developer panel and starting numbers (R-27)

**Produces**
- `createStats(): Stats`
- `addSample(stats, { now, processMs, latencyMs = null }): void`, dropping samples older than 30 s
- `summarizeStats(stats, now): { posesPerSec, processMs, processP95, latencyMs }` with medians; `latencyMs` is null when unknown
- `<DebugPanel statsRef />`, where `statsRef.current = { stats, width, height, delegate, raw, smoothed }`

- [x] Save this plan as `docs/plans/phase-1-tracking.md`.
- [x] Write failing tests:
```js
// samples every 40 ms from 0 to 1000, processMs 12
assert.equal(summarizeStats(s, 1000).posesPerSec, 25);
assert.equal(summarizeStats(s, 2000).posesPerSec, 12.5); // a stall must lower the rate
assert.equal(summarizeStats(s, 1000).processMs, 12);
assert.deepEqual(summarizeStats(createStats(), 0), { posesPerSec: 0, processMs: 0, processP95: 0, latencyMs: null });
```
- [x] Implement. Rate is `(samples − 1) × 1000 / (now − first sample time)`.
- [x] Build the panel: refresh 4 times a second; show poses per second, processing time, latency, resolution, GPU or CPU delegate, graphics chip name (`WEBGL_debug_renderer_info`), raw and smoothed angle. A "Copy row" button copies a line for the TEST-PLAN.md table.
- [x] In `PoseTracker`, time all the work done in each pose frame and add a sample.
- [x] Check: tests pass; the panel is absent without `?debug=1`; mock mode works; `/api` calls work on port 4173.
- [ ] **Camera check 1:** 30 s for the "Starting point" row, plus one slow-motion phone film of arm and screen.
- [ ] If the panel names the Intel chip: Windows Settings > Display > Graphics > your browser > High performance, restart the browser, and record a second row, "RTX 3050".
- [x] Commit `feat: add tracking developer panel`.

### Task 2: Remove the hand model (R-29)
Delete it rather than hide it. Phase 7 can recover the code from commit `47dabea`.

- [ ] In `PoseTracker.jsx`, remove `HandLandmarker`, `HAND_MODEL_URL`, `HAND_*` constants, `handLandmarkerRef`, `handCacheRef`, `drawHands` and every use, including the three error and cleanup paths.
- [ ] Check: `grep -i hand` finds only event handlers; build and mock mode pass.
- [ ] **Camera check 2:** row "Hand model off". The green finger lines are gone on purpose.
- [ ] Commit `perf: stop running the unused hand model`.

### Task 3: Move camera and model code into a hook (R-28)
No behaviour change.

**Produces**
```js
usePoseTracking({ videoRef, enabled, onFrame })
// returns { status: "off" | "loading" | "ready" | "error", error: string, delegate: "GPU" | "CPU" | null, restart() }
// onFrame({ landmarks, world, width, height, now, startedAt, latencyMs })
//   landmarks and world are null when nobody is visible; latencyMs is null until Task 4
```
- [ ] The hook owns: camera request, GPU-then-CPU model loading, frame loop, pause and resume, errors, clean-up.
- [ ] `PoseTracker` keeps: position guide, drawing, reps, session, voice, mock mode, screen.
- [ ] Keep the request-number guard, so turning the camera off **while the model loads** still stops the camera and closes the model.
- [ ] Check in mock mode: one session reaches the summary; new session resets; switching to Therapist and back works.
- [ ] Camera check, no measurement: start, stop, stop during loading, switch view, block permission. The camera light goes off each time.
- [ ] Commit `refactor: move pose tracking into a hook`.

## Day 2 (1 Jan)

### Task 4: One pose per camera frame (R-30)
- [ ] Request `{ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false }`. `ideal` lets other cameras still open.
- [ ] Replace `requestAnimationFrame` and `POSE_INFERENCE_INTERVAL_MS` with `video.requestVideoFrameCallback`; cancel it in clean-up. Request the next frame only after the current one is finished, so frames never queue.
- [ ] Set `latencyMs = performance.now() − metadata.captureTime` after drawing, or null if the browser doesn't give a capture time.
- [ ] Remove the now unneeded freshness cache. When a frame has no person, clear the drawing at once.
- [ ] **Camera check 3:** row "640×480, one pose per frame". Expect 25 or more poses per second.
- [ ] Commit `perf: process each camera frame once`.

### Task 5: Lighter screen updates (R-31)
**Produces:** `angleRef` (created in `App`, written by `PoseTracker`, read by `XRScene`).

- [ ] `PoseTracker` writes `angleRef.current` on every pose, but calls `onMetrics` at most every 100 ms, **or at once** when reps or the message change.
- [ ] `XRScene` moves its ring in `useFrame` from `angleRef`, so it stays smooth.
- [ ] `drawPose`: remove `shadowBlur` and `shadowColor`; keep line width and colours.
- [ ] Check in mock mode: the rep number changes at the same moment as before and the ring is smooth.
- [ ] **Camera check 4:** row "Fewer re-renders".
- [ ] Commit `perf: update the page less often while tracking`.

### Task 6: Better smoothing (R-32)
**Produces:** `createOneEuro({ minCutoff = 1, beta = 0.05, dCutoff = 1, maxGapMs = 300 } = {}): (value, nowMs) => number`

- [ ] Write failing tests at 33.33 ms steps:
```js
// still: 90 ± 2 alternating, after 60 samples
assert.ok(max - min < 1);
// moving: 60°/s for 1.5 s; simulated lag 1.5° (the old smoothing: 8.3°)
assert.ok(trueAngle - filtered < 3);
// tracking lost for 400 ms: start fresh, don't blend with the old angle
f(90, 0); assert.equal(f(10, 400), 10);
```
- [ ] Implement the standard filter:
```
alpha(cutoff, dt) = 1 / (1 + 1 / (2π · cutoff · dt))
speed += alpha(dCutoff, dt) · ((value − x) / dt − speed)
x     += alpha(minCutoff + beta · |speed|, dt) · (value − x)
```
- [ ] Use one filter for the arm angle and another for the elbow angle, so one noisy reading no longer pauses a rep. Remove `ANGLE_SMOOTHING_ALPHA` and `smoothedAngleRef`. Reset both on a new session.
- [ ] **Camera check 5:** row "One Euro filter", plus a second slow-motion film to compare with check 1.
- [ ] Commit `feat: smooth angles without the delay`.

## Day 3 (2 Jan)

### Task 7: Choose the arm and stand side-on (R-33)
**Produces**
- `armMetrics(frame, side, method): { angle, elbowAngle: number | null } | null`, with `side` `"left" | "right"` and `method` `"2d" | "3d"`
- `createPositionTracker()`, `stabilizePosition(frame, side, now, tracker): { changed, key }`

- [ ] Write failing tests for `armMetrics`: a true 120° raise in a 1280×720 picture gives 120 ± 0.5 with `"2d"`; moving the other arm changes nothing; hidden elbow or hip gives `null`; hidden wrist gives `elbowAngle: null`.
- [ ] Implement. For `"2d"`, multiply x by width and y by height, set z to 0, then use `jointAngle`.
- [ ] Write failing tests for the guide, one per row, each held for 1 second:

| Key | Rule (checked in this order) | Text |
|---|---|---|
| `not_visible` | Chosen shoulder or hip hidden | Step back so I can see your arm and hip. |
| `turn_side` | Sideways shoulder distance ÷ torso length over 0.45 (facing is about 0.7) | Turn sideways, with your right arm nearest the camera. |
| `too_close` | Torso over 0.42 of picture height | Step back a little. |
| `too_far` | Torso under 0.20 of picture height | Come a little closer. |
| `center` | Shoulder outside 20–80% of the width | Move to the middle of the picture. |
| `perfect` | None of the above | Good position. Start when you are ready. |

- [ ] Implement by moving the existing guide out of `PoseTracker.jsx`, keeping its 1-second settling. "right" in the text follows the chosen arm. These limits are starting values; adjust them in the camera check.
- [ ] **No rep credit** while the key is `turn_side` or `not_visible`. This stops the false readings you saw.
- [ ] Add a labelled "Which arm?" choice (Left, Right; default Right) in `App`. Changing it starts a new session. Phase 2 moves it into the therapist's plan.
- [ ] **Camera check 6:** facing gives "Turn sideways"; side-on gives "Good position"; waving the other arm changes nothing; swap arms and repeat.
- [ ] Commit `feat: measure one chosen arm and guide the patient side-on`.

### Task 8: Check the angle and close the phase (R-19)
- [ ] Add to the panel: shoulder and elbow angles in 2D and 3D, and "Measure in 5 seconds", which waits 5 s, averages 3 s, shows the four values and says "Done".
- [ ] **Camera check 7, with a helper:** fill in TEST-PLAN.md section 2 for all three exercises. Shoulder abduction can be measured now even though the exercise comes in Phase 2; it needs the person to face the camera, so ignore the position message.
- [ ] For each exercise, choose the method with the smaller average error. Set it for shoulder flexion; record the other two in TRD.md for Phase 2.
- [ ] If the best error is over 10°, try the `pose_landmarker_full` model and repeat. Keep it only if speed stays at 25 or more.
- [ ] Rep test, camera mode: 10 good, 5 with a bent elbow, 5 that stop short.
- [ ] Update TEST-PLAN, ARCHITECTURE, TRD, BUGS (B-011), DECISIONS (hand model removed, angle method), ROADMAP, HANDOVER, DIFFS and MODELS.
- [ ] Commit `feat: choose the angle method from measurements`.

## Gate: all must be true
| Check | Pass |
|---|---|
| Poses per second | 25 or more for 30 s |
| Movement to screen | 150 ms or less on film |
| Shoulder flexion error | 10° or less at 45°, 90° and 135° |
| 10 good reps | Count as 10 |
| 5 bent and 5 short reps | Count as 0 |
| Tests, build, mock session | Pass |

Then push `gaurav`. **If speed still fails after Task 5**, stop and show you the numbers before moving tracking to a background worker, which is a bigger change.

## Review focus: likely to go wrong, and where it is checked
1. Camera turned off while the model is loading: the light must go off (Task 3).
2. The person leaves and returns: the old angle must not blend into the new one (Task 6 test).
3. Changing arm in the middle of a rep: the count restarts cleanly (Task 7 check).
4. The camera has no 640×480 mode: it must still open (Task 4, `ideal`).
5. A second person walks past: known limit of tracking one person. Note the result in TEST-PLAN.md section 5; not fixed in this phase.

## Not in this phase
AR arc, new exercises, safe limit, stop button, redesign, offline files.

## How it will be run
I do the tasks one by one in this session, with no sub-agents, and stop at each camera check for your result. If you're not free, I continue with the next task and mark the row "not tested"; the gate still needs every row.
