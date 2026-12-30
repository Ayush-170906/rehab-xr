# RehabXR

RehabXR is a no-headset arm and hand physiotherapy prototype for the Realms 2.0 XR Hackathon (MED-01). A webcam draws the target on the patient's own body, counts repetitions and warns at a safe limit. A therapist sets the plan, sees who needs attention, prints a report and replays a movement.

> **Prototype notice:** Webcam measurements and the sample patients are for demonstration only. They are not medical advice or a substitute for clinical assessment.

## Stack

- **Client:** React, Vite, Tailwind CSS, MediaPipe Tasks Vision, Three.js / React Three Fiber, Recharts
- **API:** Node.js, Express, Mongoose, MongoDB

## Run it

Needs Node.js 20.19 or newer and MongoDB on this computer (without MongoDB the app opens with labelled sample data).

Once, with internet:

```powershell
npm --prefix client ci
```

```powershell
npm --prefix server ci
```

```powershell
npm run reset
```

Then, with or without internet, double-click `start-demo.cmd`, or:

```powershell
npm run demo
```

Open `http://127.0.0.1:5000`. The app answers this computer only. `npm run reset` puts the three sample patients back to their starting history; starting the app never resets them.

A database elsewhere on this computer can be named in `server/.env` (`MONGO_URI`, see `server/.env.example`).

### While developing

```powershell
npm --prefix server run dev
```

```powershell
npm --prefix client run dev
```

Open `http://127.0.0.1:5173`. Tests: `npm test`.

## Team branch workflow

Keep work isolated by feature so four contributors can work in parallel:

1. Start from the shared integration branch and create a focused branch, e.g. `feature/pose-tracking`, `feature/xr-scene`, `feature/therapist-dashboard`, or `feature/api`.
2. Keep commits small and avoid formatting unrelated files. Agree on component props and API payloads before changing shared interfaces.
3. Push your branch and open a pull request into the integration branch. Request one teammate review and include test/build results.
4. Rebase or merge the latest integration branch into your feature branch before merging. Resolve conflicts in the owning feature branch, not directly on the shared branch.
5. Merge only after the client build and API checks pass; use the default branch for stable demos.

## Project layout

- `client/src/components/` – patient and therapist screens
- `client/src/utils/` – angles, rep counting, safety and alert rules, with tests
- `client/public/models/` – the body and hand tracking models (Apache-2.0, see DEPENDENCIES.md)
- `client/public/avatars/` – the male and female demonstration figures (Microsoft Rocketbox, MIT)
- `server/` – API, database models and the sample-patient reset

No login: keep it on the laptop, with sample people only. Design notes are in [PRD.md](PRD.md) and [ARCHITECTURE.md](ARCHITECTURE.md).
