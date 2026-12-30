import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";

const ringHeight = (angle) => -0.75 + (Math.min(Math.max(angle, 0), 180) / 180) * 2.4;

function TargetRing({ angleRef, targetAngle }) {
  const reachRef = useRef(null);
  // Read the angle every rendered frame, without re-rendering React.
  useFrame(() => {
    if (reachRef.current) reachRef.current.position.y = ringHeight(angleRef.current);
  });
  return (
    <>
      <ambientLight intensity={1.2} />
      <pointLight position={[2, 2, 4]} intensity={3} color="#41e0c0" />
      <mesh position={[0, ringHeight(targetAngle), -0.1]} rotation={[0.2, 0.25, 0]}>
        <torusGeometry args={[0.54, 0.045, 16, 80]} />
        <meshStandardMaterial color="#b9c9d2" emissive="#53616a" emissiveIntensity={0.3} />
      </mesh>
      <group ref={reachRef} position={[0, ringHeight(0), 0.15]}>
        <mesh rotation={[0.2, 0.25, 0]}>
          <torusGeometry args={[0.43, 0.07, 16, 80]} />
          <meshStandardMaterial color="#46e6c1" emissive="#17a887" emissiveIntensity={1.15} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.105, 24, 24]} />
          <meshStandardMaterial color="#ffffff" emissive="#46e6c1" emissiveIntensity={1} />
        </mesh>
      </group>
    </>
  );
}

export default function XRScene({ angle = 0, angleRef, targetAngle = 120 }) {
  return (
    <div className="xr-canvas-wrap" role="img" aria-label={`3D reach target. Current arm angle ${Math.round(angle)} degrees, goal ${targetAngle} degrees.`}>
      <Canvas camera={{ position: [0, 0, 6], fov: 45 }} dpr={[1, 1.5]}>
        <TargetRing angleRef={angleRef} targetAngle={targetAngle} />
      </Canvas>
      <span className="scene-label current-label">YOUR REACH · {Math.round(angle)}°</span>
      <span className="scene-label goal-label">GOAL · {targetAngle}°</span>
    </div>
  );
}
