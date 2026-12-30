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

## Privacy logic
- Camera frames, images and audio are never stored, uploaded or logged. No analytics SDK.
- The API receives numeric session results, the plan, the therapist's notes and message, the patient's optional one-line comment and, **only when the patient ticks "Save movement replay"**, positions of 8 upper-body joints, each with the angle and the form mark the screen showed. No face or hand landmarks. Until the patient decides, positions stay in the browser's memory; leaving the finish screen drops them.
- The API and database stay on the laptop. No cloud services.
- No real patient data until authentication, consent and retention controls exist. Sample patients only. The "practice patients" a therapist can add are made-up people too: marked as sample, removable, and the form says not to enter real details.

## Safety logic
- Don't remove the prototype notice or add medical claims.
- Don't raise a patient's target automatically. +5° is a suggestion a person accepts.
- Don't remove camera-track cleanup (the camera must turn off), mock mode, or the sample-data fallback.
- Don't label sample data as live.
- Don't relax API validation or schema bounds (angle 30–180, reps 1–100).
- Never accept or suggest a target above the maximum safe angle. The patient screen must not change the plan.
- Don't describe the safe limit as protection from injury.

## Dependencies
- Nothing outside DEPENDENCIES.md without approval.
- No headset-only requirement: the app must work with a plain webcam.
- No new feature that needs the internet at the final.
- No `@latest` in new CDN URLs.

## Git
- No `git push --force`, `git reset --hard` or `git clean -fd` without explicit approval (see ROLLBACK.md).
- No direct commits to `main` for features; use a branch and a pull request.
- No whole-file rewrite when an edit will do.
