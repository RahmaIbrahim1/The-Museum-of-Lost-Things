import * as THREE from 'three';
import gsap from 'gsap';
import { PALETTE } from '../config/palette.js';
import { device } from '../utils/device.js';

/**
 * The Stage is the one place that owns the Three.js basics:
 * renderer, scene, camera, the render loop, resizing and the mouse.
 *
 * Camera hierarchy (each layer is moved by a different system):
 *
 *   rig     → moved by SCROLL (the walk through the museum)
 *   └ camera → moved by the MOUSE (subtle parallax) + `offset` (intro dolly)
 */
export function createStage(canvas) {
  // --- Renderer -------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !device.isSmall,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(device.pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // Shadows. PCF + a per-light `shadow.radius` gives soft, filmic edges.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // --- Scene ----------------------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.void);
  // Exponential fog makes distant things dissolve into black — the museum's
  // walls are simply "darkness".
  scene.fog = new THREE.FogExp2(PALETTE.void, 0.05);

  // --- Camera ---------------------------------------------------------------
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
  const rig = new THREE.Group();
  rig.add(camera);
  scene.add(rig);

  // Extra camera offset that animations can tween (e.g. the intro dolly).
  const offset = { x: 0, y: 0, z: 0 };

  // --- Pointer --------------------------------------------------------------
  // target = where the mouse is, current = smoothed value we actually use.
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const parallax = { position: 0.28, rotation: 0.025 };

  window.addEventListener('pointermove', (event) => {
    pointer.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.targetY = -((event.clientY / window.innerHeight) * 2 - 1);
  });

  // --- Resize ---------------------------------------------------------------
  const sizes = { width: 1, height: 1 };

  function resize() {
    sizes.width = window.innerWidth;
    sizes.height = window.innerHeight;
    camera.aspect = sizes.width / sizes.height;
    // On tall phone screens, widen the lens so the scene still reads.
    camera.fov = camera.aspect < 1 ? 52 : 38;
    camera.updateProjectionMatrix();
    renderer.setSize(sizes.width, sizes.height, false);
  }
  resize();
  window.addEventListener('resize', resize);

  // --- Render loop ----------------------------------------------------------
  // We use GSAP's ticker instead of requestAnimationFrame directly, so GSAP
  // tweens and our 3D rendering always happen in the same frame.
  const updaters = new Set();

  function tick(time, deltaMs) {
    const delta = Math.min(deltaMs / 1000, 0.1);

    // Frame-rate independent smoothing toward the mouse.
    const ease = 1 - Math.exp(-delta * 2.5);
    pointer.x += (pointer.targetX - pointer.x) * ease;
    pointer.y += (pointer.targetY - pointer.y) * ease;

    camera.position.set(
      offset.x + pointer.x * parallax.position,
      offset.y + pointer.y * parallax.position * 0.6,
      offset.z
    );
    camera.rotation.set(
      pointer.y * parallax.rotation,
      -pointer.x * parallax.rotation,
      0
    );

    updaters.forEach((update) => update(time, delta));
    renderer.render(scene, camera);
  }

  gsap.ticker.add(tick);

  return {
    renderer,
    scene,
    camera,
    rig,
    offset,
    pointer,
    sizes,
    /** Register a function called every frame with (elapsedSeconds, deltaSeconds). */
    onUpdate(fn) {
      updaters.add(fn);
      return () => updaters.delete(fn);
    },
  };
}
