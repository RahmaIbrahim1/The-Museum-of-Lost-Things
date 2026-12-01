import * as THREE from 'three';
import { loadPaperTextures } from '../world/paper.js';
import { createWater } from '../world/water.js';
import { createPaperBoat } from '../world/paperBoat.js';
import { UNSENT_LETTERS } from '../config/letters.js';
import { WATER_ROOM, FLOOR_Y } from '../config/world.js';
import { createRandom } from '../utils/random.js';
import { device } from '../utils/device.js';

/**
 * 10 — Letting Go (3D part)
 *
 * Black water at the visitor's feet. One by one, paper boats folded from
 * the unsent letters of Room 03 — each with a candle inside — are set down
 * at the shore and drift away into the dark. The water mirrors every flame.
 *
 * `drift` (0 → 1, from the scroll) is a clock for the whole flotilla:
 * boat i is set down when drift passes its `release`, and from then on its
 * distance from shore grows with (drift − release). So scrolling back
 * reels them in again.
 *
 * Moving the pointer over the water sends ripples through the reflection.
 */

const TRAVEL = 34; // metres a boat drifts per unit of drift
const MOON = 0.5;

export function createWaterScene(stage) {
  const group = new THREE.Group();
  group.name = 'letting-go';
  group.visible = false;
  stage.scene.add(group);

  const water = createWater({ size: WATER_ROOM.size, pixelRatio: device.pixelRatio, small: device.isSmall });
  water.object.position.set(WATER_ROOM.center.x, FLOOR_Y, WATER_ROOM.center.z);
  group.add(water.object);

  // A faint cool light from far ahead, so paper edges catch something.
  const moon = new THREE.DirectionalLight('#9aa8c2', 0);
  moon.position.set(-3, 4, WATER_ROOM.center.z - 20);
  moon.target.position.set(0, FLOOR_Y, WATER_ROOM.shoreZ);
  group.add(moon, moon.target);

  // Animated only by waterScroll.js
  const state = {
    presence: 0, // the room appears / disappears
    drift: 0, // the flotilla's clock (see above)
  };

  const boats = [];
  let loaded = false;

  async function load() {
    const paper = await loadPaperTextures();
    const random = createRandom(1010);
    const count = device.isSmall ? 7 : WATER_ROOM.boats;

    for (let i = 0; i < count; i++) {
      const lines = UNSENT_LETTERS[i % UNSENT_LETTERS.length];
      const boat = createPaperBoat({ paper, lines, seed: 70 + i });
      boat.object.scale.setScalar(0.9);
      boat.object.visible = false;
      group.add(boat.object);
      boats.push({
        ...boat,
        release: 0.04 + i * 0.07, // when it is set down
        x: random.range(-0.9, 0.9), // where along the shore
        sway: random.range(-1, 1), // which way it wanders
        heading: random.range(-0.4, 0.4),
        phase: random.range(0, 100),
        launched: false,
      });
    }
    loaded = true;
  }

  // Pointer → a point on the water.
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y);
  const hit = new THREE.Vector3();
  const lastRipple = new THREE.Vector3(1e6, 0, 0);
  let lastRippleTime = -10;

  function update(time) {
    const p = state.presence;
    const visible = loaded && p > 0.001;
    group.visible = visible; // a hidden Reflector skips its extra render
    moon.intensity = MOON * p;
    if (!visible) return;

    const u = water.uniforms;
    u.uTime.value = time;
    u.uPresence.value = p;

    // Ripples where the pointer moves over the water.
    ndc.set(stage.pointer.x, stage.pointer.y);
    raycaster.setFromCamera(ndc, stage.camera);
    if (raycaster.ray.intersectPlane(plane, hit) && time - lastRippleTime > 0.6 && hit.distanceTo(lastRipple) > 0.35) {
      water.ripple(hit.x, hit.z);
      lastRipple.copy(hit);
      lastRippleTime = time;
    }

    for (const b of boats) {
      const age = state.drift - b.release;
      const afloat = age > 0;
      b.object.visible = afloat;

      // A boat just set down makes rings of its own.
      if (afloat && !b.launched) water.ripple(b.x, WATER_ROOM.shoreZ);
      b.launched = afloat;
      if (!afloat) continue;

      const distance = age * TRAVEL;
      const t = time + b.phase;
      b.object.position.set(
        b.x + b.sway * Math.sin(distance * 0.12) * 1.2 + b.x * distance * 0.06, // wander, and fan out
        FLOOR_Y + 0.005 + Math.sin(t * 1.3) * 0.012, // bob
        WATER_ROOM.shoreZ - distance
      );
      b.object.rotation.set(
        Math.sin(t * 1.1) * 0.06, // rock
        Math.PI / 2 + b.heading + Math.sin(t * 0.3) * 0.15, // bow pointing away (−z)
        Math.cos(t * 0.9) * 0.05
      );
      b.flicker(time, b.phase);
    }
  }

  stage.onUpdate(update);

  return { group, state, load };
}
