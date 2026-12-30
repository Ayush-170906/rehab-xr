# HANDOVER.md — start here in a new chat

Rewrite "Now" after every approved change. Keep it short.

## Now (2026-12-30)
- **Code:** branch `gaurav`. Phase 1 commits (`6beb4f9` onward) are local, not pushed. `main` is still `ee40e2c`.
- **Built in Phase 1:** developer panel, hand model removed, tracking hook, one pose per camera frame, fewer page updates, One Euro smoothing, arm choice, side-on guide.
- **Verified:** 31 tests, build, and the camera code path with a fake camera and fake pose model.
- **Not verified:** anything with a real camera: speed, delay, angle error, real reps, the position limits.
- **Next:** camera checks in [docs/plans/phase-1-tracking.md](docs/plans/phase-1-tracking.md), then push.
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
