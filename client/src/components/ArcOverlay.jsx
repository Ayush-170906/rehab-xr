import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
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
const COLOURS = { normal: "#ffffff", near: "#f59e0b", good: "#10b981", done: "#10b981", fix: "#ffffff", over: "#ffffff" };
const CLOSE_MS = 400; // the ring closes when the target is reached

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
  const closedRef = useRef(0);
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
      disc: new THREE.CircleGeometry(0.09, 48),
      stroke: new THREE.PlaneGeometry(36, 8),
    };
  }, []);
  useEffect(() => () => Object.values(geometry).forEach((shape) => shape.dispose()), [geometry]);

  const keep = (index) => (material) => { materials.current[index] = material; };

  useFrame((_, delta) => {
    const data = arcRef.current;
    const age = data ? performance.now() - data.seenAt : Infinity;
    const opacity = Math.max(0, Math.min(1, 1 - (age - LOST_MS) / FADE_MS));
    const [targetLabel, limitLabel] = labels.map((label) => label.current);
    group.current.visible = opacity > 0;
    if (targetLabel) targetLabel.style.opacity = opacity;
    if (limitLabel) limitLabel.style.opacity = opacity;
    if (!data || opacity === 0) {
      cross.current.visible = false;
      return;
    }

    const { arc, video, value, tone, plan, fix } = data;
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

    // The ring fills as the target is reached.
    closedRef.current = tone === "good" || tone === "done" ? Math.min(1, closedRef.current + (delta * 1000) / CLOSE_MS) : 0;
    disc.current.position.set(...local(targetAngle));
    disc.current.scale.setScalar(closedRef.current);

    // A red cross on the joint that needs attention.
    cross.current.visible = Boolean(fix);
    if (fix) {
      const joint = videoToOverlay(fix, video, size);
      cross.current.position.set(joint.x - size.width / 2, size.height / 2 - joint.y, 1);
    }

    materials.current.forEach((material) => { if (material) material.opacity = opacity * (material.userData.base ?? 1); });
    fillMaterial.current.color.set(COLOURS[tone] ?? COLOURS.normal);
    ringMaterial.current.color.set(COLOURS[tone] ?? COLOURS.normal);

    // Labels are plain text, so they are never mirrored.
    const at = (degrees, reach) => {
      const turn = rotation + flip * radians(degrees);
      return { x: x + reach * Math.cos(turn), y: y + reach * Math.sin(turn) };
    };
    const target = at(targetAngle, length * 1.22);
    let limit = at(maxSafeAngle, length * 1.22);
    if (Math.hypot(limit.x - target.x, limit.y - target.y) < LABEL_GAP * 2) limit = at(maxSafeAngle, length * 1.45);
    const put = (element, point, text) => {
      if (!element) return;
      if (element.textContent !== text) element.textContent = text;
      const left = Math.min(Math.max(point.x, 30), size.width - 40);
      const top = Math.min(Math.max(point.y, 14), size.height - 14);
      element.style.transform = `translate(${left}px, ${top}px) translate(-50%, -50%)`;
    };
    put(targetLabel, target, `${targetAngle}°`);
    put(limitLabel, limit, `${maxSafeAngle}° limit`);
  });

  return (
    <>
    <group ref={group} visible={false}>
      <mesh geometry={geometry.track} renderOrder={1}>
        <meshBasicMaterial ref={keep(0)} color="#ffffff" userData={{ base: 0.55 }} {...flat} />
      </mesh>
      <mesh geometry={geometry.fill} renderOrder={2}>
        <meshBasicMaterial ref={(material) => { keep(1)(material); fillMaterial.current = material; }} {...flat} />
      </mesh>
      <mesh geometry={geometry.over} renderOrder={3}>
        <meshBasicMaterial ref={keep(2)} color="#ef4444" {...flat} />
      </mesh>
      <mesh ref={ring} geometry={geometry.ring} renderOrder={4}>
        <meshBasicMaterial ref={(material) => { keep(3)(material); ringMaterial.current = material; }} {...flat} />
      </mesh>
      <mesh ref={bar} geometry={geometry.bar} renderOrder={5}>
        <meshBasicMaterial ref={keep(4)} color="#ef4444" {...flat} />
      </mesh>
      <mesh ref={disc} geometry={geometry.disc} renderOrder={4}>
        <meshBasicMaterial ref={keep(5)} color="#10b981" {...flat} />
      </mesh>
    </group>
    <group ref={cross} visible={false}>
      {[Math.PI / 4, -Math.PI / 4].map((turn) => (
        <mesh key={turn} geometry={geometry.stroke} rotation={[0, 0, turn]} renderOrder={6}>
          <meshBasicMaterial color="#ef4444" {...flat} />
        </mesh>
      ))}
    </group>
    </>
  );
}

// `arcRef.current` is { arc, video, value, tone, plan, fix, seenAt } or null, written on every pose.
export default function ArcOverlay({ arcRef }) {
  const targetLabel = useRef(null);
  const limitLabel = useRef(null);
  return (
    <div className="arc-overlay" aria-hidden="true">
      <Canvas orthographic dpr={[1, 1.5]} camera={{ position: [0, 0, 100], zoom: 1 }}>
        <Arc arcRef={arcRef} labels={[targetLabel, limitLabel]} />
      </Canvas>
      <span ref={targetLabel} className="arc-label" style={{ opacity: 0 }} />
      <span ref={limitLabel} className="arc-label limit" style={{ opacity: 0 }} />
    </div>
  );
}
