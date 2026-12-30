# BUGS.md — ledger

"Reproduced" = seen running. "Code reading" = found in the source, not yet reproduced.

## Open
| ID | Sev | Bug | Where | Evidence | Fix |
|---|---|---|---|---|---|
| B-011 | High | Camera mode is laggy or gives wrong readings | `PoseTracker.jsx` | Reported by the owner: lag, wrong angle, missed reps, while facing the camera | Phase 1 fixes built, awaiting a camera check |
| B-012 | Med | The patient's summary has a button that raises the target | `SessionSummary.jsx` | Code reading | R-49 |
| B-013 | Med | A safety voice cue is dropped if any cue played in the last 2.5 seconds | `voiceCues.js` `speakCue` | Code reading | R-36 |
| B-014 | Low | Turning the camera off mid-session resets the rep count but keeps the session's best reach and accuracy | `PoseTracker.jsx` | Code reading | Reset both together |
| B-010 | High before real data | No authentication; CORS allows any origin | `server/` | Code reading | Before real patients |

## Fixed
| ID | Fix | Commit |
|---|---|---|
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
