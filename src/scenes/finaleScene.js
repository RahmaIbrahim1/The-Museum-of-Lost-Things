import * as THREE from 'three';
import { loadModel, loadEnvironment } from '../world/loaders.js';
import { prepareModel } from '../world/prepareModel.js';
import { loadPaperTextures, createLetter } from '../world/paper.js';
import { createKey } from '../world/key.js';
import { createClock } from '../world/clock.js';
import { createBook } from '../world/book.js';
import { createMemoryImage } from '../world/memoryImage.js';
import { createHeroTag } from '../world/tags.js';
import { createPaperBoat } from '../world/paperBoat.js';
import { UNSENT_LETTERS } from '../config/letters.js';
import { PAGES, TITLE_PAGE } from '../config/stories.js';
import { HERO_TAG } from '../config/lostProperty.js';
import { EXIT_ROOM, FLOOR_Y, FINALE } from '../config/world.js';
import { PALETTE } from '../config/palette.js';
import { device } from '../utils/device.js';

/**
 * The finale — the whole collection, gathered.
 *
 * Around the last beam of light, an echo of every room appears, one by one,
 * in a great slow ring: the photograph, a letter, a postcard, the clock, the
 * key, the chair, the flower, the book, the photograph made of light, a tag,
 * a paper boat. Then they go dark again, in reverse order.
 *
 * Nothing new is made here: every echo comes from the same builder its own
 * room uses. One warm light at the centre — the beam — lights them all.
 *
 *   state.gather  0 → 1  echoes appear one after another
 *   state.release 0 → 1  they go dark one after another (last in, first out)
 *   state.spin           the ring's slow turn (radians)
 */

// [id, size in metres (largest side), extra resting rotation]
const ECHOES = [
  ['photograph-frame', 0.95, [0, 0, 0]],
  ['letter', 0.75, [0.1, 0.2, -0.08]],
  ['postcard', 0.62, [0, -0.2, 0.06]],
  ['clock', 1.7, [0, 0, 0]],
  ['key', 0.75, [0.1, 0.3, 0.55]],
  ['chair', 1.15, [0.05, 0.7, 0]],
  ['flower', 0.85, [0.55, 0.2, 0.1]],
  ['book', 1.2, [-0.3, 0, 0]],
  ['memory', 1.25, [0, 0, 0]],
  ['tag', 0.62, [0, 0.1, 0.05]],
  ['boat', 0.65, [0, 0.5, 0]],
];

const LIGHT = { centre: 42, rim: 0.9, gaze: 1.1 };
const SIZE = 1.3; // all echoes a little larger than their listed size, for the wide shot
const smooth = (x) => x * x * (3 - 2 * x);

export function createFinaleScene(stage) {
  const { beam } = EXIT_ROOM;
  const radius = device.isSmall ? FINALE.radiusSmall : FINALE.radius;

  const group = new THREE.Group();
  group.name = 'finale';
  group.position.set(beam.x, 0, beam.z);
  group.visible = false;
  stage.scene.add(group);

  const ring = new THREE.Group();
  group.add(ring);

  const centre = new THREE.PointLight(PALETTE.light, 0, 12, 1.5);
  centre.position.set(0, FLOOR_Y + 2.4, 0);
  group.add(centre);

  const rim = new THREE.DirectionalLight('#8c9ab4', 0);
  rim.position.set(0, 6, -8);
  rim.target.position.set(0, FLOOR_Y, 0);
  group.add(rim, rim.target);

  // Echoes turn to face the visitor, so the near ones face away from the
  // beam. A soft light carried with the camera lights what you look at.
  const gaze = new THREE.DirectionalLight(PALETTE.ivory, 0);
  gaze.position.set(0.6, 1, 0);
  gaze.target.position.set(0, -1, -10);
  stage.rig.add(gaze, gaze.target);

  // Animated only by exitScroll.js
  const state = { gather: 0, release: 0, spin: 0 };

  const echoes = [];
  let clock = null;
  let memory = null;
  let boat = null;
  let clockTime = 0;
  let loaded = false;

  async function load() {
    const [paper, envMap, frame, postcards, chair, flowers] = await Promise.all([
      loadPaperTextures(),
      loadEnvironment('hdri/studio_small_09_1k.hdr', stage.renderer),
      loadModel('models/photograph-frame.glb'),
      loadModel('models/postcards.glb'),
      loadModel('models/empty-chair.glb'),
      loadModel('models/flowers.glb'),
    ]);

    // The frame's materials reflect the HDRI directly (independent of Room 02).
    frame.traverse((c) => {
      if (c.isMesh) {
        c.material = c.material.clone();
        c.material.envMap = envMap;
        c.material.envMapIntensity = 0.4;
      }
    });

    const firstMesh = (root, pick = (a) => a) => {
      const meshes = [];
      root.traverse((c) => c.isMesh && meshes.push(c));
      const mesh = pick(meshes);
      mesh.removeFromParent();
      mesh.position.set(0, 0, 0);
      return mesh;
    };

    const builders = {
      'photograph-frame': () => frame,
      letter: () => createLetter({ lines: UNSENT_LETTERS[4], paper, seed: 99 }),
      postcard: () => {
        const card = firstMesh(postcards, (all) => all.find((m) => m.name.includes('postcard_08')) || all[7] || all[0]);
        card.rotation.set(Math.PI / 2, 0, 0);
        return card;
      },
      clock: () => {
        clock = createClock({ paper, envMap, radius: 2, seed: 77 });
        return clock.group;
      },
      key: () => createKey({ envMap }).object,
      chair: () => chair,
      flower: () => {
        const plant = firstMesh(flowers, (all) =>
          all.reduce((a, b) => (b.geometry.attributes.position.count > a.geometry.attributes.position.count ? b : a))
        );
        plant.material = plant.material.clone();
        plant.material.vertexColors = false; // see Room 05
        return plant;
      },
      book: () => createBook({ paper, pages: PAGES.slice(0, 2), titlePage: TITLE_PAGE }).group,
      memory: () => {
        let atlas = null;
        postcards.traverse((c) => !atlas && c.isMesh && c.material.map && (atlas = c.material.map.image));
        memory = createMemoryImage({
          image: atlas,
          rect: { x: 0.025, y: 0.0205, w: 0.2, h: 0.119 },
          width: 1.25,
          cols: device.isSmall ? 70 : 110,
          pixelRatio: device.pixelRatio,
        });
        memory.uniforms.uSize.value = 14;
        return memory.object;
      },
      tag: () => createHeroTag({ paper, content: HERO_TAG }),
      boat: () => {
        boat = createPaperBoat({ paper, lines: UNSENT_LETTERS[1], seed: 91 });
        return boat.object;
      },
    };

    ECHOES.forEach(([id, size, rest], i) => {
      const raw = builders[id]();
      const prepared = prepareModel(raw, { size: size * SIZE, fit: 'max', castShadow: false });
      prepared.object.rotation.set(...rest);

      const pivot = new THREE.Group(); // faces the camera; scales in and out
      pivot.add(prepared.object);
      const angle = (i / ECHOES.length) * Math.PI * 2;
      const height = FLOOR_Y + 1.5 + Math.sin(i * 1.7) * 0.55;
      pivot.position.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
      pivot.scale.setScalar(0.0001);
      ring.add(pivot);
      echoes.push({ pivot, height, phase: i * 2.3 });
    });

    loaded = true;
  }

  const cam = new THREE.Vector3();
  const here = new THREE.Vector3();

  function update(time, delta) {
    const N = echoes.length;
    const alive = state.gather * (1 - state.release);
    const visible = loaded && state.gather > 0.001 && state.release < 0.999;
    centre.intensity = LIGHT.centre * alive;
    rim.intensity = LIGHT.rim * alive;
    gaze.intensity = LIGHT.gaze * alive;
    group.visible = visible;
    if (!visible) return;

    ring.rotation.y = state.spin + time * 0.02;
    stage.camera.getWorldPosition(cam);
    clockTime += delta;

    echoes.forEach((e, i) => {
      // Appear in room order; disappear in reverse.
      const appear = smooth(THREE.MathUtils.clamp(state.gather * (N + 2) - i, 0, 1));
      const gone = smooth(THREE.MathUtils.clamp(state.release * (N + 2) - (N - 1 - i), 0, 1));
      const v = appear * (1 - gone);

      e.pivot.scale.setScalar(Math.max(v, 0.0001));
      e.pivot.position.y = e.height - (1 - appear) * 0.6 - gone * 0.5 + Math.sin(time * 0.6 + e.phase) * 0.06;

      // Turn each echo to face the camera (around its vertical axis only).
      e.pivot.getWorldPosition(here);
      e.pivot.rotation.y = Math.atan2(cam.x - here.x, cam.z - here.z) - ring.rotation.y + Math.sin(time * 0.3 + e.phase) * 0.15;
      e.v = v;
    });

    // Echoes that move on their own.
    const clockV = echoes[3].v;
    clock?.update({ time, clockTime, explode: 0, presence: clockV });
    if (memory) {
      memory.uniforms.uTime.value = time;
      memory.uniforms.uPresence.value = echoes[8].v;
      memory.uniforms.uErode.value = 0.12;
    }
    boat?.flicker(time, 3);
  }

  stage.onUpdate(update);

  return { group, state, load };
}
