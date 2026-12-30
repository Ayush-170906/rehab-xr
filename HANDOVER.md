# HANDOVER.md — start here in a new chat

Rewrite "Now" after every approved change. Keep it short.

## Now (2026-12-30)
- **Code:** branch `gaurav` (`c9461fc`), not merged into `main`: core loop (goal, session end, summary, save, chart), +5° suggestion, goal validation, elbow rule, angle smoothing.
- **Verified:** 5 unit tests, client build, mock run in browser, session save and suggestion (mock temporarily treated as real), API validation.
- **Not verified:** real camera tracking (world-landmark angles, elbow rule), voice cues, phone layout.
- **Reported by the owner:** camera mode works but is laggy or wrong (B-011).
- **Plan:** new PRD, TRD, UIUX, TEST-PLAN, DEMO and a phased ROADMAP written on 2026-12-30.
- **Next:** Phase 0 (submit Round 1, merge the branch), then Phase 1, starting with R-27.
- **Deadline:** Round 1 is 30 Dec 2026; the final is 17–18 Jan 2027.

## Open questions
- Exact Round 1 submission format and time.
- Round 2 dates.
- Can a physiotherapist review the safety thresholds (PRD section 8)?
- Confirm the accuracy definition (DECISIONS D-101) and the "Proposed" product decisions.

## Sources
- What to build: [PRD.md](PRD.md), [TRD.md](TRD.md), [UIUX.md](UIUX.md)
- Original spec: "RehabXR — PRD, TRD, UI_UX & 2-Person Roadmap.pdf" (not in the repo). PRD.md wins where they differ.

## Paste into a new chat
> Read AGENTS.md and HANDOVER.md. Do task R-__ from ROADMAP.md only.
