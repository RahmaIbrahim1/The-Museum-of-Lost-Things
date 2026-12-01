import * as THREE from 'three';
import { loadModel } from '../world/loaders.js';
import { prepareModel } from '../world/prepareModel.js';
import { loadPaperTextures, createLetter } from '../world/paper.js';
import { UNSENT_LETTERS } from '../config/letters.js';
import { LETTERS_ROOM } from '../config/world.js';
import { createRandom } from '../utils/random.js';
import { device } from '../utils/device.js';

/**
 * 03 — The Room of Letters (3D part)
 *
 * A corridor of floating paper: real postcards (with real handwriting on
 * their backs) and unsent letters. We walk through it carrying a lantern —
 * a warm point light attached to the camera — so paper glows as we pass
 * and sinks back into darkness behind us. The lantern leans toward the
 * mouse: move it to read what's around you.
 *
 * Assets: "Postcard Set 01" (Poly Haven, CC0), "Paper 003" + "Paper 006"
 * (AmbientCG, CC0). See ASSETS.md.
 */

// Optional extra asset. Envelopes aren't available from Poly Haven/AmbientCG;
// see ASSETS.md for a Sketchfab model to download. Once the file exists, set:
//   const OPTIONAL_ENVELOPE = { path: 'models/envelope.glb', count: 8, size: 0.3 };
const OPTIONAL_ENVELOPE = null;

const LANTERN = { intensity: 14, color: '#f6dcb4', distance: 10, decay: 1.7 };
const SIZES = { letter: 1.2, postcard: 0.46 }; // letter = scale of the 34×46cm sheet

export function createLettersScene(stage) {
  const group = new THREE.Group();
  group.name = 'room-of-letters';
  group.visible = false;
  stage.scene.add(group);

  // --- Light --------------------------------------------------------------------
  // The lantern travels with the camera rig, slightly ahead of us.
  const lantern = new THREE.PointLight(LANTERN.color, 0, LANTERN.distance, LANTERN.decay);
  stage.rig.add(lantern);

  // A faint cold light from far above so distant paper isn't pure black.
  const moon = new THREE.DirectionalLight('#8a97b0', 0);
  moon.position.set(-2, 6, LETTERS_ROOM.zStart);
  moon.target.position.set(0, 0, LETTERS_ROOM.zEnd);
  group.add(moon, moon.target);

  // --- State --------------------------------------------------------------------
  const state = {
    presence: 0, // lantern + room on (0 → 1)
    spin: 0, // scroll-driven extra rotation (0 → 1)
    scatter: 0, // 0 = in place, 1 = blown away into darkness
  };

  const items = [];
  let loaded = false;

  /** Gives one paper object a place and a personality in the corridor. */
  function place(object, random, index, total) {
    const { zStart, zEnd, centerY, clearRadius, outerRadius } = LETTERS_ROOM;
    const angle = random.range(0, Math.PI * 2);
    const radius = random.range(clearRadius, outerRadius);
    // The corridor's cross-section follows the screen: wide on desktop,
    // narrow and tall on a phone held upright.
    const spread = device.isSmall ? { x: 0.55, y: 1.25 } : { x: 1.3, y: 0.75 };
    const base = new THREE.Vector3(
      Math.cos(angle) * radius * spread.x,
      centerY + Math.sin(angle) * radius * spread.y,
      THREE.MathUtils.lerp(zStart, zEnd, (index + random.next()) / total)
    );

    // ~30% are "drifters": they slowly come toward you and recede.
    const drifter = random.next() < 0.3;

    items.push({
      object,
      base,
      phase: random.range(0, 100),
      speed: random.range(0.25, 0.5),
      drift: drifter ? random.range(1.0, 1.8) : random.range(0.05, 0.2),
      rotation: new THREE.Euler(
        random.range(-0.5, 0.5),
        random.next() < 0.25 ? Math.PI + random.range(-0.6, 0.6) : random.range(-0.8, 0.8),
        random.range(-0.4, 0.4)
      ),
      spinAmount: new THREE.Vector3(random.range(-1.5, 1.5), random.range(-2.5, 2.5), random.range(-0.8, 0.8)),
      away: new THREE.Vector3(base.x, base.y - centerY, 0).normalize(),
    });
    group.add(object);
  }

  // --- Loading --------------------------------------------------------------------
  async function load() {
    const [paper, postcardSet, envelope] = await Promise.all([
      loadPaperTextures(),
      loadModel('models/postcards.glb'),
      OPTIONAL_ENVELOPE ? loadModel(OPTIONAL_ENVELOPE.path) : null,
    ]);

    const objects = [];

    // Unsent letters: one mesh each, with its own handwriting.
    const letterCount = device.isSmall ? 8 : UNSENT_LETTERS.length;
    UNSENT_LETTERS.slice(0, letterCount).forEach((lines, i) => {
      const letter = createLetter({ lines, paper, seed: i + 7 });
      letter.scale.setScalar(SIZES.letter);
      objects.push(letter);
    });

    // Postcards: the model holds 20 separate cards. Take each one out,
    // stand it upright, and normalise its size.
    const cards = [];
    postcardSet.traverse((child) => child.isMesh && cards.push(child));
    cards.slice(0, device.isSmall ? 12 : cards.length).forEach((card) => {
      card.removeFromParent();
      card.position.set(0, 0, 0);
      card.rotation.set(Math.PI / 2, 0, 0); // lying flat → facing us
      card.castShadow = false;
      objects.push(prepareModel(card, { size: SIZES.postcard, fit: 'max', castShadow: false }).object);
    });

    // Envelopes, if the optional model has been added.
    if (envelope) {
      for (let i = 0; i < OPTIONAL_ENVELOPE.count; i++) {
        const copy = envelope.clone(); // clones share geometry & materials (cheap)
        objects.push(prepareModel(copy, { size: OPTIONAL_ENVELOPE.size, fit: 'max', castShadow: false }).object);
      }
    }

    // Shuffle letters and postcards together (seeded, so always the same).
    const random = createRandom(303);
    objects.sort(() => random.next() - 0.5);
    objects.forEach((object, i) => place(object, random, i, objects.length));

    loaded = true;
  }

  // --- Per-frame update ----------------------------------------------------------
  function update(time) {
    const p = state.presence;
    group.visible = loaded && p > 0.001;
    lantern.intensity = LANTERN.intensity * p;
    moon.intensity = 0.9 * p;
    if (!group.visible) return;

    // The lantern leans toward the mouse — the visitor decides what to read.
    const { pointer } = stage;
    lantern.position.set(0.35 + pointer.x * 1.1, 0.1 + pointer.y * 0.6, -1.4);

    const s = state.scatter;
    const blow = s * s * 7; // starts gently, then everything is swept away

    for (const item of items) {
      const t = time * item.speed + item.phase;
      const o = item.object;
      o.position.set(
        item.base.x + Math.sin(t * 0.7) * 0.08 + item.away.x * blow,
        item.base.y + Math.sin(t) * 0.12 + item.away.y * blow,
        item.base.z + Math.sin(t * 0.45) * item.drift - blow * 1.5
      );
      o.rotation.set(
        item.rotation.x + Math.sin(t * 0.6) * 0.25 + state.spin * item.spinAmount.x + s * 2,
        item.rotation.y + Math.sin(t * 0.3) * 0.35 + state.spin * item.spinAmount.y,
        item.rotation.z + Math.cos(t * 0.5) * 0.15 + state.spin * item.spinAmount.z
      );
    }
  }

  stage.onUpdate(update);

  return { group, state, load };
}
