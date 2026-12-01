import * as THREE from 'three';
import { createLetterTexture } from './paper.js';

/**
 * A paper boat, folded (in code) from one of the unsent letters, with a
 * small candle burning inside.
 *
 * The shape is the classic folded boat, made of flat paper faces:
 * a V-shaped hull (two sloped sides and two triangular ends) and a
 * centre sail. Every face is UV-mapped flat across the letter, so the
 * handwriting runs across the folds like real folded paper.
 * Size ≈ 0.52m long; scale as needed.
 */

function boatGeometry() {
  // Keel along x at the waterline, rim higher and wider on both sides (±z).
  const A = [-0.16, 0, 0];
  const B = [0.16, 0, 0];
  const C = [-0.26, 0.09, 0.08];
  const D = [0.26, 0.09, 0.08];
  const E = [-0.26, 0.09, -0.08];
  const F = [0.26, 0.09, -0.08];
  // Sail: two thin layers of the centre fold.
  const G = [-0.15, 0.09, 0.012];
  const H = [0.15, 0.09, 0.012];
  const G2 = [-0.15, 0.09, -0.012];
  const H2 = [0.15, 0.09, -0.012];
  const I = [0, 0.29, 0];

  const triangles = [
    [A, B, D], [A, D, C], // side facing +z
    [A, F, B], [A, E, F], // side facing −z
    [A, C, E], [B, F, D], // the two ends
    [G, H, I], [H2, G2, I], // sail
  ];

  const positions = [];
  const uvs = [];
  for (const tri of triangles) {
    for (const [x, y, z] of tri) {
      positions.push(x, y, z);
      uvs.push((x + 0.26) / 0.52, y / 0.29); // flat across the letter
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

let sharedGeometry = null;
let glowTexture = null;

/** A soft round glow, drawn once and shared by every candle. */
function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255, 236, 200, 1)');
  g.addColorStop(0.18, 'rgba(255, 190, 110, 0.65)');
  g.addColorStop(0.5, 'rgba(255, 150, 70, 0.14)');
  g.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

export function createPaperBoat({ paper, lines, seed }) {
  sharedGeometry ??= boatGeometry();
  const map = createLetterTexture({ lines, paper, seed });

  const hull = new THREE.Mesh(
    sharedGeometry,
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.95,
      side: THREE.DoubleSide,
      // The candle lights the paper from inside: a faint warm self-glow.
      emissive: '#ffb066',
      emissiveMap: map,
      emissiveIntensity: 0.18,
    })
  );

  const candle = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: '#ffd29a',
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  );
  candle.position.set(0, 0.12, 0);
  candle.scale.setScalar(0.42);

  const boat = new THREE.Group();
  boat.add(hull, candle);

  /** Candle flicker (call every frame). */
  function flicker(time, phase) {
    const f = 0.85 + 0.1 * Math.sin(time * 9 + phase) + 0.05 * Math.sin(time * 23 + phase * 3);
    candle.scale.setScalar(0.42 * f);
    candle.material.opacity = f;
  }

  return { object: boat, flicker };
}
