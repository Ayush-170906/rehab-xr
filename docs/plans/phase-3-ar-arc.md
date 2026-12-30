# Phase 3: AR Arc — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session, no sub-agents. Steps use `- [ ]` for tracking.

**Goal:** The target, the safe limit and a ghost arm are drawn on the patient's own body in the live picture, and someone new completes 3 reps without help.

**Architecture:** Small tested functions work out where the arc belongs, in video pixels, and one function maps that to the screen. A transparent Three.js layer over the video draws it. Mock mode becomes a drawn figure that goes through the same path as the camera, so the overlay can be tested and demoed without one.

**Tech stack:** React 18, Three.js 0.172 with React Three Fiber 8, `node:test`. **No new packages.**

**Spec:** `TRD.md` section 4, `UIUX.md` sections 5.2, 7 and 8, `PRD.md` FR-02, 05, 06, 12, `ROADMAP.md` Phase 3.

## Context
Today the target is a ring in a separate box beside the camera. For an XR hackathon the target has to be **on the patient**. This phase is the project's main visual idea: a live angle arc, like a physiotherapist's goniometer, around the patient's own joint.

**Phases 1 and 2 are still not camera-tested.** This plan can be built without a camera, but its gate needs one: if tracking lags or jumps, the arc will too.

What I checked while planning:

| Finding | Consequence |
|---|---|
| The camera box is 300px high and crops the picture: only about **68% of its height is visible**, so a raised arm can be off-screen | The box must take the camera's own shape (Task 2) |
| One placement (joint, arm length, direction) lands exactly on the wrist for shoulder and elbow, both directions, a leaning body and three box shapes | The approach works |
| A Three.js tube can be filled degree by degree without rebuilding it | Smooth and cheap |
| At the closest allowed distance, hip to raised hand takes 90% of the picture height | A "whole movement fits" check is needed (Task 6) |
| The mock figure's arm never moves with the angle | Replaced in Task 1 |
| "Rep completed" can't be spoken twice within 5 s, so quick reps go unannounced | Say the number instead: "Rep 4" (Task 4) |

## Global constraints
- The arc never shows a target above the safe limit, and nothing is drawn while the patient stands the wrong way.
- No frozen target: when the joint is lost for 300 ms, the arc fades out.
- Every colour state also has words. No purple. Colours: white, `#F59E0B` near, `#10B981` good, `#EF4444` fix or over, panels `#12262B`.
- No timers, combos, confetti or bouncing. Respect `prefers-reduced-motion`.
- Speed stays at 25 or more poses per second. Mock sessions are never saved.
- One local commit per task on `gaurav`. Push when you say so.

## The new exercise screen
```
+--------------------------------------------------------------+
| Rep 4 of 8                                         [ Stop ]  |
| ■ ■ ■ ■ □ □ □ □                    ( ) 120°                  |
|                                .·´   ▌ 135° limit            |
|                          O---·´   ghost arm                  |
|                         /|                                   |
|  98°                     |                                   |
|--------------------------------------------------------------|
|            Raise your arm toward the ring                    |
+--------------------------------------------------------------+
```
- The camera takes the full width. The separate "Your target" box is removed.
- **All instructions move to one strip at the bottom.** Today they appear in up to four places.
- The live angle sits in a fixed corner, not beside the joint as in UIUX.md: a moving number is hard to read from 2 m. I'll log this change.

---

### Task 1: A mock patient that really moves
**Create** `client/src/utils/mockFrame.js` with a test. **Modify** `PoseTracker.jsx`, `exercises.js`, `styles.css`.

**Produces:** `mockFrame(plan, value): { landmarks, world: null, width: 640, height: 480 }`, a full upper body (nose, both arms, both hips), side-on or facing as the exercise needs, with the chosen arm at `value` degrees.

- [x] Save this plan as `docs/plans/phase-3-ar-arc.md`.
- [x] Failing test: for 3 exercises × 2 arms × values 10, 60, 120, reading `mockFrame` back through `armMetrics` and `exerciseReading` gives the value ± 0.5 with good form, and the position guide settles on `perfect`.
- [x] Mock mode calls `handleFrame(mockFrame(…))` about 30 times a second. Delete `mockArm`, the CSS figure and the special mock message; keep the "MOCK MODE" label.
- [x] `prepareCanvas` and `drawPose` take the size from the frame, not from the video.
- [x] Check: a mock session finishes for each exercise and still can't be saved.
- [x] Commit `feat: drive mock mode through the camera path`.

### Task 2: Put a point on the right pixel (R-38)
**Create** `client/src/utils/overlayMath.js` with a test. **Modify** `PoseTracker.jsx`, `App.jsx`, `exercises.js`, `styles.css`.

**Produces**
```js
videoToOverlay({ x, y }, video, box)   // video pixels to screen pixels: mirrored, object-fit: cover
armArc(frame, plan)                    // { x, y, length, rest, forward } in video pixels, or null
pointOnArc(arc, degrees)               // { x, y } in video pixels
placeArc(arc, video, box)              // { x, y, length, rotation, flip } for the 3D layer
```
`rest` is the direction of 0°: shoulder to hip, or the straight line of the upper arm for an elbow bend. `forward` is +1 or −1: toward the nose when side-on, away from the other shoulder when facing. Add `pivot: "shoulder" | "elbow"` to `exercises.js`.

- [x] Failing tests:
```js
// mirrored: the left edge of the video is the right edge of the box
// a wide 600×300 box crops top and bottom equally; a tall box crops the sides
// for every exercise, arm, value and 3 box shapes:
//   videoToOverlay(pointOnArc(arc, value)) is within 1 px of the drawn wrist
//   the same point through placeArc agrees within 1 px
// arm length: a hidden wrist uses 1.9 × the upper arm; a hidden joint gives null
```
- [x] Camera box takes the camera's own aspect ratio, at most 72% of the window height, centred, full panel width. Nothing is cropped at 1366×768, 1920×1080 and 768px wide.
- [x] Commit `feat: map body points to the screen exactly`.

### Task 3: Arc, target ring and safe limit (R-14)
**Create** `client/src/components/ArcOverlay.jsx`. **Modify** `PoseTracker.jsx`, `App.jsx`, `styles.css`. **Delete** `XRScene.jsx`.

**Consumes:** `arcRef.current = { arc, video, value, tone, phase, seenAt }`, written by `PoseTracker` on every pose and read by `ArcOverlay` on every drawn frame, so React doesn't re-render.

- [x] Transparent React Three Fiber canvas over the video, orthographic, one unit per pixel, `pointer-events: none`.
- [x] Draw, all in one group placed by `placeArc`: a thin track from rest to the safe limit; a thicker fill up to the current angle; an open 3D ring at the target; a short thick bar at the limit. Build each shape once and reveal it with `setDrawRange`.
- [x] Labels "120°" and "135° limit" as normal text beside the ring and the bar, never mirrored. If they are less than 24px apart, move the limit label outward.
- [x] Steady the joint position, length and direction with `createOneEuro`.
- [x] Older than 300 ms: fade out over 300 ms. Hidden while the patient is standing the wrong way.
- [x] Skeleton becomes thin white at 60%, so the arc stands out; red over the limit.
- [x] Rep count, live angle and Stop go on the camera; metrics state moves from `App` into `PoseTracker`, and `onMetrics` and `angleRef` disappear.
- [x] Commit `feat: draw the angle arc on the patient`.

### Task 4: States (R-08)
**Modify** `exerciseSession.js`, `exercises.js`, `ArcOverlay.jsx`, `PoseTracker.jsx`.

`stepExerciseSession` also returns `phase` and `fixAt: "elbow" | "shoulder" | null`; `tone` gains `"near"` and `"good"`.

| State | When | Arc | Words |
|---|---|---|---|
| Moving | Below target − 15° | White | Raise your arm toward the target (per exercise) |
| Near | Within 15° of the target, not reached yet | Amber | Almost there |
| Reached | Target reached, on the way back | Green, ring closes in 0.4 s | Good. Now lower slowly (elbow: open slowly) |
| Fix | Bent elbow, moving upper arm, lean | Red cross on that joint | The existing cue |
| Over | Above the safe limit | Red beyond the bar | The existing warning |
| After over | Until back at rest | White | Go back to rest, then try again |

- [x] Failing tests on the engine: one good rep passes through normal, near, good, normal in that order; each fix names the right joint; after an over-limit event the text is "Go back to rest, then try again".
- [x] One instruction strip, 32px, with the order: over limit, form, position, encouragement. It replaces the position banner, the cue text, the over-limit panel and the tracker line. Camera errors keep their own message.
- [x] Voice says "Rep 4" instead of "Rep completed". "Almost there" and "Good" stay on screen only: spoken every rep, they would crowd out safety and form cues.
- [x] Commit `feat: show movement states on the arc`.

### Task 5: Ghost arm (R-39)
**Create** `client/src/utils/ghost.js` with a test.

**Produces:** `ghostAngle(ms, target)`, 3 s up and 3 s down, never above the target; `ghostShown({ reps, value, rest, restingMs })`.

- [x] Failing tests: 0 ms gives 5°, 3000 ms gives the target, 6000 ms gives 5°. Shown before the first rep while resting; hidden once the arm is 15° above rest; shown again after 6 s of rest.
- [x] Draw a soft white limb from the joint, half transparent, fading in and out over 0.4 s.
- [x] With `prefers-reduced-motion`: a still outline at the target, and the ring changes colour without moving.
- [x] Commit `feat: show the movement with a ghost arm`.

### Task 6: Position guide that knows the movement (R-40)
**Modify** `positionGuide.js`, `PoseTracker.jsx`.

- [x] Failing tests: a hidden elbow gives `not_visible` for every exercise; a target that would fall outside the picture gives `no_room`, "Step back so the whole movement fits."; a single dropped frame changes no text.
- [x] `no_room` uses `pointOnArc(arc, targetAngle)` with a 3% margin, checked after `too_close`. It advises only, and doesn't stop counting.
- [x] When a joint flickers for a moment, nothing is measured but the text stays as it was until the change has lasted 1 s.
- [x] Commit `feat: check that the whole movement fits`.

### Task 7: Rep marks and personal best (R-41)
**Create** `client/src/utils/personalBest.js` with a test. **Modify** `App.jsx`, `ArcOverlay.jsx`, `PoseTracker.jsx`.

- [x] Failing tests for `personalBest(sessions, plan)`: the highest `maxAngle` for the same exercise and arm; **sessions that passed the safe limit are ignored**; never above the current limit; `null` without sessions. This keeps the mark from rewarding an unsafe reach.
- [x] A small notch on the arc, labelled "Best 118°". Loaded with the plan and again after saving.
- [x] One block per rep under "Rep 4 of 8", filled as reps finish. No sound, no score.
- [x] Commit `feat: mark finished reps and the personal best`.

### Task 8: Check and document
- [x] Browser, mock mode, at 1366×768, 1920×1080 and 768px wide: screenshots of each state for all three exercises and both arms. The ring must sit on the drawn wrist when the target is reached.
- [x] Browser, fake camera and fake pose model: lost joint, wrong side, over limit, stop, save, second session. Use a throwaway database for saves and delete it afterwards.
- [x] No warnings in the console, and memory stays level over 5 minutes of mock movement.
- [x] Added these rows to the camera check in TEST-PLAN.md section 0:

| # | Do | Pass |
|---|---|---|
| 8 | Hold still at rest, then move slowly for 1 minute | Arc stays on the joint; no visible shaking |
| 9 | Reach the target in each exercise with each arm | Hand is inside the ring, on the correct side |
| 10 | Walk out of the picture and back | Arc fades, then returns; no frozen target |
| 11 | A person who has never seen the app does 3 reps, no help | Finished; note where they hesitated |

- [x] Update ARCHITECTURE, TRD, UIUX, PRD status, BUGS, DECISIONS, ROADMAP, HANDOVER, DIFFS, MODELS. Commit.

## Gate
Rows 1 to 11 of the camera check pass, plus tests and build. **If row 1 is under 25 poses per second or row 8 shakes,** tracking is fixed before Phase 4.

## Review focus: likely to go wrong, and where it is checked
1. Left and right swapped because the picture is mirrored (Task 2 tests, both arms).
2. The target drawn behind the patient: depends on seeing the nose. If it's hidden, use the side implied by the chosen arm (Task 2 test).
3. A camera that isn't 4:3: the arc must still land on the joint (Task 2, three box shapes).
4. A target close to the limit: labels on top of each other (Task 3).
5. Leaving the exercise screen and returning many times: 3D memory must be released (Task 8).

## Not in this phase
Final colours, IBM Plex Sans and full-screen styling (Phase 4), pain check, demo patients, WebXR.

## Working rhythm
Tasks run one after another and need nothing from you until the camera check.
