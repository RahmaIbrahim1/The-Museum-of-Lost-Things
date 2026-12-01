import * as THREE from 'three';
import { loadTexture } from './loaders.js';
import { createRandom } from '../utils/random.js';

/**
 * Letters made from real paper.
 *
 * The surface is a scanned paper material from AmbientCG (colour, creased
 * normal map, roughness). The handwriting is drawn onto a <canvas> on top
 * of the real paper scan, in a handwriting typeface, then used as the
 * letter's colour texture. The sheet itself is bent: folded in thirds,
 * the way a letter that lived in an envelope stays folded.
 */

export const HANDWRITING_FONT = 'La Belle Aurore';

/**
 * Loads the shared paper maps once; every letter (and the clock dial in
 * Room 04) reuses them. The promise is cached so a second caller doesn't
 * download anything again.
 */
let paperPromise = null;

export function loadPaperTextures() {
  paperPromise ??= (async () => {
    const [color, normal, roughness] = await Promise.all([
      loadTexture('textures/paper/paper_color.webp', { color: true }),
      loadTexture('textures/paper/paper_normal.webp', { repeat: true }),
      loadTexture('textures/paper/paper_roughness.webp', { repeat: true }),
    ]);
    // The handwriting font must be loaded before we draw with it.
    await document.fonts.load(`40px "${HANDWRITING_FONT}"`);
    return { color, normal, roughness };
  })();
  return paperPromise;
}

/** Draws paper + handwriting into a canvas and returns it as a texture. */
export function createLetterTexture({ lines, paper, seed = 1 }) {
  const random = createRandom(seed);
  const W = 512;
  const H = 704;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. The real paper scan (a different crop for each letter).
  // A crop with the letter's proportions, kept inside the image (a crop that
  // ran past the bottom would leave an unpainted strip).
  const img = paper.color.image;
  const cropW = Math.min(img.width * 0.62, img.height / (H / W));
  const cropH = cropW * (H / W);
  ctx.drawImage(img, random.range(0, img.width - cropW), random.range(0, img.height - cropH), cropW, cropH, 0, 0, W, H);

  // 2. Age: edges a little darker, like paper kept in a drawer.
  ctx.globalCompositeOperation = 'multiply';
  const age = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.85);
  age.addColorStop(0, '#ffffff');
  age.addColorStop(1, '#cbb89a');
  ctx.fillStyle = age;
  ctx.fillRect(0, 0, W, H);

  // Lift the scan toward ivory so warm light doesn't turn it orange.
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgba(250, 244, 232, 0.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';

  // 3. Ink. Each line slightly crooked — written by hand, never quite straight.
  ctx.fillStyle = 'rgba(38, 31, 24, 0.88)';
  ctx.font = `46px "${HANDWRITING_FONT}"`;
  ctx.textBaseline = 'alphabetic';
  let y = 140 + random.range(-20, 20);
  for (const line of lines) {
    ctx.save();
    ctx.translate(40 + random.range(-6, 10), y);
    ctx.rotate(random.range(-0.025, 0.02));
    ctx.fillText(line, 0, 0, W - 70); // maxWidth: squeeze long lines instead of clipping
    ctx.restore();
    y += 82 + random.range(-4, 6);
  }
  ctx.globalCompositeOperation = 'source-over';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A sheet folded in thirds, with a slight curl across its width. */
export function createLetterGeometry({ width = 0.34, height = 0.46, fold = 0.022, curl = 0.03 } = {}) {
  const geometry = new THREE.PlaneGeometry(width, height, 10, 18);
  const pos = geometry.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const v = pos.getY(i) / height + 0.5; // 0 bottom → 1 top
    // Triangle wave with peaks at the two creases (1/3 and 2/3).
    const t = Math.min(v * 3, 2.9999);
    const panel = Math.floor(t);
    const local = t - panel;
    const zigzag = panel % 2 === 0 ? local : 1 - local;
    const bend = (x / (width / 2)) ** 2;
    pos.setZ(i, zigzag * fold + bend * curl - fold / 2);
  }

  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Paper material. The back of each sheet shows the ink only faintly,
 * as if seen through the paper (a small shader tweak via onBeforeCompile).
 */
export function createPaperMaterial({ map, paper }) {
  const material = new THREE.MeshStandardMaterial({
    map,
    normalMap: paper.normal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: paper.roughness,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
       if (!gl_FrontFacing) {
         // Back of the sheet: ink fades to a faint shadow through the paper.
         diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.rgb, vec3(0.72, 0.66, 0.56)), 0.85);
       }`
    );
  };

  return material;
}

/** One complete letter: geometry + its own handwritten texture. */
export function createLetter({ lines, paper, seed }) {
  const map = createLetterTexture({ lines, paper, seed });
  const mesh = new THREE.Mesh(createLetterGeometry(), createPaperMaterial({ map, paper }));
  return mesh;
}
