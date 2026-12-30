# FLOW.md — how data moves

**Auth:** none. Every request is anonymous and `patientId` is hardcoded to `demo-patient`, exercise `shoulder-flexion`.

## Today (as built)
```mermaid
flowchart LR
  Cam[Webcam] --> MP[MediaPipe in browser]
  MP --> PT[PoseTracker: angle + reps]
  PT -->|onMetrics| App[App state]
  App --> XR[XRScene]
  PT --> Voice[Voice cues]
  TD[TherapistDash] -->|POST protocol| API[Express]
  API --> DB[(MongoDB)]
  DB --> API
  API -->|GET protocol + sessions| TD
  TD -->|onProtocolChange| App
```

Also: `App` loads the protocol on start, and the session summary posts to `POST /api/sessions` (mock sessions are not saved).

## The loop
```mermaid
sequenceDiagram
  participant T as Therapist
  participant API
  participant P as Patient browser
  T->>API: POST /api/protocol
  P->>API: GET /api/protocol (on load)
  API-->>P: targetAngle, targetReps
  P->>P: track, count reps (video stays here)
  P->>API: POST /api/sessions (numbers only)
  T->>API: GET /api/sessions
  API-->>T: ROM history
```

## Client state
| State | Lives in | Lost on |
|---|---|---|
| `mode`, `metrics`, `protocol` | `App.jsx` | page reload |
| camera, models, rep counter | `PoseTracker.jsx` refs | switching to the dashboard |
| chart data, form | `TherapistDash.jsx` | switching to patient view |
