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
    PatientList.jsx         the therapist's list, sorted by who needs attention
    TherapistDash.jsx       one patient: alerts, key numbers, chart, plan form, history
    HistoryTable.jsx        every session of one patient, with "Play"
    ReachChart.jsx          best reach, target and limit; used by the page and the report
    Report.jsx              one A4 page to print or save as PDF
    ReplayView.jsx          plays one session as a moving skeleton
    Demonstration.jsx       the male or female figure beside the camera picture
    AddPatient.jsx          the practice patient form
    PainScale.jsx           pain 0 to 10
    TodayScreen.jsx         what to do today, before the camera starts
    FinishScreen.jsx        result, advice, save or don't save
    MoveFigure.jsx          the movement as a drawing
  hooks/
    usePoseTracking.js      camera, body or hand model, one reading per camera frame
  utils/
    exercises.js            the exercise table and plan rules (the server imports it too)
    exerciseSession.js      rep, form, lean and safe-limit rules for one session
    redFlags.js             who needs attention, and why
    patientRows.js          order and wording of the patient list
    patientProgress.js      what the patient reads about their progress
    demoPose.js, humanRig.js  where the demonstration's arms point, and turning its bones
    progress.js             the key numbers on a patient's page
    report.js               what the report and the chart show
    replay.js               records, checks and reads movement replays (the server imports it too)
    handGrip.js             how open a hand and each finger is, which hand, where the target curve goes
    drawHand.js             the cyan hand, fingertips and ticks on the camera
    mockHand.js             the pretend hand (mock mode and drawings)
    rangeCheck.js           three comfortable reaches before the exercise
    sampleReplay.js         a made-up movement for sample sessions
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
  server.js                 serves the built app and the API, connects to the database
  localOnly.js              refuses any host name but this laptop's
  routes/api.js             endpoints and validation
  seed.js                   `npm run seed` (from the root: `npm run reset`): reset the sample patients
  models/Change.js, Patient.js, Protocol.js, Replay.js, Session.js
```

## Component contracts
| Component | Props |
|---|---|
| `Navbar` | `mode`, `onModeChange(mode)` |
| `PoseTracker` | `onComplete(summary)`, `onBack`, `sessionKey`, `plan`, `best`, `startInMock`, `rangeFirst` |
| `ArcOverlay` | `arcRef` ({arc, video, value, reps, tone, plan, best, fix, seenAt} or null) |
| `PatientList` | `people` ({patients, connected}), `onOpen(patientId)` |
| `TherapistDash` | `patient`, `connected`, `onBack`, `onPatientChanged(patient)`, `onRemoved(patientId)` |
| `PlanTab` | `patient`, `connected`, `sessions`, `onPatientChanged(patient)` |
| `AlertReview` | `patient`, `flags`, `upTo`, `connected`, `onPatientChanged(patient)` |
| `Tabs` | `label`, `tabs` ([id, name]), `chosen`, `onChoose(id)`; panels are `panel-<id>` |
| `MyProgress` | `sessions` (null while loading), `exercises` (plans), `onBack` |
| `TodayScreen` | `patient`, `plan`, `best`, `progress`, `today` (from `todayState`), `days`, `picked`, `carriedPain`, `onPick(exercise)`, `onStart(mock, painBefore, rangeFirst)`, `onSkip(pain)` (a promise), `onProgress` |
| `FinishScreen` | `summary` (with `frames`), `painBefore`, `saveState` (`replay`: saving, saved, failed or undefined), `suggestion`, `next` (plan or null), `onSave(painAfter, keepReplay, comment)`, `onRetryReplay`, `onDone`, `onRestart`, `onNext(painAfter, exercise)` |
| `HistoryTable` | `sessions`, `caption`, `onPlay(session, buttonId)` (without it, no replay column), `comments` (show the patient's) |
| `Report` | `patient`, `connected`, `sessions`, `plan` (saved, or null), `exercise`, `side`, `onBack` |
| `ReplayView` | `session`, `name`, `onBack` |
| `BodyOutline` | `plan`, `good` (in place), `aspect` |
| `CompareView` | `sessions` (at least one comparable pair), `name`, `onBack` |
| `PainScale` | `legend`, `value`, `onChange(score)`, `disabled` |

## DB schemas
**Protocol** (unique on `patientId` + `exercise`)
| Field | Type | Rule |
|---|---|---|
| patientId, exercise | String | required, trimmed |
| targetAngle | Number | 30–180 |
| targetReps | Number | 1–100 |
| side | String | `left` or `right` |
| maxSafeAngle | Number | at least the target, within the exercise range |
| holdSec | Number | whole, 0–10; sessions carry a copy |
| updatedAt | Date | automatic |

**Session** (index `patientId`, `exercise`, `createdAt` desc)
| Field | Type | Rule |
|---|---|---|
| patientId, exercise | String | required, trimmed |
| maxAngle | Number | 0–180 |
| repsCompleted | Number | 0–1000 |
| accuracy | Number | 0–100; none for hand grip |
| durationSec | Number | 0–86400 |
| formErrors | Number | 0–10000, default 0 |
| side, targetAngle, targetReps, maxSafeAngle | | copy of the plan; optional |
| overLimitCount, endedEarly | Number, Boolean | optional |
| startingRange | Number | best of the range check; optional |
| painBefore, painAfter | Number | whole, 0–10; optional |
| skipped | Boolean | "Not today": only patientId, exercise, painBefore are stored; the movement numbers above are required for every other record |
| createdAt | Date | automatic |

Records saved before Phase 2 lack the optional fields and still load.

**Patient:** `patientId` (unique), `name`, `age`, `condition`, `sample`, and optional `notes`, `notesAt`, `message` (≤ 300), `messageAt`, `programme` (`order` exercise ids, `days` 0–6 with 0 Sunday, `paused`, `resumedAt`), `review` (`upTo`, `note` ≤ 200, `at`). A record without `programme` means the exercise saved last, every day.

**Change:** `patientId`, `kind` (`plan`, `order`, `days`, `paused`), `exercise` (for a plan), `before`, `after`, `createdAt`.

Sessions may also carry `comment` (≤ 200), and `sample: true`, set only by the reset command.

**Replay:** `sessionId` (unique), `frames` (see TRD section 5). The reset command deletes the replays of the sample patients' sessions.

## API
| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/api/health` | | 200 ok, or 503 without DB |
| GET | `/api/patients` | | `{ patients }`, each `programme` sent as `{ exercises: [plan], days, paused, resumedAt? }` |
| POST | `/api/patients` | `name, age, condition` | 201 `{ patient }` (a practice patient) |
| DELETE | `/api/patients/:id` | | practice patients only; 403 otherwise |
| PUT | `/api/patients/:id/notes` | `notes` | `{ patient }` |
| PUT | `/api/patients/:id/message` | `message` | `{ patient }` |
| PUT | `/api/patients/:id/programme` | `order, days, paused` | `{ patient }`; 400 for an exercise without a saved plan |
| POST | `/api/patients/:id/review` | `upTo[, note]` | `{ patient }` |
| GET | `/api/patients/:id/changes` | | `{ changes }`, newest first, max 50 |
| GET | `/api/protocol` | `?patientId&exercise` | `{ protocol }` (null if none) |
| POST | `/api/protocol` | `patientId, exercise, targetAngle, targetReps[, side, maxSafeAngle]` | `{ protocol, patient }` (upsert, and adds the exercise to the programme); 400 if the target is above the limit |
| GET | `/api/sessions` | `?patientId[&exercise]` | `{ sessions }`, newest first, max 100, each with `hasReplay` |
| POST | `/api/sessions` | `patientId, exercise, maxAngle, repsCompleted, accuracy, durationSec[, formErrors, comment]` | 201 `{ session }` |
| GET | `/api/sessions/:id/replay` | | `{ replay }`, or 404 |
| POST | `/api/sessions/:id/replay` | `frames` (max 1 MB) | 201 `{ saved: true }`; 404 without the session; a second one is ignored |

Data routes return 503 without a database, 400 on bad input, 413 when the body is too large. There is no authentication.

## How it runs
Nothing is downloaded while running. `npm run demo` (or `start-demo.cmd`) builds the client and starts one Node process on `127.0.0.1:5000` that serves both the app and the API. The models are in `client/public/models/`; `client/scripts/copy-wasm.mjs` copies the tracking engine into `client/public/wasm/` before each build. With the database away, the app still opens with sample data and keeps trying to connect. `npm run dev` in `client/` serves the app on `127.0.0.1:5173` and passes `/api` to port 5000.
