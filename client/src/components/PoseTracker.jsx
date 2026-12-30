import { useEffect, useRef, useState } from "react";
import { cancelVoiceCues, setPositioningAlertActive, speakCue } from "../utils/voiceCues.js";
import { createExerciseSession, finishExerciseSession, stepExerciseSession } from "../utils/exerciseSession.js";
import { EXERCISES, exerciseReading } from "../utils/exercises.js";
import { mockFrame } from "../utils/mockFrame.js";
import { addSample, createStats } from "../utils/trackingStats.js";
import { createPublisher } from "../utils/publisher.js";
import { armArc, createArcSmoother } from "../utils/overlayMath.js";
import ArcOverlay from "./ArcOverlay.jsx";
import { armMetrics, torsoTilt } from "../utils/poseMetrics.js";
import { blockingKey, createPositionTracker, guidanceFor, stabilizePosition } from "../utils/positionGuide.js";
import DebugPanel from "./DebugPanel.jsx";
import usePoseTracking from "../hooks/usePoseTracking.js";

const SKELETON_VISIBILITY_THRESHOLD = 0.2;
const DEBUG = new URLSearchParams(window.location.search).get("debug") === "1";
// 2D is correct when side-on; "?method=3d" compares MediaPipe's estimated depth.
const METHOD = new URLSearchParams(window.location.search).get("method") === "3d" ? "3d" : "2d";
const MOCK_LEAD_IN_MS = 3000; // stands still first, as a patient would
const MOCK_REP_MS = 6000;
const UPPER_BODY_CONNECTIONS = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [23, 24], [24, 12],
];
function isVisible(point, threshold = SKELETON_VISIBILITY_THRESHOLD) {
  return Boolean(point && (point.visibility ?? 0) >= threshold);
}

function drawPose(canvas, { landmarks, mock }, over) {
  const context = canvas.getContext("2d");
  if (!context) return;
  // Thin and quiet, so the arc stands out.
  context.lineWidth = Math.max(2, canvas.width / 320);
  context.strokeStyle = over ? "#ef4444" : "rgba(255, 255, 255, 0.6)";
  context.fillStyle = "rgba(255, 255, 255, 0.8)";
  const toCanvas = (point) => ({
    x: point.x * canvas.width,
    y: point.y * canvas.height,
  });
  for (const [startIndex, endIndex] of UPPER_BODY_CONNECTIONS) {
    const start = landmarks[startIndex];
    const end = landmarks[endIndex];
    if (!isVisible(start, SKELETON_VISIBILITY_THRESHOLD) || !isVisible(end, SKELETON_VISIBILITY_THRESHOLD)) continue;
    const from = toCanvas(start);
    const to = toCanvas(end);
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
  }
  for (const index of [11, 12, 13, 14, 15, 16, 23, 24]) {
    const landmark = landmarks[index];
    if (!isVisible(landmark, SKELETON_VISIBILITY_THRESHOLD)) continue;
    const point = toCanvas(landmark);
    context.beginPath();
    context.arc(point.x, point.y, context.lineWidth * 1.7, 0, Math.PI * 2);
    context.fill();
    context.stroke();
  }
  // The pretend patient has no picture behind it, so give it a head.
  if (mock) {
    const nose = toCanvas(landmarks[0]);
    context.beginPath();
    context.arc(nose.x, nose.y, canvas.height * 0.06, 0, Math.PI * 2);
    context.stroke();
  }
}

function clearCanvas(canvas) {
  const context = canvas?.getContext("2d");
  if (context) context.clearRect(0, 0, canvas.width, canvas.height);
}

function prepareCanvas(canvas, { width, height }) {
  if (!canvas || !width || !height) return false;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  clearCanvas(canvas);
  return true;
}

const EMPTY_VIEW = { angle: 0, reps: 0, maxAngle: 0, formMessage: "Start the camera or try mock mode to begin.", tone: "normal" };

export default function PoseTracker({ onComplete, sessionKey = 0, plan }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  engineRef.current ??= createExerciseSession(plan);
  const planRef = useRef(plan);
  const mockRef = useRef(false);
  const overRef = useRef(false);
  const statsRef = useRef({ stats: createStats(), width: 0, height: 0, delegate: null, raw: null, smoothed: null });
  const onCompleteRef = useRef(onComplete);
  const publisherRef = useRef(null);
  const [view, setView] = useState(EMPTY_VIEW);
  publisherRef.current ??= createPublisher(setView);
  const arcRef = useRef(null);
  const smootherRef = useRef(null);
  smootherRef.current ??= createArcSmoother();
  const positionTrackerRef = useRef(createPositionTracker());
  const positionStatusRef = useRef(null);
  const positionBannerDimTimerRef = useRef(null);
  const handleFrameRef = useRef(null);
  handleFrameRef.current = handleFrame;
  const [mockMode, setMockMode] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [partlyVisible, setPartlyVisible] = useState(false);
  const [positionStatus, setPositionStatus] = useState(null);
  const [positionBannerDimmed, setPositionBannerDimmed] = useState(false);
  const [overMessage, setOverMessage] = useState("");
  const [aspect, setAspect] = useState(4 / 3);
  const planKey = [plan.exercise, plan.side, plan.targetAngle, plan.targetReps, plan.maxSafeAngle].join("|");

  const tracking = usePoseTracking({ videoRef, enabled: !mockMode && cameraEnabled, onFrame: handleFrame });
  let cameraStatus = cameraEnabled ? tracking.status : "off";
  if (mockMode) cameraStatus = "mock";
  const cameraError = mockMode || !cameraEnabled ? "" : tracking.error;
  const trackerStatus = {
    mock: "Mock mode active",
    loading: "Requesting camera access",
    error: "Camera unavailable",
    off: "Start the camera or try mock mode to begin.",
    ready: partlyVisible
      ? "Pose partly visible · follow the positioning guide"
      : "Camera connected · stand back so your upper body is visible",
  }[cameraStatus];

  function updatePositionBanner(key) {
    if (!key || positionStatusRef.current?.key === key) return;
    const status = { key, ...guidanceFor(key, planRef.current.side) };
    positionStatusRef.current = status;
    setPositionStatus(status);
    setPositionBannerDimmed(false);
    setPositioningAlertActive(key !== "perfect");
    window.clearTimeout(positionBannerDimTimerRef.current);

    if (key === "perfect") {
      speakCue(status.text, { priority: "positioning" });
      positionBannerDimTimerRef.current = window.setTimeout(() => {
        if (positionStatusRef.current?.key === "perfect") setPositionBannerDimmed(true);
      }, 2000);
    } else {
      speakCue(status.text, { priority: key === "not_visible" ? "critical" : "positioning" });
    }
  }

  // Sends one engine step to the screen, the voice and, at the end, the summary.
  // Ends the session now, keeping the finished reps. A second press does nothing.
  function stopSession() {
    const engine = engineRef.current;
    if (engine.summary) return;
    const summary = finishExerciseSession(engine, performance.now(), { early: true });
    showOverWarning("");
    cancelVoiceCues();
    onCompleteRef.current?.({ ...summary, mock: mockRef.current });
  }

  function showOverWarning(message) {
    overRef.current = Boolean(message);
    setOverMessage(message);
  }

  function publishStep(step, now) {
    showOverWarning(step.tone === "over" ? step.message : "");
    publisherRef.current({
      angle: step.value,
      reps: step.reps,
      maxAngle: step.maxAngle,
      formMessage: step.message,
      tone: step.tone,
    }, now);
    if (step.finishedNow) onCompleteRef.current?.({ ...engineRef.current.summary, mock: mockRef.current });
    if (step.cue) speakCue(step.cue, { priority: step.tone === "over" ? "safety" : "coaching" });
  }

  // Keeps the rep count on screen while nothing is being measured.
  function publishIdle(formMessage) {
    showOverWarning("");
    const { counter, stats } = engineRef.current;
    publisherRef.current(
      { angle: 0, reps: counter.reps, maxAngle: stats.maxAngle, formMessage, tone: "normal" },
      performance.now(),
    );
  }

  function measure(frame) {
    const { exercise, side } = planRef.current;
    if (DEBUG) {
      statsRef.current.angles = {
        flat: armMetrics(frame, side, "2d"),
        depth: armMetrics(frame, side, "3d"),
      };
    }
    // Standing wrong gives wrong angles, so nothing is shown, counted or saved.
    const blocked = blockingKey(positionTrackerRef.current);
    if (blocked) arcRef.current = null;
    if (blocked === "settling") return;
    if (blocked) {
      setPartlyVisible(false);
      publishIdle(guidanceFor(blocked, side).text);
      return;
    }
    const pose = armMetrics(frame, side, METHOD);
    const now = performance.now();
    const step = pose && stepExerciseSession(engineRef.current, { ...pose, tilt: torsoTilt(frame, side) }, now);
    setPartlyVisible(!step);
    if (!step) return;
    statsRef.current.raw = exerciseReading(exercise, pose)?.value;
    statsRef.current.smoothed = step.value;
    publishStep(step, now);
    const arc = armArc(frame, planRef.current);
    if (arc) {
      arcRef.current = {
        arc: smootherRef.current(arc, now),
        video: { width: frame.width, height: frame.height },
        value: step.value,
        tone: step.tone,
        plan: planRef.current,
        seenAt: now,
      };
    }
  }

  function handleFrame(frame) {
    const { landmarks, width, height, now, startedAt, captureTime } = frame;
    const canvas = canvasRef.current;
    const positionTracker = positionTrackerRef.current;
    // The box takes the camera's own shape, so no part of the picture is cut off.
    if (width && height) setAspect(width / height);
    const { stand, needsWrist } = EXERCISES[planRef.current.exercise];
    const position = stabilizePosition(frame, planRef.current.side, now, positionTracker, stand, needsWrist);
    if (position.changed) updatePositionBanner(position.key);
    if (landmarks) measure(frame);
    else if (overRef.current) showOverWarning("");
    if (prepareCanvas(canvas, frame) && landmarks) drawPose(canvas, frame, overRef.current);
    if (frame.mock) return;
    statsRef.current.width = width;
    statsRef.current.height = height;
    const finishedAt = performance.now();
    // Camera capture to drawing done; null when the browser gives no capture time.
    const latencyMs = captureTime === null ? null : finishedAt - captureTime;
    addSample(statsRef.current.stats, { now: finishedAt, processMs: finishedAt - startedAt, latencyMs });
  }

  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { mockRef.current = mockMode; }, [mockMode]);
  // A new exercise session: asked for, plan changed, or switched between mock and camera,
  // so pretend movement is never mixed into a real result. Camera off and on keeps it.
  useEffect(() => {
    planRef.current = plan;
    engineRef.current = createExerciseSession(plan);
    arcRef.current = null;
    smootherRef.current = createArcSmoother();
    publisherRef.current = createPublisher(setView);
    setView(EMPTY_VIEW);
  }, [sessionKey, planKey, mockMode]);
  useEffect(() => {
    positionTrackerRef.current = createPositionTracker();
    positionStatusRef.current = null;
    setPositionStatus(null);
  }, [plan.exercise, plan.side]);
  useEffect(() => {
    if (tracking.delegate) statsRef.current = { ...statsRef.current, stats: createStats(), delegate: tracking.delegate };
  }, [tracking.delegate]);
  useEffect(() => {
    if (cameraStatus === "ready") return;
    clearCanvas(canvasRef.current);
    positionTrackerRef.current = createPositionTracker();
    positionStatusRef.current = null;
    setPositionStatus(null);
    setPositionBannerDimmed(false);
    setPartlyVisible(false);
    window.clearTimeout(positionBannerDimTimerRef.current);
    setPositioningAlertActive(false);
    cancelVoiceCues();
    publisherRef.current = createPublisher(setView);
    arcRef.current = null;
    publishIdle(mockMode ? "" : EMPTY_VIEW.formMessage);
  }, [cameraStatus, mockMode]);

  useEffect(() => () => {
    window.clearTimeout(positionBannerDimTimerRef.current);
    setPositioningAlertActive(false);
    cancelVoiceCues();
  }, []);

  useEffect(() => {
    if (!mockMode) return undefined;
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const { plan: current, summary } = engineRef.current;
      if (summary) return;
      const rest = EXERCISES[current.exercise].rest - 15;
      // Peaks between the target and the safe limit, so pretend movement never warns.
      const peak = current.targetAngle + Math.min(8, (current.maxSafeAngle - current.targetAngle) / 2);
      const now = performance.now();
      const moving = Math.max(0, now - startedAt - MOCK_LEAD_IN_MS);
      const value = rest + ((peak - rest) * (1 - Math.cos((2 * Math.PI * moving) / MOCK_REP_MS))) / 2;
      handleFrameRef.current({ ...mockFrame(current, value), now });
    }, 33);
    return () => {
      window.clearInterval(timer);
      cancelVoiceCues();
    };
  }, [mockMode]);

  return (
    <div className="pose-tracker">
      <div className={`camera-frame ${mockMode ? "mock-frame" : ""}`} style={{ "--camera-aspect": aspect }}>
        <video
          ref={videoRef}
          className={`camera-video ${mockMode ? "camera-video-hidden" : ""}`}
          autoPlay
          playsInline
          muted
          aria-label="Live webcam feed"
        />
        <canvas
          ref={canvasRef}
          className="pose-canvas"
          aria-hidden="true"
        />
        <ArcOverlay arcRef={arcRef} />
        <div className="hud">
          {(cameraStatus === "ready" || cameraStatus === "mock") && <div className="hud-angle">{Math.round(view.angle)}°</div>}
          <div className="hud-reps">{view.reps} of {plan.targetReps} reps</div>
        </div>
        {cameraStatus !== "ready" && !mockMode && <div className="camera-placeholder"><span className="camera-icon">◎</span><span>Camera preview appears here</span></div>}
        {(cameraStatus === "ready" || cameraStatus === "mock") && positionStatus && (
          <div className={`position-banner ${positionStatus.tone} ${positionBannerDimmed ? "dimmed" : ""}`} role="status" aria-live="polite">
            {positionStatus.text}
          </div>
        )}
        {overMessage && <div className="over-limit" role="alert">{overMessage}</div>}
        {(cameraStatus === "ready" || cameraStatus === "mock") && (
          <button type="button" className="stop-button" onClick={stopSession}>Stop</button>
        )}
        <div className="camera-status">
          <span className="status-dot" />
          {cameraStatus === "mock" ? "MOCK MODE" : cameraStatus === "ready" ? "CAMERA ON" : cameraStatus === "loading" ? "CAMERA LOADING" : "CAMERA OFF"}
        </div>
      </div>
      <p className={`cue-text ${view.tone}`}>{view.formMessage}</p>
      {cameraError && !mockMode && <p className="camera-error" role="alert">{cameraError}</p>}
      <div className="tracker-controls">
        <span className="tracker-status">{trackerStatus}{mockMode && ` · Goal ${plan.targetAngle}° / ${plan.targetReps} reps`}</span>
        <div className="tracker-actions">
          <button
            className={`mock-toggle ${mockMode ? "selected" : ""}`}
            type="button"
            onClick={() => {
              if (mockMode) setCameraEnabled(true);
              setMockMode(!mockMode);
            }}
          >
            {mockMode ? "Use camera" : "Try mock mode"}
          </button>
          {!mockMode && (
            <button
              className="mock-toggle camera-action-button"
              type="button"
              onClick={() => {
                if (cameraStatus === "ready" || cameraStatus === "loading") setCameraEnabled(false);
                else if (cameraStatus === "error") tracking.restart();
                else setCameraEnabled(true);
              }}
            >
              {cameraStatus === "ready" || cameraStatus === "loading"
                ? "Turn off camera"
                : cameraStatus === "error"
                  ? "Retry camera"
                  : "Start camera"}
            </button>
          )}
        </div>
      </div>
      {DEBUG && <DebugPanel statsRef={statsRef} />}
    </div>
  );
}
