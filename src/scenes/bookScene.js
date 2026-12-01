import * as THREE from 'three';
import { loadPaperTextures } from '../world/paper.js';
import { createBook } from '../world/book.js';
import { createDust } from '../world/dust.js';
import { createKeyLight, createRimLight } from '../world/lighting.js';
import { PAGES, TITLE_PAGE } from '../config/stories.js';
import { BOOK_ROOM } from '../config/world.js';
import { device } from '../utils/device.js';

/**
 * 06 — Unfinished Stories (3D part)
 *
 * An open book on an invisible lectern, under one warm reading light.
 * Its pages turn by themselves as the visitor scrolls; each one begins a
 * story that stops mid-sentence, and the last pages are blank.
 *
 * The turning page casts a real shadow across the pages beneath it
 * (the key light has shadows on) — that's what makes it feel like paper.
 */

const LIGHT = { key: 34, rim: 1.1 };

export function createBookScene(stage) {
  const C = BOOK_ROOM.center;

  const group = new THREE.Group();
  group.name = 'unfinished-stories';
  group.position.set(C.x, C.y, C.z);
  group.visible = false;
  stage.scene.add(group);

  // `lectern` tilts the book back like it rests on a reading stand,
  // and leans it slightly toward the mouse.
  const lectern = new THREE.Group();
  lectern.rotation.x = -0.3;
  group.add(lectern);

  const key = createKeyLight({ intensity: 0, angle: 0.5, distance: 9 });
  key.position.set(-0.9, 2.6, 2.3); // a reading lamp, above and to the left
  key.target = group;
  group.add(key);

  const rim = createRimLight({ intensity: 0 });
  rim.position.set(2, 2.5, -3);
  rim.target = group;
  group.add(rim);

  const dust = createDust({
    count: device.isSmall ? 350 : 800,
    pixelRatio: device.pixelRatio,
    min: new THREE.Vector3(C.x - 6, C.y - 2.5, C.z - 5),
    max: new THREE.Vector3(C.x + 6, C.y + 4, C.z + 6),
  });
  dust.object.visible = false;
  stage.scene.add(dust.object);

  // Animated only by bookScroll.js
  const state = {
    presence: 0, // 0 = dark, 1 = the reading light is on
    turn: 0, // 0 … PAGES.length: how many pages have turned
  };

  let book = null;

  async function load() {
    const [paper] = await Promise.all([
      loadPaperTextures(),
      document.fonts.load('300 31px "Cormorant Garamond"'),
      document.fonts.load('italic 300 40px "Cormorant Garamond"'),
    ]);
    book = createBook({ paper, pages: PAGES, titlePage: TITLE_PAGE });
    lectern.add(book.group);
  }

  function update(time) {
    const p = state.presence;
    const visible = !!book && p > 0.001;
    group.visible = visible;
    dust.object.visible = p > 0.001;
    dust.uniforms.uOpacity.value = p * 0.8;
    dust.update(time);
    key.intensity = LIGHT.key * p;
    rim.intensity = LIGHT.rim * p;
    if (!visible) return;

    book.setTurn(state.turn);

    const { pointer } = stage;
    lectern.rotation.set(-0.3 - pointer.y * 0.05, pointer.x * 0.08, 0);
    lectern.position.y = Math.sin(time * 0.5) * 0.02; // the faintest breath
  }

  stage.onUpdate(update);

  return { group, state, load };
}
