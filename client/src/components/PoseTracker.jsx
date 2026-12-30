import { useEffect, useRef, useState } from "react";
import { cancelVoiceCues, isVoiceMuted, setPositioningAlertActive, setVoiceMuted, speakCue } from "../utils/voiceCues.js";
import { cameraProblem } from "../utils/cameraProblem.js";
import { createExerciseSession, finishExerciseSession, stepExerciseSession } from "../utils/exerciseSession.js";
import { createRecorder, record } from "../utils/replay.js";
import { createRangeCheck, REACHES, stepRangeCheck } from "../utils/rangeCheck.js";
import { amount, EXERCISES, exerciseReading } from "../utils/exercises.js";
import { mockFrame } from "../utils/mockFrame.js";
import { mockHand, mockPinch } from "../utils/mockHand.js";
import { fingerOpenings, fingerRatio, fingerRatios, handOpening, pinchCloseness, reachedFingers } from "../utils/handGrip.js";
import { drawHand } from "../utils/drawHand.js";
import { rise } from "../utils/ghost.js";
import { addSample, createStats } from "../utils/trackingStats.js";
import { createPublisher } from "../utils/publisher.js";
import { COLOURS } from "../utils/colours.js";
import { armArc, createArcSmoother } from "../utils/overlayMath.js";
import { shrugGoal, shrugMetrics } from "../utils/shrug.js";
import ArcOverlay from "./ArcOverlay.jsx";
import BodyOutline from "./BodyOutline.jsx";
import Demonstration from "./Demonstration.jsx";
import { ARMS, armMetrics, torsoTilt } from "../utils/poseMetrics.js";
import { blockingKey, createPositionTracker, guidanceFor, stabilizePosition } from "../utils/positionGuide.js";
import DebugPanel from "./DebugPanel.jsx";
import usePoseTracking from "../hooks/usePoseTracking.js";

const SKELETON_VISIBILITY_THRESHOLD = 0.2;
const DEBUG = new URLSearchParams(window.location.search).get("debug") === "1";
// 2D is correct when side-on; "?method=3d" compares MediaPipe's estimated depth.
const METHOD = new URLSearchParams(window.location.search).get("method") === "3d" ? "3d" : "2d";
const MOCK_LEAD_IN_MS = 3000; // stands still first, as a patient would
const OUTLINE_MS = 1500; // the outline shows green this long, then goes
const RANGE_PAUSE_MS = 4000; // between the range check and the exercise, with nothing to press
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
  context.globalAlpha = over ? 1 : 0.65;
  context.strokeStyle = over ? COLOURS.fix : COLOURS.surface;
  context.fillStyle = COLOURS.surface;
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

// A dashed line where the shoulder has to come up to; solid and green once it is there.
function drawShrugGoal(canvas, frame, { side, targetAngle }, step) {
  const context = canvas.getContext("2d");
  const goal = step && shrugGoal(frame, side, step.relaxedGap, targetAngle);
  if (!context || !goal) return;
  const there = step.value >= targetAngle;
  context.globalAlpha = 1;
  context.lineWidth = Math.max(3, canvas.width / 160);
  context.strokeStyle = there ? COLOURS.good : COLOURS.surface;
  context.setLineDash(there ? [] : [context.lineWidth * 2, context.lineWidth * 2]);
  context.beginPath();
  context.moveTo(goal.x - goal.half, goal.y);
  context.lineTo(goal.x + goal.half, goal.y);
  context.stroke();
  context.setLineDash([]);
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

export default function PoseTracker({ onComplete, onBack, sessionKey = 0, plan, best = null, startInMock = false, rangeFirst = false, patientId }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  engineRef.current ??= createExerciseSession(plan);
  const recorderRef = useRef(null); // joint positions, in memory until the patient decides
  recorderRef.current ??= createRecorder();
  const rangeRef = useRef(undefined); // the range check while it runs, then null
  if (rangeRef.current === undefined) rangeRef.current = rangeFirst ? createRangeCheck(plan) : null;
  const rangeResultRef = useRef(undefined);
  const reachedRef = useRef(null); // which fingers are at the target, for their ticks
  const doneAtRef = useRef(null);
  const [checking, setChecking] = useState(rangeFirst);
  const [demo, setDemo] = useState(() => localStorage.getItem("rehabxr-demo") !== "off");
  const planRef = useRef(plan);
  const bestRef = useRef(best);
  bestRef.current = best;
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
  const handleFrameRef = useRef(null);
  handleFrameRef.current = handleFrame;
  const [mockMode, setMockMode] = useState(startInMock);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [partlyVisible, setPartlyVisible] = useState(false);
  const [muted, setMuted] = useState(isVoiceMuted);
  const [positionStatus, setPositionStatus] = useState(null);
  const inPlace = positionStatus?.key === "perfect";
  const [settled, setSettled] = useState(false); // in place long enough for the outline to go
  useEffect(() => {
    setSettled(false);
    if (!inPlace) return undefined;
    const timer = window.setTimeout(() => setSettled(true), OUTLINE_MS);
    return () => window.clearTimeout(timer);
  }, [inPlace]);
  const [aspect, setAspect] = useState(4 / 3);
  const isHand = EXERCISES[plan.exercise].part === "hand";
  const planKey = [plan.exercise, plan.side, plan.targetAngle, plan.targetReps, plan.maxSafeAngle, plan.holdSec].join("|");

  const tracking = usePoseTracking({ videoRef, enabled: !mockMode && cameraEnabled, onFrame: handleFrame, model: isHand ? "hand" : "pose" });
  let cameraStatus = cameraEnabled ? tracking.status : "off";
  if (mockMode) cameraStatus = "mock";
  const cameraError = mockMode || !cameraEnabled ? "" : tracking.error;
  function updatePositionBanner(key) {
    if (!key || positionStatusRef.current?.key === key) return;
    const status = { key, ...guidanceFor(key, planRef.current.side) };
    positionStatusRef.current = status;
    setPositionStatus(status);
    setPositioningAlertActive(key !== "perfect");
    speakCue(status.text, { priority: key === "not_visible" ? "critical" : "positioning" });
  }

  // Sends one engine step to the screen, the voice and, at the end, the summary.
  // Ends the session now, keeping the finished reps. A second press does nothing.
  function stopSession() {
    const engine = engineRef.current;
    if (engine.summary) return;
    const range = rangeRef.current;
    // Stopped during the range check: what was reached then is all there is.
    if (range) {
      engine.stats = range.engine.stats;
      rangeResultRef.current = range.engine.counter.reps >= REACHES ? range.best : undefined;
    }
    const summary = finishExerciseSession(engine, performance.now(), { early: true });
    showOverWarning("");
    cancelVoiceCues();
    complete(summary);
  }

  function complete(summary) {
    onCompleteRef.current?.({ ...summary, mock: mockRef.current, frames: recorderRef.current.frames, startingRange: rangeResultRef.current });
  }

  function showOverWarning(message) {
    overRef.current = Boolean(message);
  }

  function publishStep(step, now) {
    showOverWarning(step.tone === "over" ? step.message : "");
    publisherRef.current({
      angle: step.value,
      reps: step.reps,
      reaches: step.reaches,
      maxAngle: step.maxAngle,
      formMessage: step.message,
      tone: step.tone,
    }, now);
    if (step.finishedNow) complete(engineRef.current.summary);
    // "Your best today" must be heard, so it may interrupt coaching.
    if (step.cue) speakCue(step.cue, { priority: step.tone === "over" ? "safety" : step.done ? "critical" : "coaching" });
  }

  // Keeps the rep count on screen while nothing is being measured.
  function publishIdle(formMessage) {
    showOverWarning("");
    const { counter, stats } = engineRef.current;
    publisherRef.current(
      { angle: 0, reps: counter.reps, maxAngle: stats.maxAngle, formMessage, tone: "normal", reaches: rangeRef.current?.engine.counter.reps },
      performance.now(),
    );
  }

  // In the touching exercise, the finger whose turn it is: 0 index to 3 little.
  const touchFinger = () => (rangeRef.current?.engine ?? engineRef.current).counter.reps % 4;

  // Returns the engine's step, or nothing when this frame couldn't be measured.
  function measure(frame) {
    const { exercise, side } = planRef.current;
    const hand = EXERCISES[exercise].part === "hand";
    if (DEBUG && hand) {
      statsRef.current.ratio = fingerRatio(frame.hand, frame);
      statsRef.current.fingers = fingerRatios(frame.hand, frame);
    }
    if (DEBUG && !hand) {
      statsRef.current.angles = {
        flat: armMetrics(frame, side, "2d"),
        depth: armMetrics(frame, side, "3d"),
      };
    }
    // Standing wrong gives wrong angles, so nothing is shown, counted or saved.
    const blocked = blockingKey(positionTrackerRef.current);
    if (blocked) {
      // A momentary flicker: measure nothing, but leave the screen as it was.
      if (blocked !== positionTrackerRef.current.activeKey) return;
      arcRef.current = null;
      setPartlyVisible(false);
      publishIdle(guidanceFor(blocked, side).text);
      return;
    }
    // For a hand, the engine's "angle" is how far it is open, or how close the thumb is; for a
    // shrug it is the gap between ear and shoulder.
    const { lift } = EXERCISES[exercise];
    const opening = () => (EXERCISES[exercise].touch ? pinchCloseness(frame.hand, frame, touchFinger()) : handOpening(frame.hand, frame));
    const pose = hand ? { angle: opening(), elbowAngle: null } : lift ? shrugMetrics(frame, side) : armMetrics(frame, side, METHOD);
    const now = performance.now();
    const range = rangeRef.current;
    const reading = pose && { ...pose, tilt: hand || lift ? null : torsoTilt(frame, side) };
    const step = reading && (range ? stepRangeCheck(range, reading, now) : stepExerciseSession(engineRef.current, reading, now));
    setPartlyVisible(!step);
    if (!step) return;
    statsRef.current.raw = exerciseReading(exercise, { ...pose, target: planRef.current.targetAngle })?.value;
    statsRef.current.smoothed = step.value;
    if (step.done) doneAtRef.current ??= now;
    if (!range) record(recorderRef.current, frame.world, step, now); // mock mode has no 3D points
    publishStep(step, now);
    if (hand || lift) return step; // no arc
    const arc = armArc(frame, planRef.current);
    const joint = step.fixAt && frame.landmarks[ARMS[side][step.fixAt]];
    if (arc) {
      arcRef.current = {
        arc: smootherRef.current(arc, now),
        video: { width: frame.width, height: frame.height },
        value: step.value,
        reps: step.reps,
        tone: step.tone,
        plan: planRef.current,
        best: range ? null : bestRef.current,
        check: Boolean(range), // no target ring or ghost arm
        fix: joint ? { x: joint.x * frame.width, y: joint.y * frame.height } : null,
        seenAt: now,
      };
    }
    return step;
  }

  // The check is over: the exercise starts at rep 0 in the engine that hasn't been stepped yet.
  function startExerciseAfterCheck() {
    const range = rangeRef.current;
    rangeRef.current = null;
    rangeResultRef.current = range.best;
    engineRef.current.stats.overLimitCount += range.engine.stats.overLimitCount;
    publisherRef.current = createPublisher(setView);
    setView({ ...EMPTY_VIEW, formMessage: EXERCISES[planRef.current.exercise].startCue });
    setChecking(false);
  }

  // Ticks only while the hand is being measured. They are shown, never saved or sent.
  function drawFingers(canvas, frame, step) {
    const touches = EXERCISES[planRef.current.exercise].touch;
    const openings = step && !touches && fingerOpenings(frame.hand, frame);
    if (openings) reachedRef.current = reachedFingers(openings, planRef.current.targetAngle, reachedRef.current);
    drawHand(canvas, frame, planRef.current, {
      value: step?.value ?? null,
      best: bestRef.current,
      reached: openings ? reachedRef.current : null,
      checking: Boolean(rangeRef.current),
      touch: touches ? touchFinger() : null,
    });
  }

  function handleFrame(frame) {
    const { landmarks, width, height, now, startedAt, captureTime } = frame;
    if (rangeRef.current && doneAtRef.current !== null && performance.now() - doneAtRef.current >= RANGE_PAUSE_MS) startExerciseAfterCheck();
    const canvas = canvasRef.current;
    const positionTracker = positionTrackerRef.current;
    // The box takes the camera's own shape, so no part of the picture is cut off.
    if (width && height) setAspect(width / height);
    const { stand, needsWrist } = EXERCISES[planRef.current.exercise];
    const position = stabilizePosition(
      frame, planRef.current.side, now, positionTracker, stand, needsWrist, planRef.current,
    );
    if (position.changed) updatePositionBanner(position.key);
    let step;
    if (landmarks || frame.hand) step = measure(frame);
    else if (overRef.current) showOverWarning("");
    if (prepareCanvas(canvas, frame)) {
      if (landmarks) {
        drawPose(canvas, frame, overRef.current);
        if (EXERCISES[planRef.current.exercise].lift) drawShrugGoal(canvas, frame, planRef.current, step);
      } else if (frame.hand) drawFingers(canvas, frame, step);
    }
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
    recorderRef.current = createRecorder();
    rangeRef.current = rangeFirst ? createRangeCheck(plan) : null;
    rangeResultRef.current = undefined;
    reachedRef.current = null;
    doneAtRef.current = null;
    setChecking(rangeFirst);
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
    setPartlyVisible(false);
    setPositioningAlertActive(false);
    cancelVoiceCues();
    publisherRef.current = createPublisher(setView);
    arcRef.current = null;
    publishIdle(mockMode ? "" : EMPTY_VIEW.formMessage);
  }, [cameraStatus, mockMode]);

  useEffect(() => () => {
    setPositioningAlertActive(false);
    cancelVoiceCues();
  }, []);

  useEffect(() => {
    if (!mockMode) return undefined;
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const { plan: current, summary } = engineRef.current;
      if (summary) return;
      const rest = EXERCISES[current.exercise].lift ? 0 : EXERCISES[current.exercise].rest - 15;
      // Peaks between the target and the safe limit, so pretend movement never warns.
      const peak = current.targetAngle + Math.min(8, (current.maxSafeAngle - current.targetAngle) / 2);
      const now = performance.now();
      const moving = Math.max(0, now - startedAt - MOCK_LEAD_IN_MS);
      // With a hold, the pretend patient stays at the top a little longer than asked.
      const value = rest + (peak - rest) * rise(moving, current.holdSec ? current.holdSec * 1000 + 600 : 0);
      const { part, touch } = EXERCISES[current.exercise];
      const frame = touch ? mockPinch(current, value, touchFinger()) : (part === "hand" ? mockHand : mockFrame)(current, value);
      handleFrameRef.current({ ...frame, now });
    }, 33);
    return () => {
      window.clearInterval(timer);
      cancelVoiceCues();
    };
  }, [mockMode]);

  function toggleMute() {
    setVoiceMuted(!muted);
    setMuted(!muted);
  }

  // One instruction at a time: over the limit, form, position, then encouragement.
  const running = cameraStatus === "ready" || cameraStatus === "mock";
  let instruction = { text: view.formMessage, tone: view.tone };
  if (view.tone !== "over" && view.tone !== "fix") {
    if (cameraStatus === "loading") instruction = { text: "Requesting camera access", tone: "normal" };
    else if (running && positionStatus && positionStatus.key !== "perfect") {
      instruction = { text: positionStatus.text, tone: "position" };
    } else if (running && partlyVisible) instruction = { text: `I can't see your whole ${EXERCISES[plan.exercise].part}.`, tone: "position" };
  }

  const statusText = {
    mock: "Mock mode", ready: "Camera on", loading: "Camera loading", error: "Camera problem", off: "Camera off",
  }[cameraStatus];

  function toggleCamera() {
    if (cameraStatus === "ready" || cameraStatus === "loading") setCameraEnabled(false);
    else setCameraEnabled(true);
  }

  function toggleDemo() {
    localStorage.setItem("rehabxr-demo", demo ? "off" : "on");
    setDemo(!demo);
  }

  // Not during a range check: a figure reaching the target would set a goal.
  const showDemo = demo && !checking;

  function toggleMock() {
    if (mockMode) setCameraEnabled(true);
    setMockMode(!mockMode);
  }

  return (
    <div className={showDemo ? "exercise-stage with-demo" : "exercise-stage"} style={{ "--camera-aspect": aspect }}>
      <div className="stage-band stage-left">
        <h1>{EXERCISES[plan.exercise].name}</h1>
        <p>{plan.side === "left" ? "Left" : "Right"} {EXERCISES[plan.exercise].part}</p>
        {showDemo && <Demonstration plan={plan} patientId={patientId} />}
        <div className="stage-angle">{amount(plan.exercise, running ? view.angle : 0)}</div>
        {checking ? (
          <div className="stage-reps">
            Range check
            <p>{view.reaches ?? 0} of {REACHES} reaches</p>
          </div>
        ) : (
        <div className="stage-reps">
          {view.reps} of {plan.targetReps} reps
          {plan.targetReps <= 20 && (
            <div className="rep-blocks" aria-hidden="true">
              {Array.from({ length: plan.targetReps }, (_, i) => <span key={i} className={i < view.reps ? "done" : ""} />)}
            </div>
          )}
        </div>
        )}
      </div>

      <div className="camera-frame">
        <video ref={videoRef} className={`camera-video ${mockMode ? "camera-video-hidden" : ""}`} autoPlay playsInline muted aria-label="Live webcam feed" />
        {running && !settled && <BodyOutline plan={plan} good={inPlace} aspect={aspect} />}
        <canvas ref={canvasRef} className="pose-canvas" aria-hidden="true" />
        <ArcOverlay arcRef={arcRef} />
        {!running && cameraStatus !== "error" && <p className="camera-placeholder">{statusText}</p>}
        {cameraStatus === "error" && (
          <div className="camera-problem" role="alert">
            <p>{cameraProblem(cameraError)}</p>
            <div className="today-actions">
              <button type="button" className="primary-button" onClick={tracking.restart}>Try again</button>
              <button type="button" className="secondary-button" onClick={toggleMock}>Use mock mode</button>
              <button type="button" className="secondary-button" onClick={onBack}>Back</button>
            </div>
          </div>
        )}
      </div>

      <div className="stage-band stage-right">
        <button type="button" className="secondary-button" onClick={onBack}>Back</button>
        <button type="button" className="secondary-button" aria-pressed={muted} onClick={toggleMute}>{muted ? "Unmute voice" : "Mute voice"}</button>
        <button type="button" className="secondary-button" onClick={toggleMock}>{mockMode ? "Use camera" : "Use mock mode"}</button>
        {!mockMode && cameraStatus !== "error" && (
          <button type="button" className="secondary-button" onClick={toggleCamera}>
            {cameraStatus === "off" ? "Start camera" : "Turn off camera"}
          </button>
        )}
        {!checking && <button type="button" className="secondary-button" onClick={toggleDemo}>{demo ? "Hide demonstration" : "Show demonstration"}</button>}
        <p className="stage-status">{statusText}</p>
        {running && <button type="button" className="stop-button" onClick={stopSession}>Stop</button>}
      </div>

      <p className={`instruction ${instruction.tone}`} role="status" aria-live="polite">{instruction.text}</p>
      {DEBUG && <div className="stage-debug"><DebugPanel statsRef={statsRef} /></div>}
    </div>
  );
}
