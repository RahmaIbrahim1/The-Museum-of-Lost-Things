import * as THREE from 'three';
import { loadEnvironment } from '../world/loaders.js';
import { loadPaperTextures } from '../world/paper.js';
import { createClock } from '../world/clock.js';
import { createDust } from '../world/dust.js';
import { createLightShaft } from '../world/lightShaft.js';
import { createKeyLight, createRimLight } from '../world/lighting.js';
import { TIME_ROOM } from '../config/world.js';
import { device } from '../utils/device.js';

/**
 * 04 — The Room of Time (3D part)
 *
 * A large surreal clock suspended in darkness, lit by one warm spotlight
 * that throws the hands' shadows across the paper dial, a cool rim light,
 * a thin shaft of light from above, and dust that RISES — time running
 * the wrong way.
 *
 * The clock keeps its own time (`clockTime`). The scroll can speed it up
 * (`warp` > 1), or stop it (`warp` = 0). Moving the mouse sideways drags
 * the hands with you.
 */

const LIGHT = { key: 70, rim: 1.6, shaft: 0.75, dust: 1 };

export function createTimeScene(stage) {
  const C = TIME_ROOM.center;

  const group = new THREE.Group();
  group.name = 'room-of-time';
  group.position.set(C.x, C.y, C.z);
  group.visible = false;
  stage.scene.add(group);

  // `tilt` holds the clock and leans it gently toward the mouse.
  const tilt = new THREE.Group();
  group.add(tilt);

  // --- Lighting (reused building blocks) -------------------------------------
  const key = createKeyLight({ intensity: 0, angle: 0.42, distance: 18 });
  key.position.set(2.2, 4.2, 5.5); // above-right, in front: hands cast shadows down-left
  key.target = group;
  group.add(key);

  const rim = createRimLight({ intensity: 0 });
  rim.position.set(-3, 3, -4);
  rim.target = group;
  group.add(rim);

  const shaft = createLightShaft({ height: 9, radiusTop: 0.18, radiusBottom: 2.6 });
  shaft.object.position.set(0, 3.5, -0.9); // falls from the dark ceiling, just behind the clock
  group.add(shaft.object);

  // --- Rising dust, in world space around the clock ---------------------------
  const dust = createDust({
    count: device.isSmall ? 420 : 1000,
    pixelRatio: device.pixelRatio,
    min: new THREE.Vector3(C.x - 7, C.y - 3.5, C.z - 10),
    max: new THREE.Vector3(C.x + 7, C.y + 5, C.z + 7),
    direction: 1,
  });
  dust.setBeam({
    x: C.x,
    z: C.z - 0.9,
    bottom: C.y + 3.5 - 4.5,
    top: C.y + 3.5 + 4.5,
    radiusBottom: 2.6,
    radiusTop: 0.18,
  });
  dust.object.visible = false;
  stage.scene.add(dust.object);

  // --- State (animated only by timeScroll.js) ----------------------------------
  const state = {
    presence: 0, // 0 = dark & hidden, 1 = fully lit
    explode: 0, // how far the dial has come apart
    warp: 1, // speed of the clock's own time (0 = stopped)
  };

  let clock = null;
  let clockTime = 0;

  async function load() {
    const [paper, envMap] = await Promise.all([
      loadPaperTextures(),
      loadEnvironment('hdri/studio_small_09_1k.hdr', stage.renderer),
      document.fonts.load('300 96px "Cormorant Garamond"'),
    ]);
    clock = createClock({ paper, envMap, radius: TIME_ROOM.dialRadius });
    tilt.add(clock.group);
  }

  function update(time, delta) {
    const p = state.presence;
    const visible = !!clock && p > 0.001;
    group.visible = visible;
    dust.object.visible = p > 0.001;

    key.intensity = LIGHT.key * p;
    rim.intensity = LIGHT.rim * p;
    shaft.uniforms.uIntensity.value = LIGHT.shaft * p;
    dust.uniforms.uOpacity.value = LIGHT.dust * p;
    dust.uniforms.uBeamIntensity.value = LIGHT.shaft * p;
    dust.update(time);
    shaft.update(time);

    if (!visible) return;

    clockTime += delta * state.warp;

    const { pointer } = stage;
    tilt.rotation.set(-pointer.y * 0.06, pointer.x * 0.1, 0);

    clock.update({
      time,
      clockTime,
      explode: state.explode,
      nudge: pointer.x * 0.9,
      presence: p,
    });
  }

  stage.onUpdate(update);

  return { group, state, load };
}
