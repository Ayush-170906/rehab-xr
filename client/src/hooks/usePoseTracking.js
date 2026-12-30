import { useCallback, useEffect, useRef, useState } from "react";
import { FilesetResolver, HandLandmarker, PoseLandmarker } from "@mediapipe/tasks-vision";

const WASM_URL = "/wasm";
const MODEL_URL = "/models/pose_landmarker_lite.task";
const HAND_MODEL_URL = "/models/hand_landmarker.task";
const CAMERA = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } };
const OFF = { status: "off", error: "", delegate: null };

// "pose" is the body model; "hand" the hand model. Only one is ever loaded.
async function createLandmarker(model) {
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  const create = (delegate) => (model === "hand"
    ? HandLandmarker.createFromOptions(vision, { baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate }, runningMode: "VIDEO", numHands: 1 })
    : PoseLandmarker.createFromOptions(vision, { baseOptions: { modelAssetPath: MODEL_URL, delegate }, runningMode: "VIDEO", numPoses: 1 }));
  try {
    return { landmarker: await create("GPU"), delegate: "GPU" };
  } catch {
    return { landmarker: await create("CPU"), delegate: "CPU" };
  }
}

function describe(error) {
  const name = typeof error?.name === "string" ? error.name : "Error";
  const message = typeof error?.message === "string" ? error.message : String(error);
  return `${name}: ${message}`;
}

// Owns the camera, the model and the frame loop.
// status: "off" | "loading" | "ready" | "error"
export default function usePoseTracking({ videoRef, enabled, onFrame, model = "pose" }) {
  const [state, setState] = useState(OFF);
  const [attempt, setAttempt] = useState(0);
  const onFrameRef = useRef(onFrame);

  useEffect(() => { onFrameRef.current = onFrame; });

  useEffect(() => {
    if (!enabled) {
      setState(OFF);
      return undefined;
    }

    const video = videoRef.current;
    let active = true; // false once this run is cleaned up, even while the model is still loading
    let stream = null;
    let landmarker = null;
    let frameId = null;

    const setStatus = (status) => setState((current) => ({ ...current, status }));
    const onPlaying = () => { if (active && landmarker) setStatus("ready"); };
    const onPause = () => { if (active) setStatus("loading"); };

    const release = () => {
      if (frameId !== null) video.cancelVideoFrameCallback(frameId);
      frameId = null;
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", onPause);
      stream?.getTracks().forEach((track) => track.stop());
      if (video.srcObject === stream) video.srcObject = null;
      landmarker?.close();
      landmarker = null;
    };

    const fail = (error) => {
      console.error("Pose tracking failed:", error?.name, error?.message);
      release();
      if (active) setState({ status: "error", error: describe(error), delegate: null });
    };

    // Unplugged, or taken away by the system. Nothing else tells us: the picture just freezes.
    const onLost = () => {
      if (!active) return;
      fail(Object.assign(new Error("The camera stopped."), { name: "CameraLost" }));
      active = false; // a model still loading is closed when it arrives
    };

    // One pose per new camera frame. The next frame is requested only after this one
    // is processed, so frames never queue.
    // shortcut: needs requestVideoFrameCallback (Chrome, Edge); add a fallback to support older browsers.
    const loop = (_time, metadata) => {
      if (!active || !landmarker) return;
      const now = performance.now();
      try {
        const result = landmarker.detectForVideo(video, now);
        const points = result?.landmarks?.[0] ?? null;
        onFrameRef.current?.({
          // A hand frame carries no 3D points, so fingers can never reach a movement replay.
          landmarks: model === "pose" ? points : null,
          world: model === "pose" ? result?.worldLandmarks?.[0] ?? null : null,
          hand: model === "hand" ? points : null,
          width: video.videoWidth,
          height: video.videoHeight,
          now,
          startedAt: now,
          captureTime: metadata.captureTime ?? null,
        });
      } catch (error) {
        fail(error);
        return;
      }
      frameId = video.requestVideoFrameCallback(loop);
    };

    async function start() {
      setState({ status: "loading", error: "", delegate: null });
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw Object.assign(new Error("getUserMedia is not supported by this browser."), { name: "NotSupportedError" });
        }
        const media = await navigator.mediaDevices.getUserMedia({ video: CAMERA, audio: false });
        if (!active) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        stream.getVideoTracks()[0]?.addEventListener("ended", onLost);
        video.srcObject = stream;
        await video.play();
        if (!active) return;
        const created = await createLandmarker(model);
        if (!active) {
          created.landmarker.close();
          return;
        }
        landmarker = created.landmarker;
        video.addEventListener("playing", onPlaying);
        video.addEventListener("pause", onPause);
        video.addEventListener("ended", onPause);
        setState({ status: video.paused ? "loading" : "ready", error: "", delegate: created.delegate });
        frameId = video.requestVideoFrameCallback(loop);
      } catch (error) {
        fail(error);
      }
    }

    start();
    return () => {
      active = false;
      release();
    };
  }, [enabled, attempt, videoRef, model]);

  const restart = useCallback(() => setAttempt((count) => count + 1), []);

  return { ...state, restart };
}
