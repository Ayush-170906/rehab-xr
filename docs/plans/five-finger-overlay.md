# Five-Finger Overlay — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session, no sub-agents. Steps use `- [ ]` for tracking.

**Goal:** The hand exercise shows `main`'s cyan hand with five fingertips, and each fingertip shows when that finger has opened far enough.

**Architecture:** The look comes from `drawHands` on `main`; the measuring extends `utils/handGrip.js` on `gaurav`. Rep counting, saved numbers and the arm exercises don't change.

**Tech stack:** React 18, MediaPipe `HandLandmarker` (already in the repo), canvas, `node:test`. No new packages, no merge from `main`.

## Context
The pitch should cover both large arm movements and the fingers. `main` draws all five fingers but measures nothing. `gaurav` measures one average over four fingers and draws plain white lines. This brings the two together.

This adds a feature after Phase 8 said "No new features", at your request.

### Your decisions
- No newer mirroring fix exists; the current single flip stays.
- Cyan drawing **plus** a check per finger.
- Hand exercise only: one tracking model at a time.
- Today's 6:46 PM hand session was a real hand with the real camera.

### What I found
| Finding | What the plan does |
|---|---|
| `main` is still the first commit, `ee40e2c`. Merging it would bring nothing else | Port the look only, by hand |
| `main` flips video and drawing with one style rule (`scaleX(-1)`); `gaurav` has the same rule | No flip in the code, and a test that guards this |
| `main`'s glow (`shadowBlur`) is on the project's own list of lag suspects | Same look from a wide, see-through line under the thin one |
| Fingers differ in length, so one scale for all would call the little finger "not open" on a flat hand | Each finger gets its own end value |
| The arc over the fingers is a circle. Long fingers cross it early and the little finger may never touch it | A curve through each finger's own target replaces it |
| Cyan and the app's green look alike | A reached fingertip also gets bigger and shows a tick |

## Global constraints
- "No face or hand landmarks" leave the browser. Per-finger results are shown live only: not saved, not sent.
- A rep still counts on the average of the four fingers. A finger that lags never blocks a rep.
- Colours only through the shared list (`colours.js` and `:root`); no purple, violet or indigo; never colour alone.
- No claim of dexterity or clinical value. Say "checks each finger while the hand opens", not "measures fine-motor skill".
- One local commit per task on `gaurav`. Push when you say so.

## The screen
```
Open and close hand          .--tick--.          curve: where each finger should reach
Left hand                 (o)    |    (tick)
                            \  \ | /  /          cyan hand, five fingertips
64%                          \  \|/  /   (o)     (o)    not there yet
3 of 6 reps                   [palm]----/        (tick) this finger reached the target
```

---

### Task 1: Measure each finger
**Modify** `client/src/utils/handGrip.js`, `mockHand.js`, `handGrip.test.js`.

**Produces:**
- `fingerOpenings(hand, size): number[5] | null`: thumb to little finger, 0–100. The four fingers use wrist-to-tip distance in palm lengths, from 1.0 up to 1.85, 1.95, 1.85, 1.55 (average 1.8, today's value). The thumb uses its tip's distance from the little finger's knuckle, 0.5 to 1.2. All are starting values.
- `reachedFingers(openings, target, before): boolean[5]`: on at the target, off again 5 below it, so a tick doesn't flicker.
- `targetCurve(hand, size, percent): {x, y}[4]`, which replaces `gripArc`.

- [ ] Save this plan as `docs/plans/five-finger-overlay.md`.
- [ ] Failing tests: flat hand gives about 100 for all five, a fist about 0; one bent finger is low and the other four are not; same result at another distance, tilted, and in a wide picture; a missing point gives null; a tick stays on at target − 4 and goes off at target − 6; each fingertip lies on the curve when the hand is at that percent.
- [ ] `mockHand` moves the thumb and gives each finger its own length. `handOpening` keeps returning the same value: its existing tests pass unchanged.
- [ ] Commit `feat: measure how far each finger opens`.

### Task 2: The cyan overlay
**Create** `client/src/utils/drawHand.js` with a test. **Modify** `PoseTracker.jsx` (its `drawHand` and `HAND_CONNECTIONS` move out), `MoveFigure.jsx`, `DebugPanel.jsx`, `colours.js`, `styles.css`.

- [ ] Add `hand` (`#24e8cb`) and `handTip` (`#bafff1`), `main`'s two colours, to both colour lists.
- [ ] Failing tests with a recording canvas: five fingertips drawn at `x × width`, not flipped; ticks only on reached fingers, drawn so they read correctly in the mirrored picture; no curve and no ticks during a range check; nothing drawn without a hand.
- [ ] Failing test on `styles.css`: `.camera-video` and `.pose-canvas` share one `scaleX(-1)` rule.
- [ ] Draw: hand lines and fingertips as on `main`, the target curve, the personal best as a dashed curve. The amber "current opening" arc goes, because the fingertips now show it.
- [ ] The drawn hand on Today and Finish uses the same curve and colours.
- [ ] `?debug=1` shows the five raw ratios next to the hand ratio.
- [ ] Commit `feat: draw the five fingers in the hand exercise`.

### Task 3: Check, slides and documents
- [ ] In Chrome on `rehabxr_test`, with a pretend hand whose ring finger stays bent: four ticks, none on the ring finger; reps follow the average as before. All five tick on a full opening. Left and right hand.
- [ ] Mirroring, from a screenshot: a fingertip on the left of the raw picture appears on the right of the screen, on top of the same spot in the video.
- [ ] The real hand model loads with outside addresses blocked; an arm session never loads the hand model; the saved session contains no finger data; mock mode; 1366×768, 1920×1080 and 768 wide; no console errors. Drawing time per frame compared with the old drawing.
- [ ] Look at the screenshots, then drop `rehabxr_test`. Your real database is only read.
- [ ] Slides: a new slide after "How it works", "From the shoulder to the fingertips", with one arm and one hand picture, both labelled mock mode. Slide 8 (now 9): "One person has tried the hand exercise with a real camera: 8 of 8 repetitions, one session"; the finger scale stays under "Not yet". New test count and timings. Render in PowerPoint, look at them, send you the file.
- [ ] Update TRD, UIUX, ARCHITECTURE, DECISIONS, DIFFS, TEST-PLAN (your session, and the check below), DEMO, HANDOVER (Phase 8 is pushed).
- [ ] `npm test` and build, then commit `docs: record the five-finger overlay`.

## For you: 3 minutes with the camera
1. Open the hand exercise with `?debug=1`. Tell me the five numbers for a flat hand and for a fist. Your session reached 100%, so the top of the scale may be a little low.
2. Open the hand with one finger bent: that finger must stay without a tick.
3. Move your hand to the left: the drawing must move with it, on top of your fingers.

## Gate
Each fingertip ticks for its own finger, the drawing sits on the hand in the mirrored picture, and reps and saved numbers are the same as before.

## Review focus: likely to go wrong, and where it is checked
1. The drawing flipped twice, or not at all (Task 2 tests, Task 3 screenshot, your step 3).
2. A finger that never ticks on a real hand, because the end values are estimates (your step 1).
3. The changed pretend hand altering rep counting (Task 1: old tests unchanged).
4. Finger data reaching the server or a replay (Task 3).
5. A slide claiming more than one person's single session (Task 3 wording).

## Not in this phase
Fingers during arm exercises, a finger-touch exercise, saving per-finger results or showing them to the therapist, merging `main`.
