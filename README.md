# RehabXR

RehabXR is a no-headset upper-limb physiotherapy prototype for the Realms 2.0 XR Hackathon (MED-01). A patient uses a webcam (or a built-in mock mode) to track shoulder movement and interact with a floating 3D target. Therapists can review range-of-motion (ROM) progress and configure exercise goals.

> **Prototype notice:** Webcam pose estimates and the sample ROM series are for demonstration only. They are not medical advice or a substitute for clinical assessment.

## Stack

- **Client:** React, Vite, Tailwind CSS, MediaPipe Tasks Vision, Three.js / React Three Fiber, Recharts
- **API:** Node.js, Express, Mongoose, MongoDB

## Local setup

Requirements: Node.js 20.19+ and npm. MongoDB is optional for the read-only sample-data demo, but required to persist protocols and sessions.

1. Install dependencies:

   ```powershell
   cd client
   npm install
   cd ..\server
   npm install
   ```

2. Configure MongoDB (skip this step to try the client with sample data):

   ```powershell
   cd server
   Copy-Item .env.example .env
   # Edit .env and set MONGO_URI to your MongoDB connection string.
   ```

To load the three sample patients into a local MongoDB (and to reset them later), first configure `MONGO_URI` in `server/.env`:

   ```powershell
   cd server
   npm run seed
   ```

3. Run the API in one terminal:

   ```powershell
   cd server
   npm run dev
   ```

4. Run the client in a second terminal:

   ```powershell
   cd client
   npm run dev
   ```

   Open the Vite URL printed in the terminal (normally `http://localhost:5173`). With MongoDB unset, API reads use clearly labeled sample data and writes are unavailable. Camera access requires localhost or HTTPS and browser permission. MediaPipe downloads its model and WASM assets on first use.

### Exact commands from the repository root

```powershell
# Terminal 1
cd server
npm run dev

# Terminal 2
cd client
npm run dev
```

For production builds, run `npm run build` in `client/`; start the API with `npm start` in `server/`.

## Team branch workflow

Keep work isolated by feature so four contributors can work in parallel:

1. Start from the shared integration branch and create a focused branch, e.g. `feature/pose-tracking`, `feature/xr-scene`, `feature/therapist-dashboard`, or `feature/api`.
2. Keep commits small and avoid formatting unrelated files. Agree on component props and API payloads before changing shared interfaces.
3. Push your branch and open a pull request into the integration branch. Request one teammate review and include test/build results.
4. Rebase or merge the latest integration branch into your feature branch before merging. Resolve conflicts in the owning feature branch, not directly on the shared branch.
5. Merge only after the client build and API checks pass; use the default branch for stable demos.

## Project layout

- `client/src/components/` — patient navigation, pose tracking, target scene, therapist dashboard
- `client/src/utils/` — angle calculation, rep state machine, speech cues
- `server/models/` and `server/routes/` — persistence schemas and REST API

## API

- `GET /api/health` — API and MongoDB status
- `GET /api/protocol?patientId=sample-ramesh&exercise=shoulder-flexion`
- `POST /api/protocol` — upsert a patient's exercise protocol
- `GET /api/sessions?patientId=sample-ramesh&exercise=shoulder-flexion`
- `POST /api/sessions` — save a completed session

Without MongoDB, GET routes serve the three sample patients, their sample plans and histories; responses identify sample mode and the UI labels it. Writes return 503 until MongoDB is connected. The API binds only to `127.0.0.1`; browser requests are allowed only from `CLIENT_URL` (default `http://localhost:5173`).
