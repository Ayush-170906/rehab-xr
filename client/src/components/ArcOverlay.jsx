import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { COLOURS } from "../utils/colours.js";
import { EXERCISES } from "../utils/exercises.js";
import { ghostAngle, ghostShown } from "../utils/ghost.js";
import { placeArc, videoToOverlay } from "../utils/overlayMath.js";

// Everything is built once in "unit arm" space: 0 degrees points right and degrees turn
// clockwise. One group then places, turns and sizes it on the patient.
const SEGMENTS = 180; // one per degree
const SIDES = 8;
const LOST_MS = 300;
const FADE_MS = 300;
const LABEL_GAP = 24;

const radians = (degrees) => (degrees * Math.PI) / 180;
const local = (degrees, radius = 1) => [Math.cos(radians(degrees)) * radius, -Math.sin(radians(degrees)) * radius, 0];
const TONE = {
  normal: COLOURS.surface, near: COLOURS.near, good: COLOURS.good, done: COLOURS.good, fix: COLOURS.surface, over: COLOURS.surface,
};
const CLOSE_MS = 400; // the ring closes when the target is reached
const GHOST_OPACITY = 0.4;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

class HalfCircle extends THREE.Curve {
  getPoint(share, target = new THREE.Vector3()) {
    return target.set(...local(share * 180));
  }
}

// Draws only the part of a tube between two angles.
function reveal(geometry, from, to) {
  const start = Math.round(Math.min(Math.max(from, 0), 180));
  const end = Math.round(Math.min(Math.max(to, start), 180));
  geometry.setDrawRange(start * SIDES * 6, (end - start) * SIDES * 6);
}

const flat = { transparent: true, depthTest: false, side: THREE.DoubleSide, toneMapped: false };

function Arc({ arcRef, labels }) {
  const size = useThree((state) => state.size);
  const group = useRef(null);
  const ring = useRef(null);
  const bar = useRef(null);
  const disc = useRef(null);
  const cross = useRef(null);
  const notch = useRef(null);
  const closedRef = useRef(0);
  const ghost = useRef(null);
  const ghostMaterial = useRef(null);
  const ghostState = useRef({ opacity: 0, since: 0, restingSince: null });
  const [still] = useState(reducedMotion);
  const materials = useRef([]);
  const fillMaterial = useRef(null);
  const ringMaterial = useRef(null);

  const geometry = useMemo(() => {
    const curve = new HalfCircle();
    return {
      track: new THREE.TubeGeometry(curve, SEGMENTS, 0.008, SIDES),
      fill: new THREE.TubeGeometry(curve, SEGMENTS, 0.022, SIDES),
      over: new THREE.TubeGeometry(curve, SEGMENTS, 0.026, SIDES),
      ring: new THREE.TorusGeometry(0.09, 0.016, 12, 48),
      bar: new THREE.PlaneGeometry(0.2, 0.04),
      notch: new THREE.PlaneGeometry(0.12, 0.02),
      disc: new THREE.CircleGeometry(0.09, 48),
      limb: new THREE.PlaneGeometry(1, 0.09).translate(0.5, 0, 0),
      hand: new THREE.CircleGeometry(0.075, 32).translate(1, 0, 0),
      stroke: new THREE.PlaneGeometry(36, 8),
    };
  }, []);
  useEffect(() => () => Object.values(geometry).forEach((shape) => shape.dispose()), [geometry]);

  const keep = (index) => (material) => { materials.current[index] = material; };

  useFrame((_, delta) => {
    const data = arcRef.current;
    const age = data ? performance.now() - data.seenAt : Infinity;
    const opacity = Math.max(0, Math.min(1, 1 - (age - LOST_MS) / FADE_MS));
    const [targetLabel, limitLabel, bestLabel] = labels.map((label) => label.current);
    group.current.visible = opacity > 0;
    if (targetLabel) targetLabel.style.opacity = opacity;
    if (limitLabel) limitLabel.style.opacity = opacity;
    // Next to the target the number would crowd the ring; the notch alone shows it there.
    const nearTarget = data?.best == null || Math.abs(data.best - data.plan.targetAngle) < 8;
    if (bestLabel) bestLabel.style.opacity = nearTarget ? 0 : opacity;
    if (!data || opacity === 0) {
      cross.current.visible = false;
      return;
    }

    const { arc, video, value, tone, plan, fix, best, check } = data;
    // A range check asks for what is comfortable, so no target is shown.
    ring.current.visible = !check;
    disc.current.visible = !check;
    if (check && targetLabel) targetLabel.style.opacity = 0;
    const { x, y, length, rotation, flip } = placeArc(arc, video, size);
    const { targetAngle, maxSafeAngle } = plan;
    group.current.position.set(x - size.width / 2, size.height / 2 - y, 0);
    group.current.rotation.z = -rotation;
    group.current.scale.set(length, length * flip, length);

    reveal(geometry.track, 0, maxSafeAngle);
    reveal(geometry.fill, 0, Math.min(value, maxSafeAngle));
    reveal(geometry.over, maxSafeAngle, value);
    ring.current.position.set(...local(targetAngle));
    bar.current.position.set(...local(maxSafeAngle));
    bar.current.rotation.z = -radians(maxSafeAngle);
    notch.current.visible = best != null;
    if (best != null) {
      notch.current.position.set(...local(best));
      notch.current.rotation.z = -radians(best);
    }

    // The ghost arm shows the movement while the patient rests.
    const now = performance.now();
    const state = ghostState.current;
    const { rest } = EXERCISES[plan.exercise];
    if (value > rest + 15) state.restingSince = null;
    else state.restingSince ??= now;
    const wanted = !check && ghostShown({
      reps: data.reps,
      value,
      rest,
      restingMs: state.restingSince === null ? 0 : now - state.restingSince,
    });
    if (wanted && state.opacity === 0) state.since = now;
    state.opacity = Math.max(0, Math.min(1, state.opacity + ((wanted ? 1 : -1) * delta * 1000) / CLOSE_MS));
    ghost.current.visible = state.opacity > 0;
    // Reduced motion: a still arm at the target instead of a moving one.
    ghost.current.rotation.z = -radians(still ? targetAngle : ghostAngle(now - state.since, targetAngle));
    ghostMaterial.current.opacity = opacity * state.opacity * GHOST_OPACITY;

    // The ring fills as the target is reached.
    const reached = tone === "good" || tone === "done";
    closedRef.current = reached ? Math.min(1, still ? 1 : closedRef.current + (delta * 1000) / CLOSE_MS) : 0;
    disc.current.position.set(...local(targetAngle));
    disc.current.scale.setScalar(closedRef.current);

    // A red cross on the joint that needs attention.
    cross.current.visible = Boolean(fix);
    if (fix) {
      const joint = videoToOverlay(fix, video, size);
      cross.current.position.set(joint.x - size.width / 2, size.height / 2 - joint.y, 1);
    }

    materials.current.forEach((material) => { if (material) material.opacity = opacity * (material.userData.base ?? 1); });
    fillMaterial.current.color.set(TONE[tone] ?? TONE.normal);
    ringMaterial.current.color.set(TONE[tone] ?? TONE.normal);

    // Labels are plain text, so they are never mirrored.
    const at = (degrees, reach) => {
      const turn = rotation + flip * radians(degrees);
      return { x: x + reach * Math.cos(turn), y: y + reach * Math.sin(turn) };
    };
    // A fixed distance outside the arc, so a short forearm doesn't leave labels on the ring.
    const outside = length + Math.max(length * 0.1, LABEL_GAP * 1.5);
    const target = at(targetAngle, outside);
    let limit = at(maxSafeAngle, outside);
    if (Math.hypot(limit.x - target.x, limit.y - target.y) < LABEL_GAP * 2) limit = at(maxSafeAngle, outside + LABEL_GAP * 1.6);
    const put = (element, point, text) => {
      if (!element) return;
      if (element.textContent !== text) element.textContent = text;
      const left = Math.min(Math.max(point.x, 30), size.width - 40);
      const top = Math.min(Math.max(point.y, 14), size.height - 14);
      element.style.transform = `translate(${left}px, ${top}px) translate(-50%, -50%)`;
    };
    put(targetLabel, target, `${targetAngle}°`);
    put(limitLabel, limit, `${maxSafeAngle}° limit`);
    // Inside the arc, so it never sits on the other two labels.
    if (best != null) put(bestLabel, at(best, Math.max(length - LABEL_GAP * 1.8, length * 0.5)), `Best ${best}°`);
  });

  return (
    <>
    <group ref={group} visible={false}>
      <group ref={ghost} visible={false}>
        <mesh geometry={geometry.limb}>
          <meshBasicMaterial ref={ghostMaterial} color={COLOURS.surface} {...flat} />
        </mesh>
        <mesh geometry={geometry.hand}>
          <meshBasicMaterial color={COLOURS.surface} {...flat} opacity={0.25} />
        </mesh>
      </group>
      <mesh geometry={geometry.track} renderOrder={1}>
        <meshBasicMaterial ref={keep(0)} color={COLOURS.surface} userData={{ base: 0.55 }} {...flat} />
      </mesh>
      <mesh geometry={geometry.fill} renderOrder={2}>
        <meshBasicMaterial ref={(material) => { keep(1)(material); fillMaterial.current = material; }} {...flat} />
      </mesh>
      <mesh geometry={geometry.over} renderOrder={3}>
        <meshBasicMaterial ref={keep(2)} color={COLOURS.fix} {...flat} />
      </mesh>
      <mesh ref={ring} geometry={geometry.ring} renderOrder={4}>
        <meshBasicMaterial ref={(material) => { keep(3)(material); ringMaterial.current = material; }} {...flat} />
      </mesh>
      <mesh ref={bar} geometry={geometry.bar} renderOrder={5}>
        <meshBasicMaterial ref={keep(4)} color={COLOURS.fix} {...flat} />
      </mesh>
      <mesh ref={notch} geometry={geometry.notch} renderOrder={5}>
        <meshBasicMaterial ref={keep(6)} color={COLOURS.surface} {...flat} />
      </mesh>
      <mesh ref={disc} geometry={geometry.disc} renderOrder={4}>
        <meshBasicMaterial ref={keep(5)} color={COLOURS.good} {...flat} />
      </mesh>
    </group>
    <group ref={cross} visible={false}>
      {[Math.PI / 4, -Math.PI / 4].map((turn) => (
        <mesh key={turn} geometry={geometry.stroke} rotation={[0, 0, turn]} renderOrder={6}>
          <meshBasicMaterial color={COLOURS.fix} {...flat} />
        </mesh>
      ))}
    </group>
    </>
  );
}

// `arcRef.current` is { arc, video, value, reps, tone, plan, best, fix, seenAt } or null, written on every pose.
export default function ArcOverlay({ arcRef }) {
  const targetLabel = useRef(null);
  const limitLabel = useRef(null);
  const bestLabel = useRef(null);
  return (
    <div className="arc-overlay" aria-hidden="true">
      <Canvas orthographic dpr={[1, 1.5]} camera={{ position: [0, 0, 100], zoom: 1 }}>
        <Arc arcRef={arcRef} labels={[targetLabel, limitLabel, bestLabel]} />
      </Canvas>
      <span ref={targetLabel} className="arc-label" style={{ opacity: 0 }} />
      <span ref={limitLabel} className="arc-label limit" style={{ opacity: 0 }} />
      <span ref={bestLabel} className="arc-label best" style={{ opacity: 0 }} />
    </div>
  );
}
