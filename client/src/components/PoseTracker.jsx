import { useEffect, useRef, useState } from "react";
import { createRepCounter, jointAngle, shoulderFlexion, updateRepCounter } from "../utils/angleMath.js";
import { cancelVoiceCues, setPositioningAlertActive, speakCue } from "../utils/voiceCues.js";
import { createSession, recordFrame, summarize } from "../utils/sessionSummary.js";
import { addSample, createStats } from "../utils/trackingStats.js";
import { createPublisher } from "../utils/publisher.js";
import { createOneEuro } from "../utils/oneEuro.js";
import DebugPanel from "./DebugPanel.jsx";
import usePoseTracking from "../hooks/usePoseTracking.js";

const VISIBILITY_THRESHOLD = 0.45;
const SKELETON_VISIBILITY_THRESHOLD = 0.2;
const SHOULDER_VISIBILITY_THRESHOLD = 0.35;
const SHOULDER_WIDTH_MIN = 0.13;
const SHOULDER_WIDTH_MAX = 0.4;
const DEBUG = new URLSearchParams(window.location.search).get("debug") === "1";
const POSITION_EMA_ALPHA = 0.15;
const POSITION_SETTLE_MS = 1000;
const SHOULDERS_MISSING_MS = 1200;
const ELBOW_BEND_LIMIT = 160;
const UPPER_BODY_CONNECTIONS = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [23, 24], [24, 12],
];
const POSITION_GUIDANCE = {
  not_visible: { text: "You are not in the camera area.", tone: "red" },
  too_close: { text: "You are too close — move a little bit back.", tone: "red" },
  too_far: { text: "You are too far — move a little bit closer.", tone: "amber" },
  center: { text: "Center yourself in the frame so your full arm is visible.", tone: "amber" },
  perfect: { text: "Perfect! Start your exercise.", tone: "green" },
};

function isVisible(point, threshold = VISIBILITY_THRESHOLD) {
  return Boolean(point && (point.visibility ?? 0) >= threshold);
}

function createPositionTracker() {
  return {
    activeKey: null,
    candidateKey: null,
    candidateSince: null,
    shouldersMissingSince: null,
    shoulderWidthEma: null,
    shoulderCenterEma: null,
  };
}

function classifyPosition(width, centerX, currentKey) {
  const tooFarThreshold = currentKey === "too_far" ? SHOULDER_WIDTH_MIN + 0.03 : SHOULDER_WIDTH_MIN - 0.03;
  const tooCloseThreshold = currentKey === "too_close" ? SHOULDER_WIDTH_MAX - 0.03 : SHOULDER_WIDTH_MAX + 0.03;
  if (width < tooFarThreshold) return "too_far";
  if (width > tooCloseThreshold) return "too_close";

  const centerMin = currentKey === "center" ? 0.25 : 0.2;
  const centerMax = currentKey === "center" ? 0.75 : 0.8;
  if (centerX <= centerMin || centerX >= centerMax) return "center";
  return "perfect";
}

function stabilizePosition(landmarks, now, tracker) {
  const leftShoulder = landmarks?.[11];
  const rightShoulder = landmarks?.[12];
  const leftVisible = isVisible(leftShoulder, SHOULDER_VISIBILITY_THRESHOLD);
  const rightVisible = isVisible(rightShoulder, SHOULDER_VISIBILITY_THRESHOLD);
  let nextKey;
  let candidateSince = now;

  if (!leftVisible && !rightVisible) {
    if (tracker.shouldersMissingSince === null) tracker.shouldersMissingSince = now;
    tracker.candidateKey = null;
    tracker.candidateSince = null;
    if (now - tracker.shouldersMissingSince < SHOULDERS_MISSING_MS) {
      return { changed: false, key: tracker.activeKey };
    }
    nextKey = "not_visible";
    candidateSince = tracker.shouldersMissingSince;
  } else {
    tracker.shouldersMissingSince = null;
    if (!leftVisible || !rightVisible) {
      nextKey = "center";
    } else {
      const shoulderWidth = Math.hypot(
        rightShoulder.x - leftShoulder.x,
        rightShoulder.y - leftShoulder.y,
      );
      const shoulderCenterX = (leftShoulder.x + rightShoulder.x) / 2;
      if (!Number.isFinite(shoulderWidth) || !Number.isFinite(shoulderCenterX)) {
        return { changed: false, key: tracker.activeKey };
      }

      tracker.shoulderWidthEma = tracker.shoulderWidthEma === null
        ? shoulderWidth
        : POSITION_EMA_ALPHA * shoulderWidth + (1 - POSITION_EMA_ALPHA) * tracker.shoulderWidthEma;
      tracker.shoulderCenterEma = tracker.shoulderCenterEma === null
        ? shoulderCenterX
        : POSITION_EMA_ALPHA * shoulderCenterX + (1 - POSITION_EMA_ALPHA) * tracker.shoulderCenterEma;
      nextKey = classifyPosition(tracker.shoulderWidthEma, tracker.shoulderCenterEma, tracker.activeKey);
    }
  }

  if (nextKey === tracker.activeKey) {
    tracker.candidateKey = null;
    tracker.candidateSince = null;
    return { changed: false, key: tracker.activeKey };
  }

  if (tracker.candidateKey !== nextKey) {
    tracker.candidateKey = nextKey;
    tracker.candidateSince = candidateSince;
  }
  if (now - tracker.candidateSince < POSITION_SETTLE_MS) return { changed: false, key: tracker.activeKey };

  tracker.activeKey = nextKey;
  tracker.candidateKey = null;
  tracker.candidateSince = null;
  return { changed: true, key: nextKey };
}

function getPoseMetrics(landmarks, side) {
  const indexes = side === "left" ? { shoulder: 11, elbow: 13, wrist: 15, hip: 23 } : { shoulder: 12, elbow: 14, wrist: 16, hip: 24 };
  const shoulder = landmarks[indexes.shoulder];
  const elbow = landmarks[indexes.elbow];
  const wrist = landmarks[indexes.wrist];
  const hip = landmarks[indexes.hip];
  if ([shoulder, elbow, hip].some((point) => !point || point.visibility < VISIBILITY_THRESHOLD)) return null;
  const elbowAngle = wrist?.visibility >= VISIBILITY_THRESHOLD ? jointAngle(shoulder, elbow, wrist) : null;
  return { angle: shoulderFlexion(hip, shoulder, elbow), elbowAngle, points: { shoulder, elbow, wrist, hip } };
}

function drawPose(canvas, video, landmarks, tone) {
  if (!canvas || !video?.videoWidth || !landmarks) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.lineWidth = Math.max(3, canvas.width / 220);
  const color = tone === "green" ? "#35ed9b" : tone === "red" ? "#ff4d5e" : "#ffb547";
  context.strokeStyle = color;
  context.fillStyle = "#ffffff";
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
}

function clearCanvas(canvas) {
  const context = canvas?.getContext("2d");
  if (context) context.clearRect(0, 0, canvas.width, canvas.height);
}

function prepareCanvas(canvas, video) {
  if (!canvas || !video?.videoWidth || !video?.videoHeight) return false;
  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }
  clearCanvas(canvas);
  return true;
}

export default function PoseTracker({
  onMetrics, onComplete, angleRef, sessionKey = 0, targetAngle = 120, targetReps = 8,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const counterRef = useRef(createRepCounter({ targetAngle }));
  const sessionRef = useRef(createSession());
  const filtersRef = useRef({ angle: createOneEuro(), elbow: createOneEuro() });
  const statsRef = useRef({ stats: createStats(), width: 0, height: 0, delegate: null, raw: null, smoothed: null });
  const onMetricsRef = useRef(onMetrics);
  const onCompleteRef = useRef(onComplete);
  const targetRepsRef = useRef(targetReps);
  const publisherRef = useRef(null);
  publisherRef.current ??= createPublisher((metrics) => onMetricsRef.current?.(metrics));
  const positionTrackerRef = useRef(createPositionTracker());
  const positionStatusRef = useRef(null);
  const positionBannerDimTimerRef = useRef(null);
  const [mockMode, setMockMode] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [partlyVisible, setPartlyVisible] = useState(false);
  const [positionStatus, setPositionStatus] = useState(null);
  const [positionBannerDimmed, setPositionBannerDimmed] = useState(false);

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
    const status = { key, ...POSITION_GUIDANCE[key] };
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

  function measure(world) {
    const left = getPoseMetrics(world, "left");
    const right = getPoseMetrics(world, "right");
    const pose = [left, right].filter(Boolean).sort((a, b) => b.angle - a.angle)[0];
    const activeKey = positionTrackerRef.current.activeKey;
    if (!Number.isFinite(pose?.angle)) {
      if (activeKey && activeKey !== "not_visible") setPartlyVisible(true);
      return;
    }
    setPartlyVisible(false);
    const session = sessionRef.current;
    const now = performance.now();
    const smoothed = filtersRef.current.angle(pose.angle, now);
    const elbow = pose.elbowAngle === null ? null : filtersRef.current.elbow(pose.elbowAngle, now);
    statsRef.current.raw = pose.angle;
    statsRef.current.smoothed = smoothed;
    const elbowBent = elbow !== null && elbow < ELBOW_BEND_LIMIT;
    const bentNow = recordFrame(session, { angle: smoothed, elbowBent, now: Date.now() });
    let repCompleted = false;
    if (!session.finished && !bentNow) {
      const counted = updateRepCounter(counterRef.current, smoothed);
      counterRef.current = counted.state;
      repCompleted = counted.repCompleted;
      if (repCompleted && counted.state.reps >= targetRepsRef.current) {
        session.finished = true;
        onCompleteRef.current?.({ ...summarize(session, counted.state.reps, Date.now()), mock: false });
      }
    }
    let formMessage = "Raise your arm toward the target";
    if (session.finished) formMessage = "Session complete — well done!";
    else if (bentNow) formMessage = "Keep your elbow straight — rep paused";
    else if (repCompleted) formMessage = "Rep completed — nice work!";
    if (angleRef) angleRef.current = smoothed;
    publisherRef.current({
      angle: smoothed,
      reps: counterRef.current.reps,
      maxAngle: session.maxAngle,
      formMessage,
    }, now);
    if (repCompleted) speakCue("Rep completed");
    else if (bentNow) speakCue("Keep your elbow straight");
  }

  function handleFrame({ landmarks, world, width, height, now, startedAt, captureTime }) {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const positionTracker = positionTrackerRef.current;
    const position = stabilizePosition(landmarks, now, positionTracker);
    if (position.changed) updatePositionBanner(position.key);
    if (prepareCanvas(canvas, video) && landmarks) {
      let tone = "amber";
      if (positionTracker.activeKey === "perfect") tone = "green";
      else if (positionTracker.activeKey === "too_close" || positionTracker.activeKey === "not_visible") tone = "red";
      drawPose(canvas, video, landmarks, tone);
    }
    if (world) measure(world);
    statsRef.current.width = width;
    statsRef.current.height = height;
    const finishedAt = performance.now();
    // Camera capture to drawing done; null when the browser gives no capture time.
    const latencyMs = captureTime === null ? null : finishedAt - captureTime;
    addSample(statsRef.current.stats, { now: finishedAt, processMs: finishedAt - startedAt, latencyMs });
  }

  useEffect(() => { onMetricsRef.current = onMetrics; }, [onMetrics]);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { targetRepsRef.current = targetReps; }, [targetReps]);
  useEffect(() => {
    if (tracking.delegate) statsRef.current = { ...statsRef.current, stats: createStats(), delegate: tracking.delegate };
  }, [tracking.delegate]);
  useEffect(() => {
    sessionRef.current = createSession();
    filtersRef.current = { angle: createOneEuro(), elbow: createOneEuro() };
    counterRef.current = createRepCounter({ targetAngle });
  }, [sessionKey]);
  useEffect(() => {
    counterRef.current = createRepCounter({ targetAngle });
  }, [targetAngle]);

  useEffect(() => {
    if (cameraStatus === "ready") return;
    filtersRef.current = { angle: createOneEuro(), elbow: createOneEuro() };
    clearCanvas(canvasRef.current);
    positionTrackerRef.current = createPositionTracker();
    positionStatusRef.current = null;
    setPositionStatus(null);
    setPositionBannerDimmed(false);
    setPartlyVisible(false);
    counterRef.current = createRepCounter({ targetAngle });
    window.clearTimeout(positionBannerDimTimerRef.current);
    setPositioningAlertActive(false);
    cancelVoiceCues();
    publisherRef.current = createPublisher((metrics) => onMetricsRef.current?.(metrics));
    if (angleRef) angleRef.current = 0;

    if (!mockMode) {
      onMetricsRef.current?.({
        angle: 0,
        reps: 0,
        maxAngle: 0,
        formMessage: "Start the camera or try mock mode to begin.",
      });
    }
  }, [cameraStatus, mockMode, targetAngle]);

  useEffect(() => () => {
    window.clearTimeout(positionBannerDimTimerRef.current);
    setPositioningAlertActive(false);
    cancelVoiceCues();
  }, []);

  useEffect(() => {
    if (!mockMode) return undefined;
    const counter = createRepCounter({ targetAngle });
    sessionRef.current = createSession();
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      const peakAngle = Math.min(180, Math.max(75, targetAngle + 8));
      const angle = 20 + (peakAngle - 20) * ((1 - Math.cos((elapsed % 8) * (Math.PI / 4))) / 2);
      const session = sessionRef.current;
      if (session.finished) return;
      recordFrame(session, { angle, elbowBent: false, now: Date.now() });
      const counted = updateRepCounter(counterRef.current, angle);
      counterRef.current = counted.state;
      if (counted.repCompleted && counted.state.reps >= targetRepsRef.current) {
        session.finished = true;
        onCompleteRef.current?.({ ...summarize(session, counted.state.reps, Date.now()), mock: true });
      }
      let formMessage = "Mock movement · follow the ring";
      if (session.finished) formMessage = "Mock session complete";
      else if (counted.repCompleted) formMessage = "Rep completed — nice work!";
      if (angleRef) angleRef.current = angle;
      onMetricsRef.current?.({
        angle,
        reps: counted.state.reps,
        maxAngle: session.maxAngle,
        formMessage,
      });
      if (counted.repCompleted) speakCue("Rep completed");
    }, 140);
    counterRef.current = counter;
    return () => {
      window.clearInterval(timer);
      cancelVoiceCues();
    };
  }, [mockMode, targetAngle]);

  return (
    <div className="pose-tracker">
      <div className={`camera-frame ${mockMode ? "mock-frame" : ""}`}>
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
          className={`pose-canvas ${mockMode ? "camera-video-hidden" : ""}`}
          aria-hidden="true"
        />
        {mockMode && (
          <div className="mock-visual" aria-label="Mock pose tracking preview">
            <div className="mock-head" />
            <div className="mock-body" />
            <div className="mock-arm" />
            <span className="mock-label">MOCK POSE PREVIEW</span>
          </div>
        )}
        {cameraStatus !== "ready" && !mockMode && <div className="camera-placeholder"><span className="camera-icon">◎</span><span>Camera preview appears here</span></div>}
        {cameraStatus === "ready" && !mockMode && positionStatus && (
          <div className={`position-banner ${positionStatus.tone} ${positionBannerDimmed ? "dimmed" : ""}`} role="status" aria-live="polite">
            {positionStatus.text}
          </div>
        )}
        <div className="camera-status">
          <span className="status-dot" />
          {cameraStatus === "mock" ? "MOCK MODE" : cameraStatus === "ready" ? "CAMERA ON" : cameraStatus === "loading" ? "CAMERA LOADING" : "CAMERA OFF"}
        </div>
      </div>
      {cameraError && !mockMode && <p className="camera-error" role="alert">{cameraError}</p>}
      <div className="tracker-controls">
        <span className="tracker-status">{trackerStatus}{mockMode && ` · Goal ${targetAngle}° / ${targetReps} reps`}</span>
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
