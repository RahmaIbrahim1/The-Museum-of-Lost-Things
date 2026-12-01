import * as THREE from 'three';
import { loadModel } from '../world/loaders.js';
import { createMemoryImage } from '../world/memoryImage.js';
import { MEMORY_ROOM } from '../config/world.js';
import { device } from '../utils/device.js';

/**
 * 07 — Forgotten Memories (3D part)
 *
 * A photograph made of points of light, hanging in the dark. As the
 * visitor scrolls, it forgets itself from the edges inward. Wherever the
 * mouse points, the memory returns: we raycast the pointer onto the
 * photo's plane and tell the shader where "attention" is.
 *
 * Image: one card of Postcard Set 01 (Poly Haven, CC0) — Amsterdam,
 * a canal — read straight out of the model's texture atlas.
 */

// Where that card's photo sits inside the 2048² atlas (0–1 coordinates).
const CARD_RECT = { x: 0.025, y: 0.0205, w: 0.2, h: 0.119 };

export function createMemoryScene(stage) {
  const C = MEMORY_ROOM.center;

  const group = new THREE.Group();
  group.name = 'forgotten-memories';
  group.position.set(C.x, C.y, C.z);
  group.visible = false;
  stage.scene.add(group);

  // Animated only by memoryScroll.js
  const state = {
    presence: 0, // the image appears out of the dark
    erode: 0, // 0 = remembered, 1 = almost entirely forgotten
  };

  let image = null;

  async function load() {
    const postcards = await loadModel('models/postcards.glb');
    let atlas = null;
    postcards.traverse((child) => {
      if (!atlas && child.isMesh && child.material.map) atlas = child.material.map.image;
    });
    image = createMemoryImage({
      image: atlas,
      rect: CARD_RECT,
      width: MEMORY_ROOM.width,
      cols: device.isSmall ? 130 : 200,
      pixelRatio: device.pixelRatio,
    });
    group.add(image.object);
  }

  // Pointer → a point on the photo's plane (in the photo's own coordinates).
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -C.z);
  const hit = new THREE.Vector3();
  const look = new THREE.Vector2();

  function update(time, delta) {
    const p = state.presence;
    const visible = !!image && p > 0.001;
    group.visible = visible;
    if (!visible) return;

    const u = image.uniforms;
    u.uTime.value = time;
    u.uPresence.value = p;
    u.uErode.value = state.erode;

    ndc.set(stage.pointer.x, stage.pointer.y);
    raycaster.setFromCamera(ndc, stage.camera);
    if (raycaster.ray.intersectPlane(plane, hit)) {
      look.set(hit.x - C.x, hit.y - C.y);
      // A little lag — attention takes a moment. Time-based (not per frame),
      // so it feels the same at 30 fps and at 120 fps.
      u.uPointer.value.lerp(look, 1 - Math.exp(-delta * 7));
    }
    u.uRemember.value = 0.8 * p;
  }

  stage.onUpdate(update);

  return { group, state, load };
}
