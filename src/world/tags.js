import * as THREE from 'three';
import { createRandom } from '../utils/random.js';
import { HANDWRITING_FONT } from './paper.js';

/**
 * Paper luggage tags on strings — Room 08's lost-property store.
 *
 * INSTANCING: ~1,400 tags, but only ONE geometry, ONE material and ONE
 * draw call. An InstancedMesh draws the same shape many times; each copy
 * gets its own transform (a 4×4 matrix) from `instanceMatrix`.
 *
 * Every tag shows a different label: all 16 labels are drawn into one
 * texture ATLAS (a 4×4 grid), and a per-copy attribute `aTagCell` tells
 * the shader which cell of the grid to show. We add that one line to
 * Three.js's built-in material with onBeforeCompile.
 *
 * Each tag hangs from the top of its string (the origin), so rotating the
 * copy makes it swing from the string like a real tag.
 */

export const TAG = { width: 0.13, height: 0.24, string: 0.28 };
const HOLE_FROM_TOP = 0.03;

// --- Geometry ----------------------------------------------------------------------

/** The tag: a card with clipped top corners and a punched hole. */
export function createTagGeometry() {
  const { width: w, height: h, string: L } = TAG;
  const top = -L;
  const bottom = -L - h;
  const cut = 0.035;

  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, bottom);
  shape.lineTo(w / 2, bottom);
  shape.lineTo(w / 2, top - cut);
  shape.lineTo(w / 2 - cut, top);
  shape.lineTo(-w / 2 + cut, top);
  shape.lineTo(-w / 2, top - cut);
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, top - HOLE_FROM_TOP, 0.009, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geometry = new THREE.ShapeGeometry(shape, 16);

  // UVs 0–1 across the tag body, so a texture (or one atlas cell) fills it.
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) - bottom) / h);
  }
  return geometry;
}

/** The string: a hair-thin strip from the hanging point down to the hole. */
export function createStringGeometry() {
  const length = TAG.string + HOLE_FROM_TOP - 0.009;
  const geometry = new THREE.PlaneGeometry(0.0025, length);
  geometry.translate(0, -length / 2, 0);
  return geometry;
}

// --- Textures ---------------------------------------------------------------------

/** Draws one tag (paper, border, eyelet, number, handwriting) into a canvas area. */
function drawTag(ctx, paperImage, random, x, y, w, h, { number, lines, scale = 1 }) {
  // Paper: a random crop of the real scan, lifted toward a warm manila.
  const cropW = paperImage.width * 0.3;
  const cropH = Math.min(cropW * (h / w), paperImage.height);
  ctx.drawImage(paperImage, random.range(0, paperImage.width - cropW), random.range(0, paperImage.height - cropH), cropW, cropH, x, y, w, h);
  ctx.fillStyle = 'rgba(235, 214, 170, 0.35)';
  ctx.fillRect(x, y, w, h);

  // Thin printed border.
  ctx.strokeStyle = 'rgba(120, 70, 40, 0.55)';
  ctx.lineWidth = 2 * scale;
  ctx.strokeRect(x + 10 * scale, y + 10 * scale, w - 20 * scale, h - 20 * scale);

  // Eyelet ring around the hole.
  const eyeY = y + (HOLE_FROM_TOP / TAG.height) * h;
  ctx.beginPath();
  ctx.arc(x + w / 2, eyeY, 16 * scale, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(150, 120, 80, 0.8)';
  ctx.fill();

  // Printed number.
  ctx.fillStyle = 'rgba(120, 70, 40, 0.9)';
  ctx.textAlign = 'center';
  ctx.font = `500 ${15 * scale}px "Inter Tight", sans-serif`;
  ctx.fillText(number.toUpperCase(), x + w / 2, eyeY + 46 * scale);
  ctx.fillRect(x + w * 0.2, eyeY + 58 * scale, w * 0.6, 1.5 * scale);

  // Handwriting.
  ctx.fillStyle = 'rgba(30, 26, 34, 0.9)';
  ctx.font = `${30 * scale}px "${HANDWRITING_FONT}"`;
  let lineY = eyeY + 118 * scale;
  for (const line of lines) {
    ctx.fillText(line, x + w / 2, lineY, w - 36 * scale);
    lineY += 44 * scale;
  }
}

/** A 4×4 atlas of 16 different tags. */
function createAtlas(paper, labels, seed) {
  const random = createRandom(seed);
  const cellW = 256;
  const cellH = Math.round((cellW * TAG.height) / TAG.width);
  const canvas = document.createElement('canvas');
  canvas.width = cellW * 4;
  canvas.height = cellH * 4;
  const ctx = canvas.getContext('2d');

  labels.forEach((label, k) => {
    const col = k % 4;
    const row = Math.floor(k / 4);
    // Long labels go on two lines.
    const words = label.split(' ');
    const lines = label.length > 14 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [label];
    drawTag(ctx, paper.color.image, random, col * cellW, row * cellH, cellW, cellH, {
      number: `No. ${1000 + Math.floor(random.next() * 8999)}`,
      lines,
      scale: 0.8,
    });
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The single large tag read up close. */
export function createHeroTag({ paper, content }) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * TAG.height) / TAG.width);
  const ctx = canvas.getContext('2d');
  drawTag(ctx, paper.color.image, createRandom(4417), 0, 0, canvas.width, canvas.height, {
    number: content.number,
    lines: content.lines,
    scale: 1.55,
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(createTagGeometry(), new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide, normalMap: paper.normal, normalScale: new THREE.Vector2(0.3, 0.3) })),
    new THREE.Mesh(createStringGeometry(), new THREE.MeshStandardMaterial({ color: '#8a7a63', roughness: 1, side: THREE.DoubleSide }))
  );
  return group;
}

// --- The field of tags ---------------------------------------------------------------

export function createTagField({ paper, labels, count, field, seed = 808 }) {
  const random = createRandom(seed);

  const tagGeometry = createTagGeometry();
  const atlas = createAtlas(paper, labels, seed);

  const tagMaterial = new THREE.MeshStandardMaterial({
    map: atlas,
    normalMap: paper.normal,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  // One extra shader line: shrink the 0–1 UVs into this copy's atlas cell.
  tagMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aTagCell;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = (vMapUv + aTagCell) * 0.25;\n#endif');
  };

  const tags = new THREE.InstancedMesh(tagGeometry, tagMaterial, count);
  const strings = new THREE.InstancedMesh(
    createStringGeometry(),
    new THREE.MeshStandardMaterial({ color: '#8a7a63', roughness: 1, side: THREE.DoubleSide }),
    count
  );
  strings.instanceMatrix = tags.instanceMatrix; // the strings move exactly with their tags
  tags.frustumCulled = strings.frustumCulled = false;
  tags.instanceMatrix.setUsage(THREE.DynamicDrawUsage); // updated every frame

  // Per-copy data.
  const cells = new Float32Array(count * 2);
  const home = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  const speed = new Float32Array(count);
  const yaw = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const k = Math.floor(random.next() * labels.length);
    cells[i * 2] = k % 4;
    cells[i * 2 + 1] = 3 - Math.floor(k / 4); // atlas rows count from the top; UVs from the bottom
    home[i * 3] = random.range(-field.xHalf, field.xHalf);
    home[i * 3 + 1] = random.range(field.yMin, field.yMax);
    home[i * 3 + 2] = random.range(field.zFar, field.zNear);
    phase[i] = random.range(0, 100);
    speed[i] = random.range(0.5, 1.1);
    yaw[i] = random.range(-0.5, 0.5);
  }
  tagGeometry.setAttribute('aTagCell', new THREE.InstancedBufferAttribute(cells, 2));

  const group = new THREE.Group();
  group.add(tags, strings);

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);

  /** Swing every tag. `wind` (0–1) sends a wave of motion through the rows. */
  function update(time, wind) {
    for (let i = 0; i < count; i++) {
      const x = home[i * 3];
      const z = home[i * 3 + 2];
      const t = time * speed[i] + phase[i];
      const gust = wind * Math.sin(x * 0.55 + z * 0.25 - time * 2.2);
      euler.set(
        Math.cos(t * 0.8) * 0.04 + gust * 0.25,
        yaw[i] + Math.sin(t * 0.3) * 0.25 + gust * 0.4,
        Math.sin(t) * 0.07 + gust * 0.35
      );
      quaternion.setFromEuler(euler);
      position.set(x, home[i * 3 + 1], z);
      matrix.compose(position, quaternion, one);
      tags.setMatrixAt(i, matrix);
    }
    tags.instanceMatrix.needsUpdate = true;
  }

  update(0, 0);
  return { group, update };
}
