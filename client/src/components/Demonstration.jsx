import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { demoFinger, demoValue, demoYaw } from "../utils/demoPose.js";
import { EXERCISES } from "../utils/exercises.js";
import { createRig } from "../utils/humanRig.js";

// Microsoft Rocketbox characters (MIT), in centimetres. See client/public/avatars/.
const CM = 0.01;
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
const EVERY_MS = 33; // 30 pictures a second is enough, and leaves the camera its time
const loaded = new Map();

async function loadBody(body) {
  const { FBXLoader } = await import("three/examples/jsm/loaders/FBXLoader.js");
  const manager = new THREE.LoadingManager();
  // The file names its own huge textures; ours are smaller and applied below.
  manager.setURLModifier((url) => (/\.tga$/i.test(url) ? BLANK : url));
  manager.addHandler(/\.tga$/i, new THREE.TextureLoader(manager));
  const model = await new FBXLoader(manager).loadAsync(`/avatars/${body}/body.fbx`);
  const textures = new THREE.TextureLoader();
  const [skin, head, hair] = await Promise.all(["body.jpg", "head.jpg", "hair.png"].map(async (file) => {
    const texture = await textures.loadAsync(`/avatars/${body}/${file}`);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }));
  const material = (name) => (name.endsWith("opacity")
    ? new THREE.MeshLambertMaterial({ map: hair, alphaTest: 0.4, side: THREE.DoubleSide })
    : new THREE.MeshLambertMaterial({ map: name.endsWith("head") ? head : skin }));
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.material = [].concat(object.material).map((old) => material(old.name));
    object.frustumCulled = false; // its bounds don't follow the posed arm
  });
  return { model, rig: createRig(model) };
}

function bodyOnce(body) {
  if (!loaded.has(body)) {
    loaded.set(body, loadBody(body).catch((error) => {
      loaded.delete(body); // so it can be tried again
      throw error;
    }));
  }
  return loaded.get(body);
}

// The whole figure from the knees up, or close on the hand.
function Figure({ plan, model, rig }) {
  const { camera, invalidate } = useThree();
  const yaw = demoYaw(plan);
  useEffect(() => {
    const { part, lift } = EXERCISES[plan.exercise];
    const hand = part === "hand";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (value) => { rig.pose(plan, value, EXERCISES[plan.exercise].touch ? demoFinger(performance.now(), plan) : undefined); invalidate(); };
    draw(plan.targetAngle);
    const look = new THREE.Vector3(0, lift ? 1.45 : 1.3, 0); // a shrug is small: come closer
    if (hand) {
      // Mirrored like the figure.
      const at = rig.at(`${plan.side === "right" ? "R" : "L"}_Hand`).multiplyScalar(CM);
      look.set(-at.x, at.y + 0.065, at.z);
    }
    camera.position.set(look.x, look.y, look.z + (hand ? 0.46 : lift ? 1.3 : 2.9));
    camera.lookAt(look);
    if (still) return undefined;
    const timer = window.setInterval(() => { if (!document.hidden) draw(demoValue(performance.now(), plan)); }, EVERY_MS);
    return () => window.clearInterval(timer);
  }, [plan.exercise, plan.side, plan.targetAngle, plan.holdSec, rig, camera, invalidate]);

  // Mirrored, as the patient's own picture is.
  return (
    <group scale={[-1, 1, 1]}>
      <group rotation={[0, yaw, 0]}>
        <primitive object={model} scale={CM} />
      </group>
    </group>
  );
}

// The exercise shown by a person beside the patient's picture. It doesn't watch the patient.
export default function Demonstration({ plan, patientId }) {
  const key = `rehabxr-body:${patientId}`;
  const [body, setBody] = useState(() => localStorage.getItem(key) ?? "female"); // chosen, never guessed from a name
  const [shown, setShown] = useState(null); // { body, model, rig } | { failed }

  useEffect(() => {
    let active = true;
    bodyOnce(body)
      .then((parts) => { if (active) setShown({ body, ...parts }); })
      .catch((error) => {
        console.error("Demonstration failed to load:", error?.message);
        if (active) setShown({ body, failed: true });
      });
    return () => { active = false; };
  }, [body]);

  function choose(next) {
    localStorage.setItem(key, next);
    setBody(next);
  }

  const part = EXERCISES[plan.exercise].part;
  const ready = shown?.body === body && !shown.failed;
  return (
    <div className="demo">
      <p className="demo-title">Demonstration</p>
      <div className="demo-stage">
        <div role="img" aria-label={`Demonstration: ${EXERCISES[plan.exercise].name}, ${plan.side} ${part}`}>
          {ready ? (
            <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ fov: 30, near: 0.05 }}>
              <ambientLight intensity={2} />
              <directionalLight position={[1, 2, 3]} intensity={1.2} />
              <Figure plan={plan} model={shown.model} rig={shown.rig} />
            </Canvas>
          ) : (
            <p className="muted">{shown?.body === body ? "Demonstration unavailable." : "Loading demonstration…"}</p>
          )}
        </div>
      </div>
      <p className="demo-note">Go at your own pace.</p>
      <div className="demo-bodies" role="group" aria-label="Demonstration body">
        {[["female", "Female"], ["male", "Male"]].map(([value, label]) => (
          <button key={value} type="button" className={body === value ? "mode-button active" : "mode-button"} aria-pressed={body === value} onClick={() => choose(value)}>{label}</button>
        ))}
      </div>
    </div>
  );
}
