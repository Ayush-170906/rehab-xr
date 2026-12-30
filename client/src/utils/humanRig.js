// Poses a Rocketbox character (bones named Bip01_…) for one exercise. Everything is worked out
// in the model's own space, so it doesn't matter how the figure is turned or mirrored on screen.
import * as THREE from "three";
import { armDirections } from "./demoPose.js";
import { EXERCISES } from "./exercises.js";

const radians = (degrees) => (degrees * Math.PI) / 180;
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const CURL = [70, 90, 70]; // degrees per joint in a fist

export function createRig(model) {
  const bone = (name) => model.getObjectByName(`Bip01_${name}`);
  const rest = new Map();
  model.traverse((object) => { if (object.isBone) rest.set(object, object.quaternion.clone()); });

  const place = (object) => {
    model.updateWorldMatrix(true, true);
    return object.getWorldPosition(new THREE.Vector3()).applyMatrix4(model.matrixWorld.clone().invert());
  };
  // Turns `joint` by `turn`, a rotation given in the model's space.
  const turnBy = (joint, turn) => {
    const above = new THREE.Quaternion();
    for (let parent = joint.parent; parent && parent !== model; parent = parent.parent) above.premultiply(parent.quaternion);
    joint.quaternion.premultiply(above.clone().invert().multiply(turn).multiply(above));
  };
  const aim = (joint, next, direction) => {
    const now = place(next).sub(place(joint)).normalize();
    turnBy(joint, new THREE.Quaternion().setFromUnitVectors(now, new THREE.Vector3(...direction).normalize()));
  };

  // Just past a finger's last joint: about where its tip is.
  const tipOf = ([, middle, last]) => {
    const end = place(last);
    return end.clone().add(end.sub(place(middle)).multiplyScalar(0.9));
  };

  // Fingers up, palm forward, then each joint bent toward the palm by how closed the hand is.
  // `touch` (0 index to 3 little): `value` is then how close the thumb is to that finger.
  function holdUp(letter, out, value, touch) {
    aim(bone(`${letter}_UpperArm`), bone(`${letter}_Forearm`), [out * 0.25, -1, 0.15]);
    aim(bone(`${letter}_Forearm`), bone(`${letter}_Hand`), [-out * 0.05, 1, 0.45]);
    const hand = bone(`${letter}_Hand`);
    const frame = (up, across) => {
      const y = up.normalize();
      const x = across.sub(y.clone().multiplyScalar(across.dot(y))).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
    };
    const fingers = place(bone(`${letter}_Finger2`)).sub(place(hand));
    // Little finger to index, turned so the palm faces forward: toward the body's middle.
    const across = place(bone(`${letter}_Finger1`)).sub(place(bone(`${letter}_Finger4`)));
    const now = frame(fingers, across);
    const wanted = frame(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-out, 0, 0));
    turnBy(hand, wanted.multiply(now.invert()));

    const share = Math.min(Math.max(value, 0), 100) / 100;
    for (let finger = 1; finger <= 4; finger++) {
      // Touching: only the finger whose turn it is bends, part of the way.
      let closed = 1 - share;
      if (touch !== undefined) closed = finger === touch + 1 ? 0.55 * share : 0;
      const joints = ["", "1", "2"].map((part) => bone(`${letter}_Finger${finger}${part}`));
      // Straight first: the model's hand is slightly curled at rest.
      aim(joints[0], joints[1], [-out * (2.5 - finger) * 0.08, 1, 0]);
      aim(joints[1], joints[2], [-out * (2.5 - finger) * 0.08, 1, 0]);
      let bent = 0;
      joints.forEach((joint, i) => {
        bent += CURL[i] * closed;
        if (i < 2) aim(joint, joints[i + 1], [0, Math.cos(radians(bent)), Math.sin(radians(bent))]);
        else turnBy(joint, new THREE.Quaternion().setFromAxisAngle(X, radians(CURL[i] * closed)));
      });
    }
    if (touch !== undefined) {
      // The thumb's tip travels to the fingertip: each of its joints in turn, a few times over.
      const chain = (name) => ["", "1", "2"].map((part) => bone(`${letter}_${name}${part}`));
      const thumb = ["Finger0", "Finger01", "Finger02"].map((name) => bone(`${letter}_${name}`));
      const goal = tipOf(thumb).lerp(tipOf(chain(`Finger${touch + 1}`)), share);
      for (let pass = 0; pass < 8; pass++) {
        for (const joint of [thumb[1], thumb[0]]) {
          const from = place(joint);
          turnBy(joint, new THREE.Quaternion().setFromUnitVectors(tipOf(thumb).sub(from).normalize(), goal.clone().sub(from).normalize()));
        }
      }
      return;
    }
    // The thumb folds across the palm.
    const closed = 1 - share;
    turnBy(bone(`${letter}_Finger0`), new THREE.Quaternion().setFromAxisAngle(Z, radians(-out * 45 * closed)));
    turnBy(bone(`${letter}_Finger01`), new THREE.Quaternion().setFromAxisAngle(X, radians(35 * closed)));
  }

  return {
    pose(plan, value, touch) {
      rest.forEach((quaternion, object) => object.quaternion.copy(quaternion));
      const { part, lift } = EXERCISES[plan.exercise];
      if (lift) {
        // Both collar bones lift while the arms keep hanging.
        for (const [letter, out] of [["R", -1], ["L", 1]]) {
          const collar = bone(`${letter}_Clavicle`);
          if (collar) turnBy(collar, new THREE.Quaternion().setFromAxisAngle(Z, radians((out * 34 * value) / 100)));
          aim(bone(`${letter}_UpperArm`), bone(`${letter}_Forearm`), [out * 0.15, -1, 0]);
          aim(bone(`${letter}_Forearm`), bone(`${letter}_Hand`), [out * 0.08, -1, 0.1]);
        }
        return;
      }
      const hand = part === "hand";
      for (const [side, letter, out] of [["right", "R", -1], ["left", "L", 1]]) {
        if (hand && side === plan.side) holdUp(letter, out, value, touch);
        else {
          const { upper, fore } = hand
            ? { upper: [out * 0.15, -1, 0], fore: [out * 0.08, -1, 0.1] }
            : armDirections(plan, value)[side];
          aim(bone(`${letter}_UpperArm`), bone(`${letter}_Forearm`), upper);
          aim(bone(`${letter}_Forearm`), bone(`${letter}_Hand`), fore);
        }
      }
    },
    // Where a bone is now, in the model's space.
    at: (name) => place(bone(name)),
  };
}
