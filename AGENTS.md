# AGENTS.md — rules for every AI assistant (Claude, Codex, Antigravity)

RehabXR: webcam-based AR arm-exercise coach and therapist dashboard, a prototype (Realms 2.0, MED-01).
This file is the single source of AI instructions. `CLAUDE.md` only imports it.

## Read first, in this order
1. [HANDOVER.md](HANDOVER.md): where things stand
2. [CONSTRAINTS.md](CONSTRAINTS.md): what you must never touch
3. [ROADMAP.md](ROADMAP.md): pick exactly one task
4. For what to build: [PRD.md](PRD.md), [TRD.md](TRD.md), [UIUX.md](UIUX.md)
5. As needed: [TEST-PLAN.md](TEST-PLAN.md), [ARCHITECTURE.md](ARCHITECTURE.md), [FLOW.md](FLOW.md), [MENTAL-MODEL.md](MENTAL-MODEL.md), [BUGS.md](BUGS.md)

## Work rules
1. One roadmap task per prompt and per pull request. Note other problems in BUGS.md; don't fix them in passing.
2. One person builds most of this. Work on the current phase in ROADMAP.md; don't start a later phase while its gate is open, unless the user says so.
3. Read the file and every caller before changing it. Never invent an API, package, file or result.
4. Smallest change that fully works. Edit, don't rewrite whole files.
5. Change a data contract (payload, schema, component props) only if both sides change in the same pull request and ARCHITECTURE.md is updated.
6. Prove it with [CHECKLIST.md](CHECKLIST.md) before asking for approval. Say what you did not test.
7. Commit, push or merge only when the user asks.
8. After an approved change, update HANDOVER.md, DIFFS.md and ROADMAP.md, plus BUGS.md, DECISIONS.md, DEPENDENCIES.md and MODELS.md where they apply.

## Stack
React 18 + Vite 6 (client), Node + Express 4 + Mongoose 9 (server), MongoDB, MediaPipe Tasks Vision, Three.js via React Three Fiber, Recharts. Exact list: [DEPENDENCIES.md](DEPENDENCIES.md).

## Code conventions
- JavaScript ES modules. No TypeScript.
- Function components and hooks. Components `PascalCase.jsx`, utilities `camelCase.js`.
- 2-space indent, double quotes, semicolons, trailing commas in multiline lists.
- Pure logic (angles, rep counting, scoring) goes in `client/src/utils/`, not inside components.
- Client calls the API with relative `/api/...` URLs (Vite proxies to port 5000).
- Validate every API payload in `server/routes/api.js`, including its type.

## Styling
- Follow [UIUX.md](UIUX.md): calm, clinical, professional. **No purple, violet or indigo.**
- Hand-written classes in `client/src/styles.css`. Tailwind is installed, but components don't use utility classes; follow the existing pattern.
- Until R-42 adds the colour variables, match the existing colours. After it, use only the variables.
- Status is never shown by colour alone: pair it with text, shape or voice.
- Keep existing `aria-*` labels and `role="status"` live regions.

## Wording
This is a prototype, not a medical device. Never write copy claiming diagnosis, clinical accuracy or compliance that hasn't been verified.

## Skills
See [SKILLS.md](SKILLS.md).
