# DECISIONS.md — why, not just what

Add an entry when picking a library or pattern: what, why, what was rejected.

## Inherited (reasons taken from the PDF spec)
| ID | Decision | Why |
|---|---|---|
| D-001 | React + Vite | Fast iteration, team familiarity |
| D-002 | MediaPipe Tasks Vision in the browser | No video leaves the device; no server streaming delay |
| D-003 | Three.js via React Three Fiber | 3D targets with a path to WebXR |
| D-004 | Web Speech API | Voice guidance with no dependency |
| D-005 | Express + MongoDB | Small JSON API for protocols and session logs |
| D-006 | Recharts | Ready-made responsive charts |

## Inherited, reason not recorded (ask the author)
| ID | What |
|---|---|
| D-050 | A second model (HandLandmarker) runs next to pose tracking. It is not in the PDF and costs frame rate |
| D-051 | Protocol and sessions use query parameters, not `/:id` as in the PDF. Code and README agree; keep them |

## Made now
| ID | Date | Decision | Why |
|---|---|---|---|
| D-060 | 2026-12-30 | `AGENTS.md` holds the AI rules; `CLAUDE.md` imports it | One copy for Claude, Codex and Antigravity |
| D-061 | 2026-12-30 | Branch from `main`, pull request back into `main` | README mentions an integration branch, but none exists |

## Accuracy (proposed, both devs to confirm)
| ID | Decision | Why |
|---|---|---|
| D-101 | `accuracy` = share of active-movement frames (arm above 30°) with the elbow at 160° or straighter. `formErrors` = separate bent-elbow episodes | Simple, explainable, testable (`utils/sessionSummary.js`) |
| D-102 | Mock sessions are never saved | Fake data must not appear on the patient's chart |
