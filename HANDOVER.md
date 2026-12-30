# HANDOVER.md — start here in a new chat

Rewrite "Now" after every approved change. Keep it short.

## Now (2026-12-30)
- **Code:** branch `feat/core-loop` (`c9461fc`), not merged into `main`: core loop (goal, session end, summary, save, chart), +5° suggestion, goal validation, elbow rule, angle smoothing.
- **Verified:** 5 unit tests, client build, mock run in browser, session save and suggestion (mock temporarily treated as real), API validation.
- **Not verified:** real camera tracking (world-landmark angles, elbow rule), voice cues, phone layout.
- **Next:** R-14 (target over the camera feed), R-18 (deploy with HTTPS), R-15 (WebXR).
- **Deadline:** Round 1 is 30 Dec 2026.

## Open questions
- Which developer is Dev A and which is Dev B?
- What must be submitted for Round 1?
- Confirm the accuracy definition (DECISIONS D-101).

## Sources
- Repo scope: [PRD.md](PRD.md) (narrower, puts headset AR out of scope)
- Full spec: "RehabXR — PRD, TRD, UI_UX & 2-Person Roadmap.pdf" (not in the repo; add it if the team agrees)

## Paste into a new chat
> Read AGENTS.md and HANDOVER.md. I am Dev _. Do task R-__ from ROADMAP.md only.
