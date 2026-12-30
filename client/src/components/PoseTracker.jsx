import { useCallback, useEffect, useRef, useState } from "react";
import { FilesetResolver, HandLandmarker, PoseLandmarker } from "@mediapipe/tasks-vision";
import { createRepCounter, jointAngle, shoulderFlexion, updateRepCounter } from "../utils/angleMath.js";
import { cancelVoiceCues, setPositioningAlertActive, speakCue } from "../utils/voiceCues.js";
import { createSession, recordFrame, summarize } from "../utils/sessionSummary.js";
import { addSample, createStats } from "../utils/trackingStats.js";
import DebugPanel from "./DebugPanel.jsx";

const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const HAND_MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const VISIBILITY_THRESHOLD = 0.45;
const SKELETON_VISIBILITY_THRESHOLD = 0.2;
const SHOULDER_VISIBILITY_THRESHOLD = 0.35;
const SHOULDER_WIDTH_MIN = 0.13;
const SHOULDER_WIDTH_MAX = 0.4;
const DEBUG = new URLSearchParams(window.location.search).get("debug") === "1";
const POSITION_EMA_ALPHA = 0.15;
const POSITION_SETTLE_MS = 1000;
const SHOULDERS_MISSING_MS = 1200;
const HAND_INFERENCE_INTERVAL_MS = 66;
const POSE_INFERENCE_INTERVAL_MS = 46;
const HAND_FRESHNESS_MS = 180;
const POSE_FRESHNESS_MS = 140;
const ELBOW_BEND_LIMIT = 160;
const ANGLE_SMOOTHING_ALPHA = 0.25;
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
  context.shadowColor = color;
  context.shadowBlur = 14;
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

function drawHands(canvas, video, hands, connections) {
  if (!canvas || !video?.videoWidth || !Array.isArray(hands) || !Array.isArray(connections)) return;
  const context = canvas.getContext("2d");
  if (!context) return;

  context.save();
  context.strokeStyle = "#24e8cb";
  context.fillStyle = "#bafff1";
  context.shadowColor = "#16c9a8";
  context.shadowBlur = 12;
  context.lineWidth = Math.max(2.5, canvas.width / 280);

  for (const hand of hands) {
    if (!Array.isArray(hand)) continue;
    for (const connection of connections) {
      const startIndex = Array.isArray(connection) ? connection[0] : connection?.start;
      const endIndex = Array.isArray(connection) ? connection[1] : connection?.end;
      const start = hand[startIndex];
      const end = hand[endIndex];
      if (!start || !end || !Number.isFinite(start.x) || !Number.isFinite(start.y)
        || !Number.isFinite(end.x) || !Number.isFinite(end.y)) continue;

      context.beginPath();
      context.moveTo(start.x * canvas.width, start.y * canvas.height);
      context.lineTo(end.x * canvas.width, end.y * canvas.height);
      context.stroke();
    }

    for (const index of [4, 8, 12, 16, 20]) {
      const fingertip = hand[index];
      if (!fingertip || !Number.isFinite(fingertip.x) || !Number.isFinite(fingertip.y)) continue;
      context.beginPath();
      context.arc(
        fingertip.x * canvas.width,
        fingertip.y * canvas.height,
        Math.max(5, canvas.width / 90),
        0,
        Math.PI * 2,
      );
      context.fill();
      context.stroke();
    }
  }
  context.restore();
}

function errorDetails(error) {
  const name = typeof error?.name === "string" ? error.name : "Error";
  const message = typeof error?.message === "string" ? error.message : String(error);
  return `${name}: ${message}`;
}

function stopMediaStream(stream, video) {
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
  if (video?.srcObject === stream) video.srcObject = null;
}

export default function PoseTracker({ onMetrics, onComplete, sessionKey = 0, targetAngle = 120, targetReps = 8 }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const cameraRequestIdRef = useRef(0);
  const cameraStatusRef = useRef("off");
  const animationFrameRef = useRef(null);
  const landmarkerRef = useRef(null);
  const handLandmarkerRef = useRef(null);
  const poseCacheRef = useRef({ landmarks: null, timestamp: 0, guidance: null });
  const handCacheRef = useRef({ landmarks: [], timestamp: 0 });
  const counterRef = useRef(createRepCounter({ targetAngle }));
  const sessionRef = useRef(createSession());
  const smoothedAngleRef = useRef(null);
  const statsRef = useRef({ stats: createStats(), width: 0, height: 0, delegate: null, raw: null, smoothed: null });
  const onMetricsRef = useRef(onMetrics);
  const onCompleteRef = useRef(onComplete);
  const targetRepsRef = useRef(targetReps);
  const positionTrackerRef = useRef(createPositionTracker());
  const positionStatusRef = useRef(null);
  const positionBannerDimTimerRef = useRef(null);
  const [mockMode, setMockMode] = useState(false);
  const [cameraRetry, setCameraRetry] = useState(0);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [cameraStatus, setCameraStatus] = useState("off");
  const [cameraError, setCameraError] = useState("");
  const [trackerStatus, setTrackerStatus] = useState("Waiting for camera");
  const [positionStatus, setPositionStatus] = useState(null);
  const [positionBannerDimmed, setPositionBannerDimmed] = useState(false);

  const updateCameraStatus = useCallback((status) => {
    cameraStatusRef.current = status;
    if (status !== "ready") {
      clearCanvas(canvasRef.current);
      poseCacheRef.current = { landmarks: null, timestamp: 0, guidance: null };
      handCacheRef.current = { landmarks: [], timestamp: 0 };
      positionTrackerRef.current = createPositionTracker();
      positionStatusRef.current = null;
      setPositionStatus(null);
      setPositionBannerDimmed(false);
      if (positionBannerDimTimerRef.current) window.clearTimeout(positionBannerDimTimerRef.current);
      setPositioningAlertActive(false);
      cancelVoiceCues();
    }
    setCameraStatus(status);
  }, []);

  useEffect(() => { onMetricsRef.current = onMetrics; }, [onMetrics]);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { targetRepsRef.current = targetReps; }, [targetReps]);
  useEffect(() => {
    sessionRef.current = createSession();
    smoothedAngleRef.current = null;
    counterRef.current = createRepCounter({ targetAngle });
  }, [sessionKey]);
  useEffect(() => {
    counterRef.current = createRepCounter({ targetAngle });
  }, [targetAngle]);

  useEffect(() => {
    if (mockMode) {
      updateCameraStatus("mock");
      setCameraError("");
      setTrackerStatus("Mock mode active");
      positionStatusRef.current = null;
      positionTrackerRef.current = createPositionTracker();
      setPositionStatus(null);
      setPositionBannerDimmed(false);
      setPositioningAlertActive(false);
      cancelVoiceCues();
      return undefined;
    }

    if (!cameraEnabled) {
      updateCameraStatus("off");
      setCameraError("");
      setTrackerStatus("Start the camera or try mock mode to begin.");
      counterRef.current = createRepCounter({ targetAngle });
      positionStatusRef.current = null;
      positionTrackerRef.current = createPositionTracker();
      setPositionStatus(null);
      setPositionBannerDimmed(false);
      setPositioningAlertActive(false);
      cancelVoiceCues();
      onMetricsRef.current?.({
        angle: 0,
        reps: 0,
        maxAngle: 0,
        formMessage: "Start the camera or try mock mode to begin.",
      });
      return undefined;
    }

    let active = true;
    const requestId = ++cameraRequestIdRef.current;
    const isCurrentRequest = () => active && cameraRequestIdRef.current === requestId;
    let stream;
    let poseTask;
    let handTask;
    let handlePlaying;
    let handlePause;
    const video = videoRef.current;
    if (!video) {
      updateCameraStatus("error");
      setCameraError("CameraError: Video element is unavailable.");
      return undefined;
    }
    stopMediaStream(streamRef.current, video);
    streamRef.current = null;
    setCameraError("");
    updateCameraStatus("loading");
    setTrackerStatus("Requesting camera access");
    positionStatusRef.current = null;
    positionTrackerRef.current = createPositionTracker();
    setPositionStatus(null);
    setPositionBannerDimmed(false);
    setPositioningAlertActive(false);
    cancelVoiceCues();

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        const message = "NotSupportedError: getUserMedia is not supported by this browser.";
        console.error(`PoseTracker camera initialization failed: ${message}`);
        setCameraError(message);
        setTrackerStatus("Camera unavailable");
        updateCameraStatus("error");
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (!isCurrentRequest()) {
          stopMediaStream(stream, video);
          return;
        }
        streamRef.current = stream;
        video.srcObject = stream;
        await video.play();
        if (!isCurrentRequest()) {
          stopMediaStream(stream, video);
          video.srcObject = null;
          if (streamRef.current === stream) streamRef.current = null;
          return;
        }

        const vision = await FilesetResolver.forVisionTasks(WASM_URL);
        let delegate = "GPU";
        poseTask = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
          runningMode: "VIDEO",
          numPoses: 1,
        }).catch(() => {
          delegate = "CPU";
          return PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
            runningMode: "VIDEO",
            numPoses: 1,
          });
        });
        handTask = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: "GPU" },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.4,
        }).catch(() => HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: "CPU" },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.4,
        }));

        if (!isCurrentRequest()) {
          poseTask.close();
          handTask.close();
          stopMediaStream(stream, video);
          if (streamRef.current === stream) streamRef.current = null;
          return;
        }
        landmarkerRef.current = poseTask;
        statsRef.current = { ...statsRef.current, stats: createStats(), delegate };
        handLandmarkerRef.current = handTask;
        handlePlaying = () => {
          if (
            isCurrentRequest()
            && (cameraStatusRef.current === "loading" || cameraStatusRef.current === "ready")
            && stream.active
            && landmarkerRef.current === poseTask
            && handLandmarkerRef.current === handTask
          ) {
            updateCameraStatus("ready");
            setCameraError("");
            setTrackerStatus("Camera connected · stand back so your upper body is visible");
          }
        };
        handlePause = () => {
          if (!active || cameraStatusRef.current !== "ready") return;
          positionStatusRef.current = null;
          setPositionStatus(null);
          updateCameraStatus("loading");
          cancelVoiceCues();
        };
        video.addEventListener("playing", handlePlaying);
        video.addEventListener("pause", handlePause);
        video.addEventListener("ended", handlePause);
        if (!video.paused && !video.ended && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && stream.active) {
          handlePlaying();
        } else {
          updateCameraStatus("loading");
        }
      } catch (error) {
        console.error("PoseTracker camera initialization failed:", error?.name, error?.message);
        if (active) {
          setCameraError(errorDetails(error));
          setTrackerStatus("Camera unavailable");
          updateCameraStatus("error");
        }
        poseTask?.close();
        handTask?.close();
        if (landmarkerRef.current === poseTask) landmarkerRef.current = null;
        if (handLandmarkerRef.current === handTask) handLandmarkerRef.current = null;
        stopMediaStream(stream, video);
        if (streamRef.current === stream) streamRef.current = null;
      }
    }

    startCamera();
    return () => {
      active = false;
      if (cameraRequestIdRef.current === requestId) cameraRequestIdRef.current += 1;
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      clearCanvas(canvasRef.current);
      poseCacheRef.current = { landmarks: null, timestamp: 0, guidance: null };
      handCacheRef.current = { landmarks: [], timestamp: 0 };
      positionTrackerRef.current = createPositionTracker();
      positionStatusRef.current = null;
      if (positionBannerDimTimerRef.current) window.clearTimeout(positionBannerDimTimerRef.current);
      if (handlePlaying) video.removeEventListener("playing", handlePlaying);
      if (handlePause) video.removeEventListener("pause", handlePause);
      if (handlePause) video.removeEventListener("ended", handlePause);
      stopMediaStream(stream, video);
      video.srcObject = null;
      if (streamRef.current === stream) streamRef.current = null;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
      handLandmarkerRef.current?.close();
      handLandmarkerRef.current = null;
      setPositioningAlertActive(false);
      cancelVoiceCues();
    };
  }, [mockMode, cameraRetry, cameraEnabled, updateCameraStatus]);

  useEffect(() => {
    if (cameraStatus === "ready") return;
    smoothedAngleRef.current = null;
    clearCanvas(canvasRef.current);
    poseCacheRef.current = { landmarks: null, timestamp: 0, guidance: null };
    handCacheRef.current = { landmarks: [], timestamp: 0 };
    positionTrackerRef.current = createPositionTracker();
    positionStatusRef.current = null;
    setPositionStatus(null);
    setPositionBannerDimmed(false);
    counterRef.current = createRepCounter({ targetAngle });
    if (positionBannerDimTimerRef.current) window.clearTimeout(positionBannerDimTimerRef.current);
    setPositioningAlertActive(false);
    cancelVoiceCues();

    if (!mockMode) {
      const neutralCue = "Start the camera or try mock mode to begin.";
      setTrackerStatus(cameraStatus === "error" ? "Camera unavailable" : neutralCue);
      onMetricsRef.current?.({
        angle: 0,
        reps: 0,
        maxAngle: 0,
        formMessage: neutralCue,
      });
    }
  }, [cameraStatus, mockMode, targetAngle]);

  useEffect(() => {
    if (cameraStatus !== "ready" || mockMode) return undefined;
    let active = true;
    let frameId;
    let lastPoseInference = Number.NEGATIVE_INFINITY;
    let lastHandInference = Number.NEGATIVE_INFINITY;
    const positionTracker = positionTrackerRef.current;

    const updatePositionBanner = (key) => {
      if (!active || cameraStatusRef.current !== "ready" || !key || positionStatusRef.current?.key === key) return;
      const status = { key, ...POSITION_GUIDANCE[key] };
      positionStatusRef.current = status;
      setPositionStatus(status);
      setPositionBannerDimmed(false);
      setPositioningAlertActive(key !== "perfect");
      if (positionBannerDimTimerRef.current) window.clearTimeout(positionBannerDimTimerRef.current);

      if (key === "perfect") {
        speakCue(status.text, { priority: "positioning" });
        positionBannerDimTimerRef.current = window.setTimeout(() => {
          if (active && cameraStatusRef.current === "ready" && positionStatusRef.current?.key === "perfect") {
            setPositionBannerDimmed(true);
          }
        }, 2000);
      } else {
        speakCue(status.text, { priority: key === "not_visible" ? "critical" : "positioning" });
      }
    };

    const trackFrame = (now) => {
      if (!active || cameraStatusRef.current !== "ready") return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const landmarker = landmarkerRef.current;
      const handLandmarker = handLandmarkerRef.current;
      if (!video || !canvas || !landmarker || !handLandmarker) {
        positionStatusRef.current = null;
        setPositionStatus(null);
        stopMediaStream(streamRef.current, video);
        streamRef.current = null;
        landmarker?.close();
        landmarkerRef.current = null;
        handLandmarker?.close();
        handLandmarkerRef.current = null;
        setCameraEnabled(false);
        updateCameraStatus("off");
        return;
      }

      const playingFrames = !video.paused && !video.ended
        && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
      if (!playingFrames) {
        positionStatusRef.current = null;
        setPositionStatus(null);
        updateCameraStatus("loading");
        return;
      }

      try {
        const frameTimestamp = performance.now();
        if (frameTimestamp - lastHandInference >= HAND_INFERENCE_INTERVAL_MS) {
          lastHandInference = frameTimestamp;
          const handResult = handLandmarker.detectForVideo(video, frameTimestamp);
          handCacheRef.current = {
            landmarks: handResult?.landmarks ?? [],
            timestamp: frameTimestamp,
          };
        }

        const shouldInferPose = frameTimestamp - lastPoseInference >= POSE_INFERENCE_INTERVAL_MS;
        if (shouldInferPose) {
          lastPoseInference = frameTimestamp;
          const poseResult = landmarker.detectForVideo(video, frameTimestamp);
          const landmarks = poseResult?.landmarks?.[0] ?? null;
          const world = poseResult?.worldLandmarks?.[0] ?? null;
          const position = stabilizePosition(landmarks, frameTimestamp, positionTracker);
          poseCacheRef.current = {
            landmarks,
            world,
            timestamp: frameTimestamp,
            guidance: positionTracker.activeKey
              ? POSITION_GUIDANCE[positionTracker.activeKey]
              : null,
          };
          if (position.changed) updatePositionBanner(position.key);
        }

        const poseCache = poseCacheRef.current;
        const handCache = handCacheRef.current;
        const poseFresh = Array.isArray(poseCache.landmarks)
          && frameTimestamp - poseCache.timestamp <= POSE_FRESHNESS_MS;
        const handFresh = Array.isArray(handCache.landmarks)
          && frameTimestamp - handCache.timestamp <= HAND_FRESHNESS_MS;
        if (prepareCanvas(canvas, video)) {
          if (poseFresh && poseCache.landmarks) {
            const bodyTone = positionTracker.activeKey === "perfect"
              ? "green"
              : positionTracker.activeKey === "too_close" || positionTracker.activeKey === "not_visible"
                ? "red"
                : "amber";
            drawPose(canvas, video, poseCache.landmarks, bodyTone);
          }
          if (handFresh) drawHands(canvas, video, handCache.landmarks, HandLandmarker.HAND_CONNECTIONS);
        }

        if (shouldInferPose && poseFresh && poseCache.world) {
          const left = getPoseMetrics(poseCache.world, "left");
          const right = getPoseMetrics(poseCache.world, "right");
          const pose = [left, right].filter(Boolean).sort((a, b) => b.angle - a.angle)[0];
          if (Number.isFinite(pose?.angle)) {
            const session = sessionRef.current;
            const smoothed = smoothedAngleRef.current === null
              ? pose.angle
              : ANGLE_SMOOTHING_ALPHA * pose.angle + (1 - ANGLE_SMOOTHING_ALPHA) * smoothedAngleRef.current;
            smoothedAngleRef.current = smoothed;
            statsRef.current.raw = pose.angle;
            statsRef.current.smoothed = smoothed;
            const elbowBent = pose.elbowAngle !== null && pose.elbowAngle < ELBOW_BEND_LIMIT;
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
            onMetricsRef.current?.({
              angle: smoothed,
              reps: counterRef.current.reps,
              maxAngle: session.maxAngle,
              formMessage,
            });
            if (repCompleted) speakCue("Rep completed");
            else if (bentNow) speakCue("Keep your elbow straight");
          } else if (positionTracker.activeKey && positionTracker.activeKey !== "not_visible") {
            setTrackerStatus("Pose partly visible · follow the positioning guide");
          }
        }
        if (shouldInferPose) {
          statsRef.current.width = video.videoWidth;
          statsRef.current.height = video.videoHeight;
          const finishedAt = performance.now();
          addSample(statsRef.current.stats, { now: finishedAt, processMs: finishedAt - frameTimestamp });
        }
      } catch (error) {
        console.error("PoseTracker tracking failed:", error?.name, error?.message);
        stopMediaStream(streamRef.current, video);
        streamRef.current = null;
        landmarker.close();
        landmarkerRef.current = null;
        handLandmarker.close();
        handLandmarkerRef.current = null;
        clearCanvas(canvas);
        setCameraError(errorDetails(error));
        setTrackerStatus("Pose tracking unavailable");
        updateCameraStatus("error");
        cancelVoiceCues();
        return;
      }
      frameId = requestAnimationFrame(trackFrame);
      animationFrameRef.current = frameId;
    };

    frameId = requestAnimationFrame(trackFrame);
    animationFrameRef.current = frameId;
    return () => {
      active = false;
      cancelAnimationFrame(frameId);
      if (animationFrameRef.current === frameId) animationFrameRef.current = null;
      clearCanvas(canvasRef.current);
      poseCacheRef.current = { landmarks: null, timestamp: 0, guidance: null };
      handCacheRef.current = { landmarks: [], timestamp: 0 };
      setPositioningAlertActive(false);
      if (positionBannerDimTimerRef.current) window.clearTimeout(positionBannerDimTimerRef.current);
    };
  }, [cameraStatus, mockMode, updateCameraStatus]);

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
              if (mockMode) {
                setMockMode(false);
                setCameraEnabled(true);
                setCameraRetry((retry) => retry + 1);
              } else {
                setMockMode(true);
              }
            }}
          >
            {mockMode ? "Use camera" : "Try mock mode"}
          </button>
          {!mockMode && (
            <button
              className="mock-toggle camera-action-button"
              type="button"
              onClick={() => {
                if (cameraStatus === "ready" || cameraStatus === "loading") {
                  cameraRequestIdRef.current += 1;
                  const video = videoRef.current;
                  stopMediaStream(streamRef.current, video);
                  if (video) video.srcObject = null;
                  streamRef.current = null;
                  if (animationFrameRef.current !== null) {
                    cancelAnimationFrame(animationFrameRef.current);
                    animationFrameRef.current = null;
                  }
                  clearCanvas(canvasRef.current);
                  poseCacheRef.current = { landmarks: null, timestamp: 0, guidance: null };
                  handCacheRef.current = { landmarks: [], timestamp: 0 };
                  positionTrackerRef.current = createPositionTracker();
                  updateCameraStatus("off");
                  setCameraEnabled(false);
                  positionStatusRef.current = null;
                  setPositionStatus(null);
                  setPositionBannerDimmed(false);
                  setTrackerStatus("Start the camera or try mock mode to begin.");
                  onMetricsRef.current?.({
                    angle: 0,
                    reps: 0,
                    maxAngle: 0,
                    formMessage: "Start the camera or try mock mode to begin.",
                  });
                  setPositioningAlertActive(false);
                  cancelVoiceCues();
                } else {
                  setCameraEnabled(true);
                  setCameraRetry((retry) => retry + 1);
                }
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
