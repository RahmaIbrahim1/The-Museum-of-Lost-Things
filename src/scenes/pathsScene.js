import * as THREE from 'three';
import { loadPaperTextures } from '../world/paper.js';
import { createFootprints } from '../world/footprints.js';
import { PATHS_ROOM, FLOOR_Y } from '../config/world.js';
import { PALETTE } from '../config/palette.js';

/**
 * 09 — Paths Not Taken (3D part)
 *
 * The museum's only real floor: dark and dusty, its grain borrowed from
 * the paper scan's normal map, tiled. Footprints appear in the dust ahead
 * of the visitor, reach a fork, and then seven paths leave it at once.
 *
 * The light: a spotlight carried with the camera, aimed wherever the mouse
 * points on the floor (a ray from the camera through the pointer, hitting
 * the floor's plane) — you look down the paths you didn't take. When the
 * camera rises above the fork, a second, wide light shows them all.
 */

const LIGHT = { torch: 34, lamp: 16, overview: 30 };

export function createPathsScene(stage) {
  const { fork } = PATHS_ROOM;

  const group = new THREE.Group();
  group.name = 'paths-not-taken';
  group.visible = false;
  stage.scene.add(group);

  // The torch travels with the camera; its target is steered by the pointer.
  const torch = new THREE.SpotLight(PALETTE.light, 0, 18, 0.42, 1, 1.5);
  torch.position.set(0.25, 0.25, 0);
  stage.rig.add(torch);
  group.add(torch.target);

  // A gentler light that always falls a few steps ahead, so the trail
  // stays visible wherever the visitor points the torch.
  const lamp = new THREE.SpotLight(PALETTE.light, 0, 9, 0.55, 1, 1.5);
  lamp.position.set(0, 0.2, 0);
  lamp.target.position.set(0, -1.6, -3.4);
  stage.rig.add(lamp, lamp.target);

  const overview = new THREE.SpotLight(PALETTE.light, 0, 20, 0.8, 0.95, 1.2);
  overview.position.set(fork.x, FLOOR_Y + 9, fork.z - 2);
  overview.target.position.set(fork.x, FLOOR_Y, fork.z - 4);
  group.add(overview, overview.target);

  // Animated only by pathsScroll.js
  const state = {
    presence: 0, // the room's lights
    walk: 0, // how far the footprints have been walked (see footprints.js)
    overview: 0, // the wide light over the fork
    fade: 0, // 1 = all footprints gone
  };

  let prints = null;

  async function load() {
    const paper = await loadPaperTextures();

    // A dusty floor. The shared normal map is cloned so it can tile
    // differently here without changing the letters and the book.
    const grain = paper.normal.clone();
    grain.repeat.set(14, 14);
    grain.needsUpdate = true;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(44, 44),
      new THREE.MeshStandardMaterial({
        color: '#6a6358',
        roughness: 1,
        normalMap: grain,
        normalScale: new THREE.Vector2(0.6, 0.6),
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(fork.x, FLOOR_Y, fork.z - 4);
    group.add(floor);

    prints = createFootprints({
      fork,
      trailStart: PATHS_ROOM.trailStart,
      branches: PATHS_ROOM.branches,
      floorY: FLOOR_Y,
    });
    group.add(prints.mesh);
  }

  // Pointer → a point on the floor.
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y);
  const hit = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const camPos = new THREE.Vector3();

  function update(time, delta) {
    const p = state.presence;
    torch.intensity = LIGHT.torch * p;
    lamp.intensity = LIGHT.lamp * p * (1 - 0.6 * state.overview);
    overview.intensity = LIGHT.overview * p * state.overview;
    const visible = !!prints && p > 0.001;
    group.visible = visible;
    if (!visible) return;

    prints.uniforms.uWalk.value = state.walk;
    prints.uniforms.uFade.value = state.fade;

    // Aim the torch where the pointer meets the floor (no further than 14m).
    stage.camera.getWorldPosition(camPos);
    ndc.set(stage.pointer.x, stage.pointer.y);
    raycaster.setFromCamera(ndc, stage.camera);
    if (raycaster.ray.intersectPlane(floorPlane, hit)) {
      if (hit.distanceTo(camPos) > 14) hit.sub(camPos).setLength(14).add(camPos);
      aim.lerp(hit, 1 - Math.exp(-delta * 5));
    } else {
      aim.set(camPos.x, FLOOR_Y, camPos.z - 4);
    }
    torch.target.position.copy(aim);
  }

  stage.onUpdate(update);

  return { group, state, load };
}
