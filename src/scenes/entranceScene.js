import * as THREE from 'three';
import { createDust } from '../world/dust.js';
import { createLightShaft, createLightPool } from '../world/lightShaft.js';
import { device } from '../utils/device.js';
import { BEAM, FLOOR_Y } from '../config/world.js';

/**
 * 01 — The Entrance (3D part)
 *
 * An almost empty, dark hall. Far ahead, a single beam of light falls onto
 * an empty spot on the floor — the place where the first lost object will
 * appear in Milestone 2. Dust drifts everywhere.
 *
 * The scene exposes a plain `state` object. Animations (intro + scroll)
 * tween its numbers; `update()` copies them into the shaders every frame.
 * This keeps "what moves" (GSAP) separate from "how it's drawn" (Three.js).
 */
export function createEntranceScene(stage) {
  const group = new THREE.Group();
  group.name = 'entrance';
  stage.scene.add(group);

  // Where the beam stands in the world (see config/world.js).
  const BEAM_Z = BEAM.z;

  // --- Light beam + its pool on the floor ----------------------------------
  const shaft = createLightShaft({ height: 11, radiusTop: 0.22, radiusBottom: 2.3 });
  shaft.object.position.set(0, FLOOR_Y + shaft.height / 2, BEAM_Z);
  group.add(shaft.object);

  const pool = createLightPool({ radius: 3.2 });
  pool.object.position.set(0, FLOOR_Y + 0.01, BEAM_Z);
  group.add(pool.object);

  // --- Dust ------------------------------------------------------------------
  const dust = createDust({
    count: device.isSmall ? 650 : 1700,
    pixelRatio: device.pixelRatio,
    min: new THREE.Vector3(-9, FLOOR_Y, -26),
    max: new THREE.Vector3(9, 6.5, 14),
  });
  dust.setBeam({
    x: 0,
    z: BEAM_Z,
    bottom: FLOOR_Y,
    top: FLOOR_Y + shaft.height,
    radiusBottom: shaft.radiusBottom,
    radiusTop: shaft.radiusTop,
  });
  group.add(dust.object);

  // --- Animatable state --------------------------------------------------------
  const state = {
    dust: 0, // 0 → invisible, 1 → full
    beam: 0, // 0 → off, 1 → full brightness (animated by the entrance)
    beamScale: 1, // multiplier animated by later rooms (one owner per value)
  };

  function update(time) {
    dust.update(time);
    shaft.update(time);

    const beam = state.beam * state.beamScale;
    dust.uniforms.uOpacity.value = state.dust;
    dust.uniforms.uBeamIntensity.value = beam;
    shaft.uniforms.uIntensity.value = beam;
    pool.uniforms.uIntensity.value = beam;
  }

  stage.onUpdate(update);

  return { group, state, beamPosition: new THREE.Vector3(0, FLOOR_Y, BEAM_Z) };
}
