import { Canvas } from "@react-three/fiber";
import { useMemo } from "react";

function TargetRing({ angle, targetAngle }) {
  const currentY = useMemo(() => -0.75 + (Math.min(Math.max(angle, 0), 180) / 180) * 2.4, [angle]);
  const targetY = -0.75 + (Math.min(Math.max(targetAngle, 0), 180) / 180) * 2.4;
  return (
    <>
      <ambientLight intensity={1.2} />
      <pointLight position={[2, 2, 4]} intensity={3} color="#41e0c0" />
      <mesh position={[0, targetY, -0.1]} rotation={[0.2, 0.25, 0]}>
        <torusGeometry args={[0.54, 0.045, 16, 80]} />
        <meshStandardMaterial color="#b9c9d2" emissive="#53616a" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0, currentY, 0.15]} rotation={[0.2, 0.25, 0]}>
        <torusGeometry args={[0.43, 0.07, 16, 80]} />
        <meshStandardMaterial color="#46e6c1" emissive="#17a887" emissiveIntensity={1.15} />
      </mesh>
      <mesh position={[0, currentY, 0.15]}>
        <sphereGeometry args={[0.105, 24, 24]} />
        <meshStandardMaterial color="#ffffff" emissive="#46e6c1" emissiveIntensity={1} />
      </mesh>
    </>
  );
}

export default function XRScene({ angle = 75, targetAngle = 120 }) {
  return (
    <div className="xr-canvas-wrap" role="img" aria-label={`3D reach target. Current arm angle ${Math.round(angle)} degrees, goal ${targetAngle} degrees.`}>
      <Canvas camera={{ position: [0, 0, 6], fov: 45 }} dpr={[1, 1.5]}>
        <TargetRing angle={angle} targetAngle={targetAngle} />
      </Canvas>
      <span className="scene-label current-label">YOUR REACH · {Math.round(angle)}°</span>
      <span className="scene-label goal-label">GOAL · {targetAngle}°</span>
    </div>
  );
}
