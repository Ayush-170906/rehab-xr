# HANDOVER.md — start here in a new chat

Rewrite "Now" after every approved change. Keep it short.

## Now (2026-12-30)
- **Code:** Phase 10 is merged into `gaurav` (from `dashboards`), local and not pushed. The version before Phase 10 is `3ac6170`. `main` is still `ee40e2c`.
- **Built:** everything through Phase 9, then several exercises with days and pause, therapist tabs, today's list with pain carried over, reviewed alerts, change history, message, comment, My progress, phone-size screens.
- **Verified:** 237 client and 9 server tests; browser checks with a pretend camera at 360, 375, 768 and 1366 px, and with the database off.
- **Real camera (owner, 2026-12-30):** two exercises in a row passed (rows 25, 26); before Phase 4, raise arm forward twice and elbow bend once, 8 of 8 reps each.
- **Six exercises:** "Arm backwards" and "Thumb to fingertips" are merged into `gaurav`. The owner reports both work with a real camera (rows 27 to 29, no numbers).
- **Merged:** hold at the top, body outline and before-and-after replay are in `gaurav`. 278 tests pass; the owner reports the hold and the outline work with a real camera (rows 34 to 37, no numbers).
- **Eight exercises:** "Hand to mouth" and "Shoulder shrug" are merged into `gaurav`. 270 tests pass; the owner reports both work with a real camera (rows 30 to 33, no numbers).
- **Not verified:** a real phone; a real PDF of the new report line; accuracy figures; Wi-Fi off; start after a restart.
- **Next (owner):** push `gaurav`, restart the app. Still open from before: TEST-PLAN rows 23, 24 and section 0b, the video, five rehearsals, `git tag final-ready`.
- **After merging:** `npm run reset` loads the new sample plans, and deletes any sessions recorded for the three sample patients.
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
