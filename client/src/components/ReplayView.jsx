import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { loadReplay } from "../utils/api.js";
import { COLOURS } from "../utils/colours.js";
import { amount, EXERCISES } from "../utils/exercises.js";
import { ARMS } from "../utils/poseMetrics.js";
import { shortDate } from "../utils/redFlags.js";
import { angleLines, errorStarts, HZ, MAX_FRAMES, poseAt, replayLength } from "../utils/replay.js";

const BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]];
const UP = new THREE.Vector3(0, 1, 0);
const MIDDLE = 0.5; // metres above the hips; keeps a raised hand in the picture
const STATES = ["", "Form error", "Above the safe limit"];

const timeText = (seconds) => `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, "0")}`;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Bone({ from, to, active }) {
  const start = new THREE.Vector3(...from);
  const along = new THREE.Vector3(...to).sub(start);
  const length = along.length();
  const thick = active ? 0.032 : 0.018;
  return (
    <mesh
      position={start.addScaledVector(along, 0.5)}
      quaternion={new THREE.Quaternion().setFromUnitVectors(UP, along.normalize())}
      scale={[thick, length, thick]}
    >
      <cylinderGeometry args={[1, 1, 1, 16]} />
      <meshLambertMaterial color={active ? COLOURS.brand : COLOURS.line} />
    </mesh>
  );
}

// The 8 recorded joints and the lines between them, as the camera saw them. Nothing is added.
function Skeleton({ joints, side, turn }) {
  const { shoulder, elbow, wrist } = ARMS[side];
  const arm = [shoulder, elbow, wrist];
  // MediaPipe counts down and away from the camera; Three.js counts up and toward it.
  const points = Object.fromEntries(Object.entries(joints).map(([joint, [x, y, z]]) => [joint, [x, -y, -z]]));
  return (
    <group position={[0, -MIDDLE, 0]} rotation={[0, THREE.MathUtils.degToRad(turn), 0]}>
      {BONES.map(([from, to]) => <Bone key={`${from}-${to}`} from={points[from]} to={points[to]} active={arm.includes(from) && arm.includes(to)} />)}
      {Object.entries(points).map(([joint, position]) => {
        const active = arm.includes(Number(joint));
        return (
          <mesh key={joint} position={position} scale={active ? 0.045 : 0.03}>
            <sphereGeometry args={[1, 24, 16]} />
            <meshLambertMaterial color={active ? COLOURS.brand : COLOURS.line} />
          </mesh>
        );
      })}
    </group>
  );
}

const percent = (value) => `${value * 100}%`;
const level = (angle) => 1 - angle / 180; // from the top

export function Timeline({ frames, session, time }) {
  const last = Math.max(frames.length - 1, 1);
  const lines = useMemo(() => angleLines(frames), [frames]);
  const errors = useMemo(() => errorStarts(frames), [frames]);
  const level100 = (angle) => level(angle) * 100;
  return (
    <div className="replay-track" aria-hidden="true">
      <svg className="replay-line" viewBox={`0 0 ${last} 100`} preserveAspectRatio="none">
        {session.maxSafeAngle && <path d={`M0 ${level100(session.maxSafeAngle)}H${last}`} stroke={COLOURS.fix} strokeWidth="4" />}
        {session.targetAngle && <path d={`M0 ${level100(session.targetAngle)}H${last}`} stroke={COLOURS.ink} strokeWidth="2" strokeDasharray="6 4" />}
        {lines.map((line) => <path key={line[0][0]} d={`M${line.map(([index, angle]) => `${index} ${level100(angle)}`).join("L")}`} stroke={COLOURS.brand} strokeWidth="3" />)}
        <path d={`M${Math.min(time * HZ, last)} 0V100`} stroke={COLOURS.ink} strokeWidth="2" />
      </svg>
      {errors.map(({ index, mark, angle }) => (
        <span key={index} className={mark === 1 ? "replay-mark form" : "replay-mark"} style={{ left: percent(index / last), top: percent(level(angle)) }} />
      ))}
    </div>
  );
}

// The clock a replay runs on; the comparison shares one between two of them.
export function useClock(length) {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    if (!playing) return undefined;
    let last = null;
    let request = requestAnimationFrame(function tick(now) {
      // A hidden tab stops the clock; coming back must not jump ahead.
      const passed = last === null ? 0 : Math.min(now - last, 100);
      last = now;
      setTime((before) => Math.min(before + (passed / 1000) * speed, length));
      request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [playing, speed, length]);
  useEffect(() => { if (time >= length) setPlaying(false); }, [time, length]);

  function toggle() {
    if (!playing && time >= length) setTime(0);
    setPlaying(!playing);
  }
  const seek = (to) => { setPlaying(false); setTime(to); };
  return { time, playing, speed, setSpeed, toggle, seek };
}

// The moving skeleton with the angle and the form mark of that moment.
export function Stage({ frames, session, time, turn }) {
  const pose = poseAt(frames, time);
  return (
    <div className="replay-stage">
      <div role="img" aria-label="Skeleton of the shoulders, arms and hips" style={{ height: "100%" }}>
        <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: [0, 0, 2.4], fov: 32 }}>
          <ambientLight intensity={1.6} />
          <directionalLight position={[1, 2, 3]} intensity={1.6} />
          {pose && <Skeleton joints={pose.joints} side={session.side ?? "right"} turn={turn} />}
        </Canvas>
      </div>
      <div className="replay-reading">
        <p className="replay-angle">{pose ? amount(session.exercise, pose.angle) : "–"}</p>
        <p className="replay-state">{pose ? STATES[pose.mark] : "Not tracked"}</p>
      </div>
    </div>
  );
}

export function ReplayKey() {
  return (
    <p className="chart-key">
      <span className="key-line reach" /> Angle
      <span className="key-line target" /> Target
      <span className="key-line limit" /> Safe limit
      <span className="replay-mark form" /> Form error
      <span className="replay-mark" /> Above the safe limit
    </p>
  );
}

export function ReplayControls({ clock, length, turn, onTurn }) {
  return (
    <div className="replay-controls">
      <button type="button" className="primary-button" onClick={clock.toggle}>{clock.playing ? "Pause" : "Play"}</button>
      <span className="replay-time">{timeText(clock.time)} of {timeText(length)}</span>
      <div role="group" aria-label="Speed">
        {[0.5, 1].map((value) => (
          <button key={value} type="button" className={clock.speed === value ? "mode-button active" : "mode-button"} aria-pressed={clock.speed === value} onClick={() => clock.setSpeed(value)}>{value}×</button>
        ))}
      </div>
      <label>Turn view <input type="range" min={-90} max={90} step={5} value={turn} aria-valuetext={`${turn} degrees`} onChange={(event) => onTurn(Number(event.target.value))} /></label>
    </div>
  );
}

function Player({ frames, session }) {
  const length = replayLength(frames);
  const clock = useClock(length);
  const [turn, setTurn] = useState(0);
  const { time } = clock;
  const pose = poseAt(frames, time);
  const state = pose ? STATES[pose.mark] : "";
  return (
    <>
      <Stage frames={frames} session={session} time={time} turn={turn} />
      <div>
        <Timeline frames={frames} session={session} time={time} />
        <input type="range" min={0} max={length} step={0.1} value={time} aria-label="Time" aria-valuetext={`${timeText(time)}, ${pose ? amount(session.exercise, pose.angle) : "not tracked"}${state ? `, ${state}` : ""}`} onChange={(event) => clock.seek(Number(event.target.value))} />
        <ReplayKey />
      </div>
      <ReplayControls clock={clock} length={length} turn={turn} onTurn={setTurn} />
    </>
  );
}

export default function ReplayView({ session, name, onBack }) {
  const [frames, setFrames] = useState(undefined); // undefined: loading, null: couldn't load
  const [attempt, setAttempt] = useState(0);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);

  useEffect(() => {
    let active = true;
    setFrames(undefined);
    loadReplay(session).then((loaded) => { if (active) setFrames(loaded); }, () => { if (active) setFrames(null); });
    return () => { active = false; };
  }, [session, attempt]);

  const exercise = EXERCISES[session.exercise]?.name ?? session.exercise;
  return (
    <section aria-labelledby="replay-title">
      <div className="replay-heading">
        <button type="button" className="secondary-button" onClick={onBack}>Back</button>
        <div>
          <h1 id="replay-title" ref={heading} tabIndex={-1}>{name}, {shortDate(session.createdAt)}</h1>
          <p className="muted">{exercise}{session.side && `, ${session.side} ${EXERCISES[session.exercise]?.part ?? "arm"}`}</p>
        </div>
        {/* Always in view, so a made-up movement is never taken for a real one. */}
        <p className="replay-label">{session.sample ? "Sample movement, not a recording." : "Joint positions only. No video was recorded."}</p>
      </div>
      <div className="panel replay">
        {frames === undefined && <p className="muted">Loading…</p>}
        {frames === null && (
          <div role="alert">
            <p className="camera-error">Couldn't load the replay. Check the API.</p>
            <button type="button" className="secondary-button" onClick={() => setAttempt(attempt + 1)}>Try again</button>
          </div>
        )}
        {frames && <Player frames={frames} session={session} />}
        {frames && session.durationSec * HZ > MAX_FRAMES && <p className="muted">Only the first 3 minutes of the session were recorded.</p>}
      </div>
    </section>
  );
}
