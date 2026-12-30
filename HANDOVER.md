# HANDOVER.md — start here in a new chat

Rewrite "Now" after every approved change. Keep it short.

## Now (2026-12-30)
- **Code:** branch `gaurav`. Phase 6 is pushed. Phase 7 commits are local, not pushed. `main` is still `ee40e2c`.
- **Built in Phase 7:** "Open and close hand" (fourth exercise, in percent), optional range check before any exercise. WebXR dropped.
- **Added by owner-approved scope override:** responsive UI polish, accessible loading/empty/error states, local SEO assets, privacy/terms dialogs, and loopback/CORS/rate-limit/input hardening. MongoDB-free GET routes now return labeled sample data.
- **Verified this change:** 203 client tests, production build, no-DB API/CORS/header checks, mock-mode and 404 browser checks, one H1 per view, and no horizontal overflow at 375, 768, 1366 and 1920 px. No browser runtime/page errors.
- **Verified:** 202 tests, build, API checks and both stories on a throwaway database with a fake camera and fake hand points; the real hand model loads and runs; report PDFs one page; 1366, 1920 and 768 wide. The real database was not changed.
- **Real camera (owner, 2026-12-30, before Phase 4):** raise arm forward twice and elbow bend once, 8 of 8 reps each.
- **Not verified:** Phase 4 to 7 screens with a real camera, including any real hand; measured speed and accuracy; the 5-second test with another person.
- **Next:** TEST-PLAN.md section 0 rows 12 to 19, then Phase 8 (offline files, one start command, full test plan and rehearsal). No further features.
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
