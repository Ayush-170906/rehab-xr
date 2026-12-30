# ARCHITECTURE.md — as built

## Stack
```
Browser (React + Vite, :5173)  --/api proxy-->  Express (:5000)  -->  MongoDB
  MediaPipe pose (in browser)
  React Three Fiber (arc over the video)
  Web Speech API (voice cues)
```

## Layout
```
client/src/
  main.jsx                  entry
  App.jsx                   mode switch; holds metrics and protocol state
  styles.css                all styling
  components/
    Navbar.jsx              Patient / Therapist toggle
    PoseTracker.jsx         drawing, position banner, reps, session, mock mode
    DebugPanel.jsx          tracking numbers, only with ?debug=1
    ArcOverlay.jsx          arc, target ring, safe limit and ghost arm over the video
    TherapistDash.jsx       ROM chart, protocol form
    TodayScreen.jsx         what to do today, before the camera starts
    FinishScreen.jsx        result, advice, save or don't save
    MoveFigure.jsx          the movement as a drawing
  hooks/
    usePoseTracking.js      camera, pose model, one pose per camera frame
  utils/
    exercises.js            the exercise table and plan rules (the server imports it too)
    exerciseSession.js      rep, form, lean and safe-limit rules for one session
    suggestion.js           when to suggest a higher target
    overlayMath.js          where the arc is on the body and on screen
    ghost.js, personalBest.js, mockFrame.js (the pretend patient)
    poseMetrics.js          arm, elbow and trunk angles of the chosen arm (2D, or 3D with ?method=3d)
    positionGuide.js        where to stand; what blocks measuring
    oneEuro.js              smoothing
    publisher.js            limits page updates
    trackingStats.js        speed numbers
    angleMath.js            joint angle, rep state machine
    voiceCues.js            speech with cooldown and priority
    sessionSummary.js       per-session accuracy, errors, duration
    patient.js              default exercise and the remembered patient
    api.js                  fetching, with the sample patients when there is no API
    sampleData.js           the three sample patients
    colours.js, advice.js, cameraProblem.js
    *.test.js               `npm test`
server/
  server.js                 Express app, Mongo connection, error handler
  routes/api.js             endpoints and validation
  seed.js                   `npm run seed`: reset the sample patients
  models/Patient.js, Protocol.js, Session.js
```

## Component contracts
| Component | Props |
|---|---|
| `Navbar` | `mode`, `onModeChange(mode)` |
| `PoseTracker` | `onComplete(summary)`, `onBack`, `sessionKey`, `plan`, `best`, `startInMock` |
| `ArcOverlay` | `arcRef` ({arc, video, value, reps, tone, plan, best, fix, seenAt} or null) |
| `TherapistDash` | `patient`, `connected`, `onPlanSaved(plan)` |
| `TodayScreen` | `patient`, `plan`, `best`, `onStart(mock)` |
| `FinishScreen` | `summary`, `saveState`, `suggestion`, `onSave`, `onDone`, `onRestart` |

## DB schemas
**Protocol** (unique on `patientId` + `exercise`)
| Field | Type | Rule |
|---|---|---|
| patientId, exercise | String | required, trimmed |
| targetAngle | Number | 30–180 |
| targetReps | Number | 1–100 |
| side | String | `left` or `right` |
| maxSafeAngle | Number | at least the target, within the exercise range |
| updatedAt | Date | automatic |

**Session** (index `patientId`, `exercise`, `createdAt` desc)
| Field | Type | Rule |
|---|---|---|
| patientId, exercise | String | required, trimmed |
| maxAngle | Number | 0–180 |
| repsCompleted | Number | 0–1000 |
| accuracy | Number | 0–100 |
| durationSec | Number | 0–86400 |
| formErrors | Number | 0–10000, default 0 |
| side, targetAngle, targetReps, maxSafeAngle | | copy of the plan; optional |
| overLimitCount, endedEarly | Number, Boolean | optional |
| painBefore, painAfter | Number | whole, 0–10; optional |
| skipped | Boolean | "Not today": only patientId, exercise, painBefore are stored; the movement numbers above are required for every other record |
| createdAt | Date | automatic |

Records saved before Phase 2 lack the optional fields and still load.

**Patient:** `patientId` (unique), `name`, `age`, `condition`, `sample`. Sessions may carry `sample: true`, set only by the reset command.

## API
| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/api/health` | | 200 ok, or 503 without DB |
| GET | `/api/patients` | | `{ patients }` |
| GET | `/api/protocol/active` | `?patientId` | the most recently saved plan, with defaults filled in |
| GET | `/api/protocol` | `?patientId&exercise` | `{ protocol }` (null if none) |
| POST | `/api/protocol` | `patientId, exercise, targetAngle, targetReps[, side, maxSafeAngle]` | `{ protocol }` (upsert); 400 if the target is above the limit |
| GET | `/api/sessions` | `?patientId[&exercise]` | `{ sessions }`, newest first, max 100 |
| POST | `/api/sessions` | `patientId, exercise, maxAngle, repsCompleted, accuracy, durationSec[, formErrors]` | 201 `{ session }` |

Data routes return 503 without a database, 400 on bad input. There is no authentication.

## Runtime downloads
MediaPipe WASM from `cdn.jsdelivr.net`, models from `storage.googleapis.com`. Camera mode needs internet (or a browser cache); mock mode doesn't use them.
