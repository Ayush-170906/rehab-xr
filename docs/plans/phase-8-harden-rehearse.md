# Phase 8: Harden and Rehearse — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline in one session, no sub-agents. Steps use `- [ ]` for tracking.

**Goal:** One command starts the whole app on this laptop, it works with Wi-Fi off, nobody else on the network can reach it, and the pitch slides are ready.

**Architecture:** One Node process serves both the built app and the API on `127.0.0.1:5000`. Tracking files come from the laptop, not the internet. No new features.

**Tech stack:** Express 4, Vite 6, MediaPipe Tasks Vision, `node:test`. `cors` is removed. `python-pptx` is used only to build the slides.

**Spec:** `PRD.md` FR-30; `TRD.md` sections 9, 11, 12; `ROADMAP.md` Phase 8 (R-20, R-56, R-57, R-22, R-23); `BUGS.md` B-010.

## Context
The final is 17–18 Jan. Today the app needs two or three terminals, downloads its tracking files from the internet (the hand model took 73 seconds here), and would fail on venue Wi-Fi.

### Your decisions
- Download the two model files and commit them.
- The start command never resets patients; you reset by command.
- I write and design all the slides. You record the video.
- You do a short list of camera checks, about 30 minutes.

### What I found
| Finding | What the plan does |
|---|---|
| The API listens on the whole network right now, so anyone on the same Wi-Fi can read it | Listen on `127.0.0.1` only |
| The client's `npm run dev` is open to the network too, and passes requests to the API | Remove that setting |
| Any website open in your browser can read the API (B-010) | Remove CORS; also refuse requests addressed to any other host name |
| The API quits if MongoDB doesn't answer. With one process, the whole app would then be a blank page | Keep serving the app, show labelled sample data, retry every 5 seconds |
| Nothing watches for the camera being unplugged; the screen would likely stay "Camera on" | Show the camera problem screen with "Try again" and mock mode |
| The font is already local | Nothing to do |

## Global constraints
- "No new features." Only faults found by the checks get fixed.
- "No new feature that needs the internet at the final." No new project packages.
- Downloads are exactly these, from `storage.googleapis.com`: `pose_landmarker_lite.task` (5,777,746 bytes), `hand_landmarker.task` (7,819,105 bytes).
- "No real patient data"; sample data is never shown as real; no medical or compliance claims.
- Never write an accuracy figure that wasn't measured. Every figure on a slide has a source that I opened.
- Colours from the app; no purple, violet or indigo.
- One local commit per task on `gaurav`. Push when you say so.

---

### Task 1: Tracking files from the laptop (R-20)
**Create** `client/scripts/copy-wasm.mjs`, `client/public/models/` (two files). **Modify** `client/package.json`, `client/src/hooks/usePoseTracking.js`, `.gitignore`, `DEPENDENCIES.md`, `MODELS.md`.

- [ ] Save this plan as `docs/plans/phase-8-harden-rehearse.md`.
- [ ] Download the two files; check the byte sizes above; record size, SHA-256, source and licence (read from Google's model card, not from memory).
- [ ] `predev` and `prebuild` copy the WASM folder from `node_modules/@mediapipe/tasks-vision/wasm` to `client/public/wasm` (git-ignored), so its version always matches.
- [ ] Point the three addresses at `/wasm` and `/models/…`.
- [ ] Check: Chrome with every address except `127.0.0.1` blocked. The body and hand models load and run, and no outside request is made.
- [ ] Commit `feat: serve tracking files from the laptop`.

### Task 2: One command, closed to others (R-56)
**Create** `package.json` (root), `start-demo.cmd`, `server/localOnly.js` with `localOnly.test.js`. **Modify** `server/server.js`, `server/package.json`, `client/package.json`, `client/vite.config.js`, `README.md`.

**Produces:**
- `localOnly(req, res, next)`: passes `localhost`, `127.0.0.1`, `[::1]` with any port; anything else gets 403.
- `npm run demo`: builds the client, then starts the server. `npm run reset`: resets the sample patients.
- `start-demo.cmd`: double-click to run `npm run demo` and open `http://127.0.0.1:5000`.

- [ ] Failing test: `127.0.0.1:5000` and `localhost:5173` pass; `evil.example`, `localhost.evil.example`, `192.168.1.5:5000` and no host are refused.
- [ ] Server: serve `client/dist` when it exists; listen on `127.0.0.1`; remove `cors` with `npm uninstall`; a failed database connection no longer stops the server.
- [ ] Client: `dev` without `--host 0.0.0.0`; the proxy points at `127.0.0.1` (Node tries `::1` first for `localhost`).
- [ ] Check: the laptop's Wi-Fi address is refused; a foreign host name gets 403; no `Access-Control-Allow-Origin` header; with a wrong database address the app still opens with labelled sample data, and recovers when the database answers; `npm run dev` still works.
- [ ] README: replace the old two-terminal and shoulder-only text.
- [ ] Commit `feat: start the app with one command, on this laptop only`.

### Task 3: Recovery, and the checks I can run (R-57, part)
**Modify** `client/src/hooks/usePoseTracking.js`, `TEST-PLAN.md`, `BUGS.md`.

- [ ] A camera track that ends shows the camera problem screen. Check by firing the track's `ended` event with the pretend camera.
- [ ] Browser checks: camera blocked; page refreshed mid-session; database off; Stop mid-rep; limit passed (screen, voice request, no rep); pain 7; target above the limit refused by form and API.
- [ ] Fix only faults these find, each logged in `BUGS.md`.
- [ ] `TEST-PLAN.md`: results marked "pretend camera". Every real-camera cell stays empty.
- [ ] Add section 0b, **your 30-minute list** (below), with a place for each result.
- [ ] Commit `fix: recover when the camera is lost`.

### Task 4: Slides and video script (R-23, R-22 script)
**Create** `docs/slides/build_deck.py`, `docs/slides/RehabXR-pitch.pptx`. **Modify** `DEMO.md`.

`python-pptx` goes into a temporary environment in my scratch folder, not into the project. Approving this plan approves that install from PyPI.

About 8 slides, following the 5-minute pitch in `DEMO.md`:
1. Name and one sentence
2. The problem, with sourced figures
3. How it works (screenshot: arc on the body)
4. Live demo
5. What the therapist sees (screenshots: list, report, replay)
6. Safety and privacy
7. What we measured, and what we haven't
8. Business, next step, sources

- [ ] Research each figure and open its source page. A figure I can't verify is left out. Business points are labelled as a plan.
- [ ] Screenshots from the running app, sample patients only, labelled as sample.
- [ ] Speaker notes under every slide, with timings. No accuracy number: slide 7 says "not yet measured" until your readings exist.
- [ ] Export each slide to a picture with your installed PowerPoint and look at it: nothing cut off or overlapping.
- [ ] `DEMO.md`: a 90-second video shot list, the stage kit and reset steps brought up to date.
- [ ] Send you the `.pptx`. Commit `docs: add the pitch slides`.

### Task 5: Full run and documents
- [ ] From a clean clone in the scratch folder: install, then the one command works.
- [ ] The demo story twice in a row on a throwaway database, all outside addresses blocked, no errors.
- [ ] Update TRD, ARCHITECTURE, DEPENDENCIES, ROADMAP (only what is done), HANDOVER (Phase 7 is pushed), DECISIONS, DIFFS, BUGS (B-010 fixed), TEST-PLAN, DEMO.
- [ ] `npm test`, build, commit `docs: record phase 8`. Restart the programs I started.

## For you: the 30-minute list
| # | Do | Pass | Time |
|---|---|---|---|
| 1 | Restart the laptop, Wi-Fi off, double-click `start-demo.cmd`, one full session, save, report | Everything works, and you hear the voice | 7 min |
| 2 | TEST-PLAN rows 12, 14, 15: pain alert, replay, report as PDF | As written there | 5 min |
| 3 | Rows 16, 17: ten grips; flat-hand and fist ratio | 10 counted | 5 min |
| 4 | Raise arm forward at 45°, 90°, 135°, `?debug=1`, "Measure in 5 seconds", against a protractor app | Within 10° | 8 min |
| 5 | 10 good reps, then 2 past the limit | 10 counted, 2 warnings | 3 min |
| 6 | Ask someone "who needs you today?" on the therapist screen | Right answer within 5 s | 2 min |

Send me the numbers and I put the accuracy on slide 7. Then: record the video, copy it to a USB stick, rehearse five times with a timer, and tell me to tag `final-ready`.

## Gate
Two full demos in a row without touching the code. Only you can pass it, on stage conditions.

## Review focus: likely to go wrong, and where it is checked
1. A file still fetched from the internet, found only at the venue (Task 1 blocked-network check, your step 1).
2. The one command working here but not on another laptop (Task 5 clean clone).
3. A blank page because MongoDB was slow to start after a reboot (Task 2 check).
4. A slide claiming more than was measured (Task 4 rules).
5. The browser asking for camera permission on stage, because the address changed to port 5000 (DEMO.md: allow it beforehand).

## Not in this phase
New features, hosting online, login, WebXR. Recording the video, rehearsals and the physiotherapist review are yours.

## Working rhythm
Tasks run one after another. Nothing is needed from you until the 30-minute list.
