# ARCHITECTURE.md — as built

## Stack
```
Browser (React + Vite, :5173)  --/api proxy-->  Express (:5000)  -->  MongoDB
  MediaPipe (pose + hands, in browser)
  React Three Fiber (target rings)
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
    PoseTracker.jsx         camera, MediaPipe, positioning guide, reps, mock mode
    XRScene.jsx             3D target ring and reach ring
    TherapistDash.jsx       ROM chart, protocol form
    SessionSummary.jsx      end-of-session modal, save, +5° suggestion
  utils/
    angleMath.js            joint angle, rep state machine
    voiceCues.js            speech with cooldown and priority
    sessionSummary.js       per-session accuracy, errors, duration
    patient.js              demo patient and exercise ids
    utils.test.js           `npm test`
server/
  server.js                 Express app, Mongo connection, error handler
  routes/api.js             endpoints and validation
  models/Protocol.js, Session.js
```

## Component contracts
| Component | Props |
|---|---|
| `Navbar` | `mode`, `onModeChange(mode)` |
| `PoseTracker` | `onMetrics({angle, reps, maxAngle, formMessage})`, `onComplete({reps, maxAngle, accuracy, formErrors, durationSec, mock})`, `sessionKey`, `targetAngle`, `targetReps` |
| `XRScene` | `angle`, `targetAngle` |
| `TherapistDash` | `onProtocolChange({targetAngle, targetReps})` |

## DB schemas
**Protocol** (unique on `patientId` + `exercise`)
| Field | Type | Rule |
|---|---|---|
| patientId, exercise | String | required, trimmed |
| targetAngle | Number | 30–180 |
| targetReps | Number | 1–100 |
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
| createdAt | Date | automatic |

The PDF also lists `targetReps` on Session. It doesn't exist yet.

## API
| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/api/health` | | 200 ok, or 503 without DB |
| GET | `/api/protocol` | `?patientId&exercise` | `{ protocol }` (null if none) |
| POST | `/api/protocol` | `patientId, exercise, targetAngle, targetReps` | `{ protocol }` (upsert) |
| GET | `/api/sessions` | `?patientId[&exercise]` | `{ sessions }`, newest first, max 100 |
| POST | `/api/sessions` | `patientId, exercise, maxAngle, repsCompleted, accuracy, durationSec[, formErrors]` | 201 `{ session }` |

Data routes return 503 without a database, 400 on bad input. There is no authentication.

## Runtime downloads
MediaPipe WASM from `cdn.jsdelivr.net`, models from `storage.googleapis.com`. Camera mode needs internet (or a browser cache); mock mode doesn't use them.
