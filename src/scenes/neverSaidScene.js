import * as THREE from 'three';
import { loadModel, loadEnvironment } from '../world/loaders.js';
import { prepareModel } from '../world/prepareModel.js';
import { loadPaperTextures, createLetter } from '../world/paper.js';
import { createKey } from '../world/key.js';
import { createDust } from '../world/dust.js';
import { createLightShaft } from '../world/lightShaft.js';
import { NEVER_SAID_ROOM } from '../config/world.js';
import { PALETTE } from '../config/palette.js';
import { device } from '../utils/device.js';

/**
 * 05 — The Things We Never Said (3D part)
 *
 * Five objects at different depths, each held in its own thin shaft of
 * light. As the visitor walks past, the object nearest to them "comes
 * into focus": its shaft brightens, a spotlight finds it, and a museum
 * label appears beside it with one sentence that was never said.
 *
 * Lighting trick: instead of five spotlights (expensive — every light is
 * computed for every pixel), two spotlights take turns: one serves the
 * even exhibits, the other the odd ones, always sitting on whichever of
 * "their" exhibits is most in focus.
 *
 * Assets: key (built in code), photograph (Postcard Set 01, Poly Haven CC0),
 * chair (Painted Wooden Chair 02, Poly Haven CC0), flower (Flower Gazania,
 * Poly Haven CC0), note (paper scans, AmbientCG CC0).
 */

const SPOT_INTENSITY = 34;
const NOTE_LINES = ['I never told you', 'how much', 'it meant.'];

// Resting pose + slow spin for each object (radians, radians/second).
const POSE = {
  key: { rotation: [0.15, 0.4, 0.55], spin: 0.16 },
  photograph: { rotation: [0.05, -0.35, 0.06], spin: 0 },
  chair: { rotation: [0.05, 0.7, 0.04], spin: 0.06 },
  flower: { rotation: [0.55, 0.2, 0.1], spin: 0.09 },
  note: { rotation: [0.1, 0.3, -0.12], spin: 0 },
};

const smoothstep = (edge0, edge1, x) => {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
};

export function createNeverSaidScene(stage, { labelLayer }) {
  const isNarrow = () => window.innerWidth < 768;

  const group = new THREE.Group();
  group.name = 'things-we-never-said';
  group.visible = false;
  stage.scene.add(group);

  // --- Exhibits: anchor (placement) > pivot (motion) > object ------------------
  const exhibits = NEVER_SAID_ROOM.exhibits.map((def, index) => {
    const anchor = new THREE.Group();
    const pivot = new THREE.Group();
    anchor.add(pivot);
    group.add(anchor);

    const shaft = createLightShaft({ height: 7, radiusTop: 0.07, radiusBottom: 1.0 });
    shaft.object.position.set(0, 1.4, -0.35); // falls from above, just behind the object
    anchor.add(shaft.object);

    // The label: a small museum card that follows the object on screen.
    const label = document.createElement('div');
    label.className = 'exhibit-label';
    label.innerHTML = `
      <span class="exhibit-label__no">Exhibit ${def.no} · ${def.name}</span>
      <span class="exhibit-label__words">${def.words}</span>`;
    labelLayer.appendChild(label);

    return { def, index, anchor, pivot, shaft, label, focus: 0, phase: index * 1.7 };
  });

  function layout() {
    const spread = isNarrow() ? NEVER_SAID_ROOM.narrowSpread : 1;
    for (const e of exhibits) {
      const [x, y, z] = e.def.position;
      e.anchor.position.set(x * spread, y, z);
    }
  }
  layout();
  window.addEventListener('resize', layout);

  // --- Lights ------------------------------------------------------------------
  const spots = [0, 1].map(() => {
    const spot = new THREE.SpotLight(PALETTE.light, 0, 9, 0.36, 0.85, 1.6);
    spot.target = new THREE.Object3D();
    group.add(spot, spot.target);
    return spot;
  });

  const rim = new THREE.DirectionalLight('#8c9ab4', 0);
  rim.position.set(-3, 5, NEVER_SAID_ROOM.zStart);
  rim.target.position.set(0, 0, NEVER_SAID_ROOM.zEnd);
  group.add(rim, rim.target);

  // --- Dust (sinks again: time runs forward here) ------------------------------
  const dust = createDust({
    count: device.isSmall ? 380 : 900,
    pixelRatio: device.pixelRatio,
    min: new THREE.Vector3(-6, -3, NEVER_SAID_ROOM.zEnd - 4),
    max: new THREE.Vector3(6, 5, NEVER_SAID_ROOM.zStart + 2),
  });
  dust.object.visible = false;
  stage.scene.add(dust.object);

  // --- State (animated only by neverSaidScroll.js) ----------------------------
  const state = { presence: 0 };
  let loaded = false;

  // --- Loading --------------------------------------------------------------------
  async function load() {
    const [envMap, paper, postcards, chair, flowers] = await Promise.all([
      loadEnvironment('hdri/studio_small_09_1k.hdr', stage.renderer),
      loadPaperTextures(),
      loadModel('models/postcards.glb'),
      loadModel('models/empty-chair.glb'),
      loadModel('models/flowers.glb'),
    ]);

    const builders = {
      key: () => createKey({ envMap }).object,

      // One postcard from the set: a beach at sunset.
      photograph: () => {
        let card = postcards.getObjectByName('postcard_12');
        if (!card) postcards.traverse((c) => !card && c.isMesh && (card = c));
        card.removeFromParent();
        card.position.set(0, 0, 0);
        card.rotation.set(Math.PI / 2, 0, 0); // lying flat → facing us
        return card;
      },

      chair: () => chair,

      // The flower set holds 8 scanned plants; take the fullest one.
      flower: () => {
        let best = null;
        flowers.traverse((c) => {
          if (c.isMesh && (!best || c.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = c;
        });
        best.removeFromParent();
        best.position.set(0, 0, 0);
        // The scan's vertex colours hold baked ground shadow (it was lying in a
        // field). Floating in a spotlight, that turns it nearly black — ignore them.
        best.material = best.material.clone();
        best.material.vertexColors = false;
        return best;
      },

      note: () => createLetter({ lines: NOTE_LINES, paper, seed: 61 }),
    };

    for (const e of exhibits) {
      const raw = builders[e.def.id]();
      const prepared = prepareModel(raw, { size: e.def.size, fit: 'max', castShadow: false });
      const [rx, ry, rz] = POSE[e.def.id].rotation;
      prepared.object.rotation.set(rx, ry, rz);
      e.pivot.add(prepared.object);
      e.spin = POSE[e.def.id].spin;
    }

    loaded = true;
  }

  // --- Per-frame update -------------------------------------------------------
  const screen = new THREE.Vector3();
  const sidePoint = new THREE.Vector3();

  function update(time) {
    const p = state.presence;
    const active = loaded && p > 0.001;
    group.visible = active;
    dust.object.visible = p > 0.001;
    dust.uniforms.uOpacity.value = p;
    dust.update(time);
    rim.intensity = 0.55 * p;

    if (!active) {
      for (const e of exhibits) e.label.style.opacity = 0;
      return;
    }

    const camZ = stage.rig.position.z;
    const { pointer } = stage;
    const narrow = isNarrow();

    // Focus: rises as we approach (≈9m → 3.6m away), fades once we've passed it.
    let maxFocus = 0;
    for (const e of exhibits) {
      const d = camZ - e.anchor.position.z;
      e.focus = smoothstep(9.5, 3.6, d) * smoothstep(-0.6, 1.4, d);
      maxFocus = Math.max(maxFocus, e.focus);
    }

    for (const e of exhibits) {
      const f = e.focus;

      e.shaft.update(time);
      e.shaft.uniforms.uIntensity.value = (0.25 + 0.75 * f) * p * 0.9;

      // Floating, a slow turn, and a lean toward the mouse when in focus.
      e.pivot.position.y = Math.sin(time * 0.5 + e.phase) * 0.06;
      e.pivot.rotation.set(
        -pointer.y * 0.12 * f + Math.sin(time * 0.3 + e.phase) * 0.05,
        time * e.spin + pointer.x * 0.28 * f + Math.sin(time * 0.2 + e.phase) * 0.15,
        Math.sin(time * 0.4 + e.phase) * 0.03
      );

      // Label: placed beside the object (below it on phones), then projected
      // from 3D to screen pixels.
      // Only the exhibit most in focus speaks; the others' labels fade out.
      const share = maxFocus > 0 ? (f / maxFocus) ** 6 : 0;
      const opacity = f * f * share * p;
      e.label.style.opacity = opacity.toFixed(3);
      if (opacity > 0.01) {
        const left = e.anchor.position.x < 0;
        const size = e.def.size;
        sidePoint.copy(e.anchor.position);
        if (narrow) sidePoint.y -= size * 0.6 + 0.12;
        else sidePoint.x += (left ? 1 : -1) * (size * 0.55 + 0.12);
        screen.copy(sidePoint).project(stage.camera);
        if (screen.z < 1) {
          const W = window.innerWidth;
          const H = window.innerHeight;
          const w = e.label.offsetWidth;
          const h = e.label.offsetHeight;
          const margin = 20;
          // Anchor: label's left edge (object on the left), right edge (object on
          // the right), or centre (phones). Then clamp so it never leaves the screen.
          let x = (screen.x * 0.5 + 0.5) * W;
          if (narrow) x -= w / 2;
          else if (!left) x -= w;
          x = Math.min(Math.max(x, margin), W - w - margin);
          let y = (-screen.y * 0.5 + 0.5) * H - h / 2;
          y = Math.min(Math.max(y, margin + 40), H - h - margin);
          e.label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          e.label.style.textAlign = narrow ? 'center' : left ? 'left' : 'right';
        } else {
          e.label.style.opacity = 0;
        }
      }
    }

    // Two spotlights take turns: even exhibits / odd exhibits.
    spots.forEach((spot, parity) => {
      let best = null;
      for (const e of exhibits) {
        if (e.index % 2 === parity && (!best || e.focus > best.focus)) best = e;
      }
      spot.position.copy(best.anchor.position).add(sidePoint.set(0.4, 3.0, 1.7));
      spot.target.position.copy(best.anchor.position);
      spot.intensity = SPOT_INTENSITY * best.focus * p;
    });
  }

  stage.onUpdate(update);

  return { group, state, load };
}
