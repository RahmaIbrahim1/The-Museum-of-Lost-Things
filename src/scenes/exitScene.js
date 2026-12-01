import * as THREE from 'three';
import { createDust } from '../world/dust.js';
import { createLightShaft, createLightPool } from '../world/lightShaft.js';
import { EXIT_ROOM, FLOOR_Y } from '../config/world.js';
import { device } from '../utils/device.js';

/**
 * 11 — The Exit (3D part)
 *
 * Almost nothing. The visit began with one beam of light falling on an
 * empty spot; it ends the same way — one last beam, a pool of light on the
 * floor, dust, and no object at all. Everything that was here is gone.
 *
 * Then the light goes out: `close` (0 → 1) narrows the beam toward a
 * thread and dims it, like the last lamp in a museum being switched off.
 *
 * Built entirely from the entrance's reusable pieces (lightShaft.js, dust.js).
 */

const BEAM_HEIGHT = 11;
const RADIUS = { top: 0.22, bottom: 2.1 };

export function createExitScene(stage) {
  const { x, z } = EXIT_ROOM.beam;

  const group = new THREE.Group();
  group.name = 'exit';
  group.visible = false;
  stage.scene.add(group);

  const shaft = createLightShaft({ height: BEAM_HEIGHT, radiusTop: RADIUS.top, radiusBottom: RADIUS.bottom });
  shaft.object.position.set(x, FLOOR_Y + BEAM_HEIGHT / 2, z);
  group.add(shaft.object);

  const pool = createLightPool({ radius: 3 });
  pool.object.position.set(x, FLOOR_Y + 0.01, z);
  group.add(pool.object);

  const dust = createDust({
    count: device.isSmall ? 450 : 1100,
    pixelRatio: device.pixelRatio,
    min: new THREE.Vector3(x - 7, FLOOR_Y, z - 8),
    max: new THREE.Vector3(x + 7, FLOOR_Y + 8, EXIT_ROOM.zStart + 2),
  });
  group.add(dust.object);

  // Animated only by exitScroll.js
  const state = {
    presence: 0, // the room fades in out of Room 05's dark
    close: 0, // 0 = the beam is on, 1 = the museum's last light is out
  };

  function update(time) {
    const p = state.presence;
    group.visible = p > 0.001;
    if (!group.visible) return;

    // Closing: the beam thins (scale) and dims; the dust stays a little
    // longer than the light, then fades too.
    const c = state.close;
    const width = THREE.MathUtils.lerp(1, 0.06, c * c);
    const light = p * (1 - THREE.MathUtils.smoothstep(c, 0.15, 1));

    shaft.object.scale.set(width, 1, width);
    pool.object.scale.setScalar(THREE.MathUtils.lerp(1, 0.15, c));
    shaft.uniforms.uIntensity.value = light;
    pool.uniforms.uIntensity.value = light;

    dust.setBeam({
      x,
      z,
      bottom: FLOOR_Y,
      top: FLOOR_Y + BEAM_HEIGHT,
      radiusBottom: RADIUS.bottom * width,
      radiusTop: RADIUS.top * width,
    });
    dust.uniforms.uBeamIntensity.value = light;
    dust.uniforms.uOpacity.value = p * (1 - THREE.MathUtils.smoothstep(c, 0.5, 1));

    shaft.update(time);
    dust.update(time);
  }

  stage.onUpdate(update);

  return { group, state };
}
