import * as THREE from 'three';
import { loadModel, loadEnvironment } from '../world/loaders.js';
import { prepareModel } from '../world/prepareModel.js';
import { createKeyLight, createRimLight, createShadowCatcher } from '../world/lighting.js';
import { device } from '../utils/device.js';
import { OBJECT_ANCHOR, FLOOR_Y } from '../config/world.js';

/**
 * 02 — The Forgotten Object (3D part)
 *
 * A photograph in a carved oval frame appears inside the same beam of
 * light we walked toward at the entrance — the empty spot is no longer
 * empty. It floats, turns slowly, leans toward the mouse, and finally
 * rises out of the light into darkness.
 *
 * Asset: "Hanging Picture Frame 03" by James Ray Cock, Poly Haven, CC0.
 */

// Where the object floats: inside the beam, above the floor (see config/world.js).
const ANCHOR = new THREE.Vector3(OBJECT_ANCHOR.x, OBJECT_ANCHOR.y, OBJECT_ANCHOR.z);

// Full-strength values; `state.reveal` (0 → 1) scales them.
const LIGHT = {
  key: 42,
  rim: 1.4,
  environment: 0.28,
};

export function createObjectScene(stage) {
  const group = new THREE.Group();
  group.name = 'forgotten-object';
  group.position.copy(ANCHOR);
  group.visible = false;
  stage.scene.add(group);

  // `pivot` carries all motion (float, turn, mouse lean) so the lights
  // and shadow floor stay still while the object moves.
  const pivot = new THREE.Group();
  group.add(pivot);

  // --- Lighting -------------------------------------------------------------
  const key = createKeyLight({ intensity: 0 });
  key.position.set(0.9, 3.3, 2.6); // above, slightly right, in front
  key.target = group;
  group.add(key);

  const rim = createRimLight({ intensity: 0 });
  rim.position.set(-2.2, 2.4, -2.5); // behind-left
  rim.target = group;
  group.add(rim);

  const shadowFloor = createShadowCatcher({ opacity: 0.6 });
  shadowFloor.position.y = FLOOR_Y - ANCHOR.y;
  group.add(shadowFloor);

  // --- Animatable state -----------------------------------------------------
  const state = {
    reveal: 0, // 0 = in darkness, 1 = fully lit
    rise: -0.6, // vertical offset while materialising
    turn: -0.45, // scroll-driven rotation (radians)
    leave: 0, // 0 = here, 1 = gone up into the dark
  };

  // --- Loading --------------------------------------------------------------
  let loaded = false;

  async function load() {
    const [model, environment] = await Promise.all([
      loadModel('models/photograph-frame.glb'),
      loadEnvironment('hdri/studio_small_09_1k.hdr', stage.renderer),
    ]);

    // Reflections only — the HDRI is never shown as a background.
    stage.scene.environment = environment;
    stage.scene.environmentIntensity = 0;

    const prepared = prepareModel(model, { height: device.isSmall ? 1.1 : 1.2 });
    pivot.add(prepared.object);
    loaded = true;
  }

  // --- Per-frame update -----------------------------------------------------
  function update(time) {
    const r = state.reveal;

    // Always written — even on the frame we hide. If the scroll jumps past
    // this room in one step, `r` goes straight to 0, and an early return
    // would leave the scene-wide reflections switched on for every later room.
    key.intensity = LIGHT.key * r;
    rim.intensity = LIGHT.rim * r;
    stage.scene.environmentIntensity = LIGHT.environment * r;

    group.visible = loaded && r > 0.001;
    if (!group.visible) return;

    // Floating: slow breathing up and down, never perfectly still.
    const float = Math.sin(time * 0.6) * 0.045;
    pivot.position.y = state.rise + float + state.leave * 2.8;

    // Rotation = scroll turn + idle sway + a gentle lean toward the mouse.
    const { pointer } = stage;
    pivot.rotation.set(
      -pointer.y * 0.14 + Math.sin(time * 0.31) * 0.03 + state.leave * 0.6,
      state.turn + Math.sin(time * 0.23) * 0.09 + pointer.x * 0.22,
      Math.sin(time * 0.4) * 0.02
    );
  }

  stage.onUpdate(update);

  return { group, state, load };
}
