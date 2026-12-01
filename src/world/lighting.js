import * as THREE from 'three';
import { PALETTE } from '../config/palette.js';
import { device } from '../utils/device.js';

/**
 * Reusable museum lighting. Every room is lit the way real exhibits are:
 *   key  — one strong, warm spotlight from above-front (the "museum light")
 *   rim  — a faint cool light from behind that traces the object's edges,
 *          separating it from the black background
 * No ambient light: the darkness must stay truly dark.
 */

/** A warm spotlight that casts soft shadows. */
export function createKeyLight({
  color = PALETTE.light,
  intensity = 60,
  angle = 0.32,
  penumbra = 0.85,
  distance = 14,
  castShadow = true,
} = {}) {
  const light = new THREE.SpotLight(color, intensity, distance, angle, penumbra, 1.6);

  if (castShadow) {
    light.castShadow = true;
    const size = device.isSmall ? 512 : 1024;
    light.shadow.mapSize.set(size, size);
    light.shadow.camera.near = 0.5;
    light.shadow.camera.far = distance;
    light.shadow.bias = -0.0004;
    light.shadow.normalBias = 0.02;
    light.shadow.radius = 6; // soft edge
  }

  return light;
}

/** A dim, cool light from behind for silhouette edges. */
export function createRimLight({ color = '#9fb0c8', intensity = 1.2 } = {}) {
  return new THREE.DirectionalLight(color, intensity);
}

/**
 * An invisible floor that only shows shadows. Combined with the light pool,
 * the floating object visibly "belongs" to the space beneath it.
 */
export function createShadowCatcher({ size = 10, opacity = 0.55 } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.ShadowMaterial({ opacity, transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}
