import * as THREE from 'three';
import { createRandom } from '../utils/random.js';

/**
 * The open book of Room 06, built in code from the real paper scans.
 *
 * HOW A PAGE TURNS
 * A page is a strip of paper, 28 columns wide, hinged at the spine (x = 0).
 * For a given turn amount e (0 = lying on the right, 1 = lying on the left)
 * every column gets an angle: the base angle sweeps 0 → π, and while the
 * page is in the air its outer edge lags behind (the "curl"). Walking from
 * the spine outward and adding up each column's direction (cos a, sin a)
 * gives the bent shape — like drawing a curve one small step at a time.
 *
 * A page has two sides: a FrontSide mesh (the right-hand page) and a
 * BackSide mesh sharing the same geometry (what you see once it has turned).
 */

const SEGMENTS = 28;
const LIFT = 0.2; // how much pages rise from the spine when the book lies open
const CURL = 0.95; // how much the outer edge lags while turning
const STACK = 0.0016; // paper thickness between stacked pages

export const BOOK_SIZE = { pageWidth: 0.92, pageHeight: 1.24 };

const smooth = (x) => x * x * (3 - 2 * x);

// --- Page textures: paper scan + typeset text --------------------------------

function paperCanvas(paper, seed, W, H) {
  const random = createRandom(seed);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  // A random crop of the scan with the page's proportions, kept inside the image.
  const img = paper.color.image;
  const cropW = Math.min(img.width * 0.7, img.height / (H / W));
  const cropH = cropW * (H / W);
  ctx.drawImage(img, random.range(0, img.width - cropW), random.range(0, img.height - cropH), cropW, cropH, 0, 0, W, H);
  // Lift toward ivory, then age the edges.
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgba(250, 244, 230, 0.5)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';
  const age = ctx.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.95);
  age.addColorStop(0, '#ffffff');
  age.addColorStop(1, '#d2c1a0');
  ctx.fillStyle = age;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  return { canvas, ctx };
}

/** Wraps `text` into lines that fit `maxWidth` (canvas has no word wrap). */
function wrap(ctx, text, maxWidth, indent) {
  const lines = [];
  let line = '';
  let width = maxWidth - indent;
  for (const word of text.split(' ')) {
    const attempt = line ? `${line} ${word}` : word;
    if (ctx.measureText(attempt).width > width && line) {
      lines.push(line);
      line = word;
      width = maxWidth;
    } else {
      line = attempt;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function createPageTexture(paper, content, seed, { mirrored = false } = {}) {
  const W = 600;
  const H = 808;
  const { canvas, ctx } = paperCanvas(paper, seed, W, H);
  const ink = 'rgba(38, 30, 22, 0.9)';
  ctx.fillStyle = ink;
  ctx.textBaseline = 'alphabetic';

  if (content) {
    const margin = 72;
    let y = 190;

    if (content.heading) {
      ctx.textAlign = 'center';
      ctx.font = 'italic 300 40px "Cormorant Garamond"';
      ctx.fillText(content.heading, W / 2, 150);
      ctx.fillRect(W / 2 - 22, 172, 44, 1.5); // a small rule under the heading
      y = 250;
    }

    if (content.body) {
      ctx.textAlign = 'left';
      ctx.font = '300 31px "Cormorant Garamond"';
      const lines = wrap(ctx, content.body, W - margin * 2, 34);
      lines.forEach((line, i) => {
        ctx.fillText(line, margin + (i === 0 ? 34 : 0), y);
        y += 46;
      });
    }

    if (content.folio) {
      ctx.textAlign = 'center';
      ctx.font = '300 22px "Cormorant Garamond"';
      ctx.fillText(content.folio, W / 2, H - 56);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (mirrored) {
    // The back of a page is seen from behind; flip the image so text reads correctly.
    texture.wrapS = THREE.RepeatWrapping;
    texture.repeat.x = -1;
    texture.offset.x = 1;
  }
  return texture;
}

// --- One turnable page -----------------------------------------------------------

function createPage({ front, back, paper, seed, stackIndex, pageCount }) {
  const { pageWidth: W, pageHeight: H } = BOOK_SIZE;
  const geometry = new THREE.PlaneGeometry(W, H, SEGMENTS, 1);
  geometry.translate(W / 2, 0, 0); // hinge at x = 0 (the spine)

  const pos = geometry.attributes.position;
  const rows = pos.count / (SEGMENTS + 1);
  const rowY = [];
  for (let r = 0; r < rows; r++) rowY.push(pos.getY(r * (SEGMENTS + 1)));

  const material = (map, side) =>
    new THREE.MeshStandardMaterial({
      map,
      normalMap: paper.normal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.95,
      metalness: 0,
      side,
    });

  const frontMesh = new THREE.Mesh(geometry, material(front, THREE.FrontSide));
  const backMesh = new THREE.Mesh(geometry, material(back, THREE.BackSide));
  for (const mesh of [frontMesh, backMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  const object = new THREE.Group();
  object.add(frontMesh, backMesh);

  const xs = new Float32Array(SEGMENTS + 1);
  const zs = new Float32Array(SEGMENTS + 1);
  let current = -1;

  /** e: 0 = resting on the right, 1 = resting on the left. */
  function setTurn(e) {
    if (Math.abs(e - current) < 1e-4) return; // nothing changed → skip the work
    current = e;

    const ds = W / SEGMENTS;
    const lift = Math.sin(Math.PI * e); // 0 at rest, 1 mid-air
    // Resting height in the stack: page 0 is on top on the right, at the bottom on the left.
    const offset = THREE.MathUtils.lerp((pageCount - stackIndex) * STACK, (stackIndex + 1) * STACK, e);

    xs[0] = 0;
    zs[0] = offset;
    for (let j = 1; j <= SEGMENTS; j++) {
      const u = (j - 0.5) / SEGMENTS;
      const rest = LIFT * (1 - u) ** 3;
      const angle = (1 - e) * rest + e * (Math.PI - rest) - CURL * lift * u ** 1.3;
      xs[j] = xs[j - 1] + Math.cos(angle) * ds;
      zs[j] = zs[j - 1] + Math.sin(angle) * ds;
    }

    for (let r = 0; r < rows; r++) {
      for (let j = 0; j <= SEGMENTS; j++) {
        pos.setXYZ(r * (SEGMENTS + 1) + j, xs[j], rowY[r], zs[j]);
      }
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }

  setTurn(0);
  return { object, setTurn, materials: [frontMesh.material, backMesh.material] };
}

// --- The whole book ----------------------------------------------------------------

/**
 * @param pages      [{ front, back }] contents (see config/stories.js)
 * @param titlePage  content of the left page before anything turns
 */
export function createBook({ paper, pages, titlePage }) {
  const { pageWidth: W, pageHeight: H } = BOOK_SIZE;
  const group = new THREE.Group();
  group.name = 'book';

  const blank = createPageTexture(paper, null, 900);
  const blankMirrored = createPageTexture(paper, null, 901, { mirrored: true });

  // Cover: a cloth-bound board behind both pages.
  const cloth = new THREE.MeshStandardMaterial({
    color: '#3a2a20',
    roughness: 0.78,
    normalMap: paper.normal,
    normalScale: new THREE.Vector2(0.6, 0.6),
  });
  const cover = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.08, H + 0.07, 0.035), cloth);
  cover.position.z = -0.048;
  cover.receiveShadow = true;
  group.add(cover);

  // The two blocks of pages under the open spread.
  const edge = new THREE.MeshStandardMaterial({ color: '#d8ccb3', roughness: 0.95 });
  for (const side of [-1, 1]) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(W - 0.01, H - 0.01, 0.026), edge);
    block.position.set((side * W) / 2, 0, -0.018);
    block.receiveShadow = true;
    group.add(block);
  }

  // Static pages: the title page on the left, the last (blank) page on the right.
  const leftBase = createPage({
    front: blank,
    back: createPageTexture(paper, titlePage, 902, { mirrored: true }),
    paper,
    seed: 902,
    stackIndex: -1,
    pageCount: 0,
  });
  leftBase.setTurn(1);
  leftBase.object.position.z = -0.002;
  const rightBase = createPage({ front: blank, back: blankMirrored, paper, seed: 903, stackIndex: 0, pageCount: 0 });
  rightBase.setTurn(0);
  rightBase.object.position.z = -0.002;
  group.add(leftBase.object, rightBase.object);

  // Turning pages.
  const turning = pages.map((page, i) =>
    createPage({
      front: page.front ? createPageTexture(paper, page.front, 910 + i * 2) : blank,
      back: page.back ? createPageTexture(paper, page.back, 911 + i * 2, { mirrored: true }) : blankMirrored,
      paper,
      seed: 910 + i,
      stackIndex: i,
      pageCount: pages.length,
    })
  );
  turning.forEach((page) => group.add(page.object));

  /** turn: 0 … pages.length. Page i turns while `turn` goes from i to i + 1. */
  function setTurn(turn) {
    turning.forEach((page, i) => page.setTurn(smooth(THREE.MathUtils.clamp(turn - i, 0, 1))));
  }
  setTurn(0);

  return { group, setTurn };
}
