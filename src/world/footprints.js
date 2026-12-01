import * as THREE from 'three';
import { createRandom } from '../utils/random.js';

/**
 * Footprints in the dust — one trail to a fork, then seven paths from it.
 *
 * Every footprint is one copy of a single flat quad (InstancedMesh, one
 * draw call). The trick that makes them appear one step at a time:
 * each copy carries an `aAppear` number (0–1). The scroll sets a single
 * uniform `uWalk`; in the shader a print is visible once uWalk has passed
 * its aAppear. No JavaScript per footprint per frame at all.
 */

const STRIDE = 0.4; // metres between consecutive prints
const GAIT = 0.12; // half the distance between left and right feet
const TOE_OUT = 0.13; // radians: people walk with their toes turned slightly outward
const PRINT = { width: 0.11, length: 0.28 };

/**
 * A shoe print, drawn the way a real one looks pressed into dust:
 *  - a SOLE (rounded toe, widest at the ball of the foot, narrowing toward
 *    the arch) and a separate HEEL block with a flat front edge — with bare
 *    floor between them, where the arch of the shoe never touched the ground
 *  - a grainy, sketched fill: hundreds of fine strokes, not a flat smudge
 *  - a slightly darker rim, where the shoe pressed hardest
 * Drawn as a RIGHT shoe (big-toe side on the left, toe pointing up);
 * left prints are the same quad mirrored.
 */
function createPrintTexture() {
  const W = 160;
  const H = 400;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const random = createRandom(9);

  // --- The two outlines --------------------------------------------------------
  const sole = new Path2D();
  sole.moveTo(W * 0.3, H * 0.6); // inner edge, at the arch
  sole.bezierCurveTo(W * 0.16, H * 0.44, W * 0.06, H * 0.26, W * 0.12, H * 0.12); // up the inside
  sole.bezierCurveTo(W * 0.18, H * 0.01, W * 0.62, H * -0.01, W * 0.8, H * 0.1); // around the toe
  sole.bezierCurveTo(W * 0.95, H * 0.2, W * 0.92, H * 0.38, W * 0.78, H * 0.6); // down the outside
  sole.bezierCurveTo(W * 0.62, H * 0.64, W * 0.44, H * 0.64, W * 0.3, H * 0.6); // across the arch
  sole.closePath();

  const heel = new Path2D();
  heel.moveTo(W * 0.26, H * 0.71); // flat-ish front edge of the heel
  heel.quadraticCurveTo(W * 0.5, H * 0.69, W * 0.76, H * 0.71);
  heel.bezierCurveTo(W * 0.82, H * 0.86, W * 0.72, H * 0.98, W * 0.5, H * 0.98); // round back
  heel.bezierCurveTo(W * 0.28, H * 0.98, W * 0.2, H * 0.86, W * 0.26, H * 0.71);
  heel.closePath();

  const shapes = [sole, heel];

  // --- Fill: a grey base, then sketched strokes, inside each shape ------------
  for (const shape of shapes) {
    ctx.save();
    ctx.clip(shape);

    ctx.fillStyle = 'rgb(112, 112, 112)';
    ctx.fillRect(0, 0, W, H);

    ctx.lineCap = 'round';
    for (let i = 0; i < 1300; i++) {
      const x = random.range(0, W);
      const y = random.range(0, H);
      const angle = random.range(-1.1, -0.5); // mostly diagonal, like pencil hatching
      const length = random.range(6, 22);
      const shade = Math.round(random.range(15, 75));
      ctx.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, ${random.range(0.35, 0.8)})`;
      ctx.lineWidth = random.range(0.8, 2.2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
      ctx.stroke();
    }
    ctx.restore();

    // Darker rim where the shoe pressed hardest (drawn twice, slightly offset,
    // so the line wavers like a real edge).
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.75)';
    ctx.lineWidth = 3;
    ctx.stroke(shape);
    ctx.save();
    ctx.translate(random.range(-1, 1), random.range(-1, 1));
    ctx.strokeStyle = 'rgba(30, 30, 30, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke(shape);
    ctx.restore();
  }

  // --- Dust specks lifted back out, so it isn't perfectly clean ---------------
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(0, 0, 0, ${random.range(0.3, 0.9)})`;
    ctx.fillRect(random.range(0, W), random.range(0, H), random.range(1, 2.5), random.range(1, 2.5));
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * @param fork        { x, z } where the paths split
 * @param trailStart  z of the first footprint
 * @param branches    how many paths leave the fork
 * @param floorY      floor height
 */
export function createFootprints({ fork, trailStart, branches, floorY, seed = 909 }) {
  const random = createRandom(seed);
  const steps = [];

  // The one path that was taken: straight to the fork.
  // Its prints appear during walk 0 → 0.36 — a little ahead of the camera,
  // which reaches the fork at ≈0.47, so the steps always lead the way.
  const trailSteps = Math.floor((trailStart - fork.z) / STRIDE);
  for (let k = 0; k < trailSteps; k++) {
    const side = k % 2 ? 1 : -1; // +1 = right foot, −1 = left foot
    // A gentle, unhurried wander that straightens out as it reaches the fork.
    const wander = Math.sin(k * 0.2) * 0.35 * (1 - k / trailSteps);
    const wanderSlope = Math.cos(k * 0.2) * 0.07 * (1 - k / trailSteps); // which way the path is heading
    steps.push({
      x: fork.x + wander + side * GAIT + random.range(-0.015, 0.015),
      z: trailStart - k * STRIDE,
      yaw: -wanderSlope - side * TOE_OUT + random.range(-0.04, 0.04),
      left: side < 0,
      appear: 0.36 * (k / trailSteps),
    });
  }

  // Every path not taken: a fan of meandering trails, all walked at once.
  // Their prints appear during walk 0.55 → 0.97.
  const perBranch = 24;
  for (let b = 0; b < branches; b++) {
    let heading = THREE.MathUtils.lerp(-1.15, 1.15, b / (branches - 1)); // 0 = straight ahead (−z)
    let px = fork.x;
    let pz = fork.z;
    for (let k = 0; k < perBranch; k++) {
      heading += Math.sin(k * 0.45 + b * 1.7) * 0.07; // wander a little
      const dx = Math.sin(heading);
      const dz = -Math.cos(heading);
      px += dx * STRIDE;
      pz += dz * STRIDE;
      const side = k % 2 ? 1 : -1;
      steps.push({
        x: px + side * GAIT * Math.cos(heading),
        z: pz + side * GAIT * Math.sin(heading),
        yaw: -heading - side * TOE_OUT + random.range(-0.04, 0.04),
        left: side < 0,
        appear: 0.55 + 0.42 * (k / perBranch) + b * 0.004,
      });
    }
  }

  // --- Mesh -----------------------------------------------------------------------
  const geometry = new THREE.PlaneGeometry(PRINT.width, PRINT.length);
  geometry.rotateX(-Math.PI / 2); // lie flat; the toe points along −z

  const appear = new Float32Array(steps.length);
  steps.forEach((s, i) => (appear[i] = s.appear));
  geometry.setAttribute('aAppear', new THREE.InstancedBufferAttribute(appear, 1));

  const uniforms = { uWalk: { value: 0 }, uFade: { value: 0 } };

  const material = new THREE.MeshStandardMaterial({
    map: createPrintTexture(),
    // Multiplies the drawing's greys: the strokes stay near-black, the base
    // a charcoal — darker than the dusty floor, with the sketched grain visible.
    color: '#9a9288',
    roughness: 1,
    transparent: true,
    depthWrite: false,
    polygonOffset: true, // draw on top of the floor without flickering
    polygonOffsetFactor: -2,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aAppear;\nuniform float uWalk;\nuniform float uFade;\nvarying float vVisible;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvVisible = smoothstep(aAppear, aAppear + 0.012, uWalk) * (1.0 - uFade);'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vVisible;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vVisible;');
  };

  const mesh = new THREE.InstancedMesh(geometry, material, steps.length);
  mesh.frustumCulled = false;

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  steps.forEach((s, i) => {
    quaternion.setFromAxisAngle(up, s.yaw);
    position.set(s.x, floorY + 0.003, s.z);
    scale.set(s.left ? -1 : 1, 1, 1); // a left foot is a mirrored right foot
    matrix.compose(position, quaternion, scale);
    mesh.setMatrixAt(i, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;

  return { mesh, uniforms, count: steps.length };
}
