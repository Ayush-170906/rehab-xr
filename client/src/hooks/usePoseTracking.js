import { useCallback, useEffect, useRef, useState } from "react";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const POSE_INFERENCE_INTERVAL_MS = 46;
const OFF = { status: "off", error: "", delegate: null };

async function createLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  const create = (delegate) => PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO",
    numPoses: 1,
  });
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

// Owns the camera, the pose model and the frame loop.
// status: "off" | "loading" | "ready" | "error"
export default function usePoseTracking({ videoRef, enabled, onFrame }) {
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
    let lastInference = Number.NEGATIVE_INFINITY;

    const setStatus = (status) => setState((current) => ({ ...current, status }));
    const onPlaying = () => { if (active && landmarker) setStatus("ready"); };
    const onPause = () => { if (active) setStatus("loading"); };

    const release = () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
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

    const loop = () => {
      if (!active || !landmarker) return;
      const now = performance.now();
      const playing = !video.paused && !video.ended && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
      if (playing && now - lastInference >= POSE_INFERENCE_INTERVAL_MS) {
        lastInference = now;
        try {
          const result = landmarker.detectForVideo(video, now);
          onFrameRef.current?.({
            landmarks: result?.landmarks?.[0] ?? null,
            world: result?.worldLandmarks?.[0] ?? null,
            width: video.videoWidth,
            height: video.videoHeight,
            now,
            startedAt: now,
            latencyMs: null,
          });
        } catch (error) {
          fail(error);
          return;
        }
      }
      frameId = requestAnimationFrame(loop);
    };

    async function start() {
      setState({ status: "loading", error: "", delegate: null });
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw Object.assign(new Error("getUserMedia is not supported by this browser."), { name: "NotSupportedError" });
        }
        const media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (!active) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        video.srcObject = stream;
        await video.play();
        if (!active) return;
        const created = await createLandmarker();
        if (!active) {
          created.landmarker.close();
          return;
        }
        landmarker = created.landmarker;
        video.addEventListener("playing", onPlaying);
        video.addEventListener("pause", onPause);
        video.addEventListener("ended", onPause);
        setState({ status: video.paused ? "loading" : "ready", error: "", delegate: created.delegate });
        frameId = requestAnimationFrame(loop);
      } catch (error) {
        fail(error);
      }
    }

    start();
    return () => {
      active = false;
      release();
    };
  }, [enabled, attempt, videoRef]);

  const restart = useCallback(() => setAttempt((count) => count + 1), []);

  return { ...state, restart };
}
