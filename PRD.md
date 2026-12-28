# RehabXR — Product & Technical Requirements

## Product requirements

**Goal:** Demonstrate accessible, no-headset upper-limb rehabilitation through webcam-based movement feedback and a therapist-configurable exercise.

**Users**
- **Patient:** Starts a shoulder-flexion exercise, follows a floating target, and receives live movement and repetition feedback.
- **Therapist:** Reviews ROM progress and sets the target angle and repetition count for a patient's exercise.

**Hackathon MVP scope**
1. Offer patient and therapist views with one-click navigation.
2. Request webcam access and display pose tracking; offer a mock-data mode when a camera is absent or permission is denied.
3. Estimate shoulder flexion and count controlled repetitions; communicate progress with visual and optional speech cues.
4. Show a Three.js floating target whose position responds to the live shoulder angle.
5. Plot ROM history and allow the therapist to save target angle and repetition goals.
6. Persist protocols and completed sessions through an Express/MongoDB API; preserve a useful sample-data dashboard when the API is offline.

**Success criteria:** A developer can start both apps locally; a patient can complete a mock exercise without a camera; the dashboard visibly plots week-over-week improvement from 75° to 120° and can submit a protocol when the API/database are available.

**Out of scope:** Medical diagnosis, clinical-grade measurement guarantees, patient accounts/authentication, production deployment, and headset-dependent immersive AR.

## Technical requirements

| Area | Decision |
|---|---|
| Client | React + Vite, JavaScript ES modules, Tailwind CSS |
| Pose | `@mediapipe/tasks-vision` Pose Landmarker in browser; webcam frames stay client-side |
| 3D | Three.js with React Three Fiber; scene is usable on a normal monitor without a headset |
| Charts | Recharts; local sample series is the offline/empty-data fallback |
| API | Node.js + Express, JSON REST endpoints, CORS enabled |
| Persistence | Mongoose models in MongoDB; `MONGO_URI` supplied via local environment |
| Validation | Validate API payloads and numeric bounds; report unavailable database with HTTP 503 |

### Data contracts

- **Protocol:** `{ patientId, exercise, targetAngle, targetReps, updatedAt }`
- **Session:** `{ patientId, exercise, maxAngle, repsCompleted, accuracy, durationSec, createdAt }`
- **Protocol write:** `{ patientId, exercise, targetAngle, targetReps }`
- **Session write:** `{ patientId, exercise, maxAngle, repsCompleted, accuracy, durationSec }`

### Privacy and safety

Video is processed in the browser and is not uploaded by this starter. Do not use prototype measurements to direct unsupervised treatment. Add authentication, consent, retention controls, and clinical validation before handling real patient data.
