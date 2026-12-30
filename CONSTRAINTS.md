# CONSTRAINTS.md — never do these

Only a team member can lift a rule, explicitly, for one change. Log it in DECISIONS.md.
These are instructions, not enforcement: check every diff.

## Files never to edit
| Path | Why |
|---|---|
| `server/.env` and any real secret file | Secrets. Never read aloud, print or commit |
| `client/package-lock.json`, `server/package-lock.json` | Change only through `npm` for an approved dependency |
| `node_modules/`, `client/dist/` | Generated |
| `.git/` | Use git commands |

## Ownership (ask before crossing)
- **Dev A:** `PoseTracker.jsx`, `XRScene.jsx`, `utils/angleMath.js`, `utils/voiceCues.js`
- **Dev B:** `server/`, `App.jsx`, `Navbar.jsx`, `TherapistDash.jsx`, session summary modal

## Privacy logic
- Camera frames, images, audio and raw landmarks never leave the device. No upload, no logging, no analytics SDK.
- Only numeric session metrics and the protocol go to the API.
- No real patient data until authentication, consent and retention controls exist. The demo uses `demo-patient`.

## Safety logic
- Don't remove the prototype notice or add medical claims.
- Don't raise a patient's target automatically. +5° is a suggestion a person accepts.
- Don't remove camera-track cleanup (the camera must turn off), mock mode, or the sample-data fallback.
- Don't label sample data as live.
- Don't relax API validation or schema bounds (angle 30–180, reps 1–100).

## Dependencies
- Nothing outside DEPENDENCIES.md without approval.
- No headset-only requirement: the app must work with a plain webcam.
- No `@latest` in new CDN URLs.

## Git
- No `git push --force`, `git reset --hard` or `git clean -fd` without explicit approval (see ROLLBACK.md).
- No direct commits to `main` for features; use a branch and a pull request.
- No whole-file rewrite when an edit will do.
