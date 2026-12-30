# BUGS.md — ledger

"Reproduced" = seen running. "Code reading" = found in the source, not yet reproduced.

## Open
| ID | Sev | Bug | Where | Evidence | Fix |
|---|---|---|---|---|---|
| B-011 | High | Camera mode is laggy or gives wrong readings | `PoseTracker.jsx` | Reported by the owner: lag, wrong angle, missed reps, while facing the camera | Phase 1 fixes built, awaiting a camera check |
| B-024 | Low | A session stopped with no reps and saved raises "Best reach 0°, … below the last 3 sessions" | `redFlags.js` | Reproduced with a pretend camera | Not changed: it is the existing range rule |
| B-025 | Low | A report with 10 long lines of therapist notes runs onto a second page | `Report.jsx` | Measured with the print rules applied | Not changed |
| B-010 | High before real data | No login: anyone using this laptop can read everything. Since Phase 8 the app answers only this laptop and no other website can read it | `server/` | Code reading | Login and consent before real patients |

## Fixed
| ID | Fix | Commit |
|---|---|---|
| B-021 | An unplugged camera left a frozen picture and "Camera on"; now a message with "Try again" and mock mode | Phase 8 |
| B-022 | A build while `npm run dev` ran crashed the dev server (it watched the copied engine files) | Phase 8 |
| B-023 | The API quit when the database didn't answer; in one process that would have been a blank page | Phase 8 |
| B-016 | Elbow reading flicker counted as bad form (19 errors in one real session); bad form must now last 300 ms | Phase 4 |
| B-017 | Default elbow safe limit (135°) warned on a natural full bend; now target + 30° | Phase 4 |
| B-020 | A request over the size limit answered 500 "Internal server error"; now 413 | Phase 6 |
| B-018 | The +5° rule counted sessions done at an older, easier target, and could suggest more on a bad day | Phase 5 |
| B-019 | A session stopped with 0 reps couldn't be saved, so a bad day left no trace | Phase 5 |
| B-012 | Patient summary has no button that changes the plan; suggestion stays under the limit | Phase 2 |
| B-013 | Safety cues skip the gap between cues | Phase 2 |
| B-014 | Camera off and on keeps the session | Phase 2 |
| B-015 | Switching between mock and camera starts a new session, so mock results can't be saved as real | Phase 2 |
| B-001 | Angles from `worldLandmarks` (not yet checked with a real camera) | c9461fc |
| B-002 | Session summary posts to `/api/sessions` | c9461fc |
| B-003 | Protocol loads on start | c9461fc |
| B-004 | Goal reaches the patient only after a valid save | c9461fc |
| B-005 | Elbow under 160° pauses rep credit (not yet checked with a real camera) | c9461fc |
| B-006 | Best reach is per session | c9461fc |
| B-007 | Trend text computed from the data | c9461fc |
| B-008 | WASM pinned to 0.10.35 | c9461fc |
| B-009 | `exercise` must be a string | c9461fc |

## AI hallucinations
Log invented packages, APIs or claims here so they aren't repeated.
| Date | Model | What it invented | Caught by |
|---|---|---|---|
| | | | |
