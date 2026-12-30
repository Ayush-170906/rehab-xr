import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { armDirections, demoValue, demoYaw } from "./demoPose.js";
import { createRig } from "./humanRig.js";
import { completePlan, EXERCISES } from "./exercises.js";

const ARMS_ONLY = Object.keys(EXERCISES).filter((id) => EXERCISES[id].part === "arm");
const near = (actual, expected, by = 0.5) => assert.ok(Math.abs(actual - expected) <= by, `${actual} is not ${expected}`);
const between = (a, b) => (new THREE.Vector3(...a).angleTo(new THREE.Vector3(...b)) * 180) / Math.PI;
const DOWN = [0, -1, 0];

test("the working arm makes the angle the app would measure", () => {
  for (const exercise of ARMS_ONLY) {
    for (const side of ["left", "right"]) {
      for (const value of [10, 60, 110]) {
        const { upper, fore } = armDirections(completePlan({ exercise, side }), value)[side];
        if (EXERCISES[exercise].pivot === "elbow") {
          near(between(upper, DOWN), (EXERCISES[exercise].upperShare ?? 0) * value);
          near(between(upper, fore), value);
        } else {
          near(between(upper, DOWN), value);
          near(between(upper, fore), 0);
        }
      }
    }
  }
});

test("flexion goes forward, abduction goes out to its own side", () => {
  // In the model, forward is +z and its own right side is -x.
  assert.ok(armDirections(completePlan({ exercise: "shoulder-flexion", side: "right" }), 90).right.upper[2] > 0.99);
  assert.ok(armDirections(completePlan({ exercise: "shoulder-abduction", side: "right" }), 90).right.upper[0] < -0.99);
  assert.ok(armDirections(completePlan({ exercise: "shoulder-abduction", side: "left" }), 90).left.upper[0] > 0.99);
});

test("the other arm hangs still", () => {
  const plan = completePlan({ exercise: "shoulder-abduction", side: "right" });
  assert.deepEqual(armDirections(plan, 10).left, armDirections(plan, 120).left);
});

test("on the mirrored screen the figure stands the way the patient does", () => {
  // Where a direction of the model ends up on screen: turned, then mirrored.
  const onScreen = (plan, direction) => {
    const turned = new THREE.Vector3(...direction).applyAxisAngle(new THREE.Vector3(0, 1, 0), demoYaw(plan));
    return [-turned.x, turned.y, turned.z];
  };
  const facing = completePlan({ exercise: "shoulder-abduction", side: "right" });
  assert.ok(onScreen(facing, [-1, 0, 0])[0] > 0.9, "right arm on the right");
  for (const [side, faces] of [["right", -1], ["left", 1]]) {
    const plan = completePlan({ exercise: "shoulder-flexion", side });
    assert.equal(Math.sign(onScreen(plan, [0, 0, 1])[0]), faces, `${side} arm: the way it faces`);
    assert.ok(onScreen(plan, [side === "right" ? -1 : 1, 0, 0])[2] > 0.9, `${side} arm is nearest`);
  }
});

test("the demonstration repeats and never goes past the target", () => {
  const plan = completePlan({ exercise: "shoulder-flexion", targetAngle: 90 });
  const values = Array.from({ length: 200 }, (_, i) => demoValue(i * 100, plan));
  assert.ok(Math.max(...values) <= 90 && Math.max(...values) > 89);
  assert.ok(Math.min(...values) < 10);
});

// A stand-in for the model: the same bone names, arms out at 45 degrees, fingers straight on.
function skeleton() {
  const model = new THREE.Group();
  const bone = (name, parent, x, y, z) => {
    const made = new THREE.Bone();
    made.name = name;
    made.position.set(x, y, z);
    parent.add(made);
    return made;
  };
  for (const [letter, s] of [["R", -1], ["L", 1]]) {
    const upper = bone(`Bip01_${letter}_UpperArm`, model, s * 20, 140, 0);
    const fore = bone(`Bip01_${letter}_Forearm`, upper, s * 20, -20, 0);
    const hand = bone(`Bip01_${letter}_Hand`, fore, s * 17, -17, 8);
    for (let finger = 0; finger < 5; finger++) {
      const across = finger === 0 ? 4 : 3 - finger * 1.5;
      const first = bone(`Bip01_${letter}_Finger${finger}`, hand, s * 4, -4, across);
      const second = bone(`Bip01_${letter}_Finger${finger}1`, first, s * 2.5, -2.5, 0);
      bone(`Bip01_${letter}_Finger${finger}2`, second, s * 2, -2, 0);
    }
  }
  model.updateMatrixWorld(true);
  return model;
}
const along = (model, from, to) => {
  model.updateMatrixWorld(true);
  const at = (name) => model.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  return at(to).sub(at(from)).normalize().toArray();
};

test("the rig turns the bones to the wanted directions, again and again", () => {
  const model = skeleton();
  const rig = createRig(model);
  const plan = completePlan({ exercise: "shoulder-flexion", side: "right" });
  for (const value of [120, 30, 90]) {
    rig.pose(plan, value);
    near(between(along(model, "Bip01_R_UpperArm", "Bip01_R_Forearm"), DOWN), value);
    near(between(along(model, "Bip01_R_Forearm", "Bip01_R_Hand"), along(model, "Bip01_R_UpperArm", "Bip01_R_Forearm")), 0);
  }
});

test("the hand is held up with its palm forward, and closes with the value", () => {
  for (const side of ["left", "right"]) {
    const model = skeleton();
    const rig = createRig(model);
    const plan = completePlan({ exercise: "hand-grip", side });
    const letter = side === "right" ? "R" : "L";
    rig.pose(plan, 100);
    const open = along(model, `Bip01_${letter}_Finger2`, `Bip01_${letter}_Finger22`);
    assert.ok(open[1] > 0.95, "fingers point up");
    // Index on the side toward the middle of the body, little finger on the outside.
    const across = along(model, `Bip01_${letter}_Finger4`, `Bip01_${letter}_Finger1`);
    assert.equal(Math.sign(across[0]), side === "right" ? 1 : -1);
    rig.pose(plan, 0);
    const closed = along(model, `Bip01_${letter}_Finger21`, `Bip01_${letter}_Finger22`);
    assert.ok(closed[2] > 0.3 || closed[1] < 0, "fingers curl toward the palm side");
    assert.ok(between(open, closed) > 90);
  }
});
