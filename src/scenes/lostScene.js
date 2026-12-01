import * as THREE from 'three';
import { loadPaperTextures } from '../world/paper.js';
import { createTagField, createHeroTag } from '../world/tags.js';
import { HERO_TAG, TAGS } from '../config/lostProperty.js';
import { LOST_ROOM } from '../config/world.js';
import { PALETTE } from '../config/palette.js';
import { device } from '../utils/device.js';

/**
 * 08 — Lost Property (3D part)
 *
 * One tag, close enough to read. Behind it, unseen at first, about 1,400
 * more — a whole store of lost things hanging in the dark, fading into fog.
 *
 * Two lights: a small one that holds the hero tag, and a wide one high
 * above the field. No shadows here: 1,400 shadow casters would be costly,
 * and the fog already gives the depth.
 */

const LIGHT = { hero: 4, field: 55, rim: 0.6 };

export function createLostScene(stage) {
  const H = LOST_ROOM.hero;
  const F = LOST_ROOM.field;

  const group = new THREE.Group();
  group.name = 'lost-property';
  group.visible = false;
  stage.scene.add(group);

  const heroLight = new THREE.SpotLight(PALETTE.light, 0, 4, 0.5, 0.9, 1.6);
  heroLight.position.set(H.x + 0.6, H.y + 0.8, H.z + 1.6);
  heroLight.target.position.set(H.x, H.y - 0.7, H.z);
  group.add(heroLight, heroLight.target);

  const fieldZ = (F.zNear + F.zFar) / 2;
  const fieldLight = new THREE.SpotLight(PALETTE.light, 0, 30, 1.0, 0.95, 1.2);
  fieldLight.position.set(0, F.yMax + 6, fieldZ + 3);
  fieldLight.target.position.set(0, 0, fieldZ);
  group.add(fieldLight, fieldLight.target);

  const rim = new THREE.DirectionalLight('#8c9ab4', 0);
  rim.position.set(-4, 5, F.zFar);
  rim.target.position.set(0, 0, F.zNear);
  group.add(rim, rim.target);

  // Animated only by lostScroll.js
  const state = {
    presence: 0, // the store's lights (0 = dark)
    reveal: 0, // the field's light: 0 while we read the one tag, 1 once we pull back
    wind: 0, // a breath of air through the rows (0–1)
  };

  let field = null;
  let hero = null;

  async function load() {
    const [paper] = await Promise.all([
      loadPaperTextures(),
      document.fonts.load('500 15px "Inter Tight"'),
    ]);

    field = createTagField({
      paper,
      labels: TAGS,
      count: device.isSmall ? 600 : 1400,
      field: F,
    });
    group.add(field.group);

    hero = createHeroTag({ paper, content: HERO_TAG });
    hero.scale.setScalar(1.8);
    hero.position.set(H.x, H.y, H.z);
    group.add(hero);
  }

  function update(time) {
    const p = state.presence;
    const visible = !!field && p > 0.001;
    group.visible = visible;
    heroLight.intensity = LIGHT.hero * p;
    fieldLight.intensity = LIGHT.field * p * state.reveal;
    rim.intensity = LIGHT.rim * p * state.reveal;
    if (!visible) return;

    field.update(time, state.wind);

    // The hero tag turns gently on its string, and leans toward the mouse.
    hero.rotation.set(
      Math.cos(time * 0.7) * 0.03,
      Math.sin(time * 0.35) * 0.18 + stage.pointer.x * 0.25,
      Math.sin(time * 0.9) * 0.04 + state.wind * 0.15 * Math.sin(time * 2.2)
    );
  }

  stage.onUpdate(update);

  return { group, state, load };
}
