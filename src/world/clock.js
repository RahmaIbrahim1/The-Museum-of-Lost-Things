import * as THREE from 'three';
import { createRandom } from '../utils/random.js';

/**
 * The surreal clock of Room 04 — a sculpted object built in code.
 *
 *  - Dial: printed on the real paper scan (AmbientCG), cracked into wedges.
 *    The XII wedge is missing: the hour we lost.
 *  - Hands: engraved, blackened steel, extruded from 2D outlines.
 *    They cast shadows across the paper.
 *  - Brass bezel and two thin brass rings orbiting the clock like an
 *    armillary sphere. Brass reflects the studio HDRI.
 *
 * `update()` receives the clock's own time (which can run fast, slow,
 * backwards or stop) and how far the dial has come apart (`explode`).
 */

const TAU = Math.PI * 2;
const NUMERALS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

// --- Dial texture: paper + ink, drawn on a canvas ------------------------------
function createDialTexture({ paper, radius }) {
  const S = 1024;
  const c = S / 2;
  const px = (r) => (r / radius) * c; // world radius → canvas pixels
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');

  // Real paper scan, lifted toward ivory, edges aged.
  ctx.drawImage(paper.color.image, 0, 0, S, S);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgba(248, 240, 224, 0.45)';
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = 'multiply';
  const age = ctx.createRadialGradient(c, c, px(0.4), c, c, px(2.05));
  age.addColorStop(0, '#ffffff');
  age.addColorStop(1, '#c9b48f');
  ctx.fillStyle = age;
  ctx.fillRect(0, 0, S, S);

  const ink = 'rgba(36, 29, 22, 0.86)';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;

  // Point at clock angle θ (radians, 0 = 3 o'clock, counter-clockwise).
  const at = (r, theta) => [c + px(r) * Math.cos(theta), c - px(r) * Math.sin(theta)];

  // Chapter rings.
  [1.9, 1.66, 0.42].forEach((r, i) => {
    ctx.lineWidth = i === 2 ? 2 : 3;
    ctx.beginPath();
    ctx.arc(c, c, px(r), 0, TAU);
    ctx.stroke();
  });

  // 60 minute marks, longer every five.
  for (let i = 0; i < 60; i++) {
    const theta = Math.PI / 2 - (i * TAU) / 60;
    const major = i % 5 === 0;
    const [x1, y1] = at(1.9, theta);
    const [x2, y2] = at(major ? 1.7 : 1.8, theta);
    ctx.lineWidth = major ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Roman numerals, each turned to face outward.
  ctx.font = '300 96px "Cormorant Garamond"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  NUMERALS.forEach((numeral, k) => {
    const theta = Math.PI / 2 - (k * TAU) / 12;
    const [x, y] = at(1.36, theta);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 2 - theta);
    ctx.fillText(numeral, 0, 0);
    ctx.restore();
  });

  // A tiny maker's line under the centre.
  ctx.font = 'italic 300 30px "Cormorant Garamond"';
  ctx.fillText('tempus non redit', c, c + px(0.72));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// --- Geometry helpers ------------------------------------------------------------

/** A ring-shaped slice of the dial, between angles a0 and a1. */
function wedgeShape(r0, r1, a0, a1) {
  const shape = new THREE.Shape();
  shape.moveTo(Math.cos(a0) * r1, Math.sin(a0) * r1);
  shape.absarc(0, 0, r1, a0, a1, false);
  shape.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0);
  shape.absarc(0, 0, r0, a1, a0, true);
  shape.closePath();
  return shape;
}

/** Map the dial texture flat across x/y, so every wedge shows its own part of it. */
function planarUV(geometry, radius) {
  const pos = geometry.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / (2 * radius) + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / (2 * radius) + 0.5;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/**
 * A clock hand from half of its outline: [halfWidth, y] pairs from the tail
 * to the tip (pointing up = 12 o'clock). The other half is mirrored.
 */
function handGeometry(profile, depth = 0.012) {
  const shape = new THREE.Shape();
  shape.moveTo(profile[0][0], profile[0][1]);
  profile.slice(1).forEach(([w, y]) => shape.lineTo(w, y));
  // Mirror; skip zero-width points (the tip) so no point is duplicated.
  [...profile].reverse().forEach(([w, y]) => w > 0 && shape.lineTo(-w, y));
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
}

const HAND_PROFILES = {
  // spade-tipped hour hand
  hour: [[0.06, -0.24], [0.045, -0.05], [0.034, 0.42], [0.08, 0.55], [0.13, 0.68], [0.11, 0.78], [0.04, 0.85], [0.02, 0.96], [0, 1.04]],
  // long minute hand with a lozenge
  minute: [[0.05, -0.34], [0.03, -0.1], [0.022, 0.92], [0.075, 1.08], [0.02, 1.24], [0.012, 1.48], [0, 1.6]],
  // needle with a counterweight
  second: [[0.07, -0.52], [0.07, -0.42], [0.012, -0.38], [0.008, 1.74], [0, 1.84]],
  // the wanderer: a hair-thin hand that searches for the right time
  wanderer: [[0.012, -0.12], [0.006, 1.2], [0, 1.3]],
};

// --- Easing for the minute hand's ticks ----------------------------------------
const easeOutBack = (x) => {
  const c1 = 2.2;
  return 1 + (c1 + 1) * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};

// --- The clock -----------------------------------------------------------------
export function createClock({ paper, envMap, radius = 2, seed = 44 }) {
  const random = createRandom(seed);
  const group = new THREE.Group();
  group.name = 'clock';

  // Materials ---------------------------------------------------------------
  const dialTexture = createDialTexture({ paper, radius });
  const paperMat = new THREE.MeshStandardMaterial({
    map: dialTexture,
    normalMap: paper.normal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: paper.roughness,
    roughness: 1,
    metalness: 0,
    envMap,
  });
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#8f8068', roughness: 0.95, envMap });
  const brass = new THREE.MeshStandardMaterial({ color: '#b8935a', metalness: 1, roughness: 0.32, envMap });
  const steel = new THREE.MeshStandardMaterial({ color: '#1d1a17', metalness: 0.7, roughness: 0.3, envMap });
  const glow = new THREE.MeshStandardMaterial({
    color: '#d8b48a',
    emissive: '#d8b48a',
    emissiveIntensity: 0.6,
    metalness: 0.6,
    roughness: 0.4,
    envMap,
  });
  const materials = [
    { material: paperMat, env: 0.5 },
    { material: edgeMat, env: 0.4 },
    { material: brass, env: 1.0 },
    { material: steel, env: 0.8 },
    { material: glow, env: 0.6 },
  ];

  // Dial wedges (XII is missing) -------------------------------------------
  const DEPTH = 0.035;
  const GAP = 0.006; // hairline cracks between wedges
  const wedges = [];
  for (let k = 1; k < 12; k++) {
    const center = Math.PI / 2 - (k * TAU) / 12;
    const half = TAU / 24 - GAP;
    const geometry = new THREE.ExtrudeGeometry(wedgeShape(0.3, radius, center - half, center + half), {
      depth: DEPTH,
      bevelEnabled: false,
      curveSegments: 20,
    });
    geometry.translate(0, 0, -DEPTH); // front face at z = 0
    planarUV(geometry, radius);
    const mesh = new THREE.Mesh(geometry, [paperMat, edgeMat]);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
    wedges.push({
      mesh,
      dir: new THREE.Vector2(Math.cos(center), Math.sin(center)),
      depth: random.range(0.2, 1.6),
      push: random.range(0.1, 0.45),
      tilt: new THREE.Vector2(random.range(-0.5, 0.5), random.range(-0.5, 0.5)),
    });
  }

  // Brass bezel and centre ring -------------------------------------------
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.05, 0.055, 24, 180), brass);
  bezel.castShadow = true;
  group.add(bezel);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 12, 64), brass);
  group.add(innerRing);

  // Orbiting rings, like an armillary sphere ---------------------------------
  const rings = [2.75, 3.05].map((r) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r > 3 ? 0.009 : 0.012, 8, 220), brass);
    group.add(ring);
    return ring;
  });

  // Hands ---------------------------------------------------------------------
  const makeHand = (profile, material, z) => {
    const mesh = new THREE.Mesh(handGeometry(profile), material);
    mesh.position.z = z;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const hands = {
    hour: makeHand(HAND_PROFILES.hour, steel, 0.05),
    minute: makeHand(HAND_PROFILES.minute, steel, 0.08),
    second: makeHand(HAND_PROFILES.second, brass, 0.11),
    wanderer: makeHand(HAND_PROFILES.wanderer, glow, 0.14),
  };

  // Centre finial (a small turned brass dome) -----------------------------
  const finial = new THREE.Mesh(
    new THREE.LatheGeometry(
      [[0, 0.1], [0.04, 0.095], [0.08, 0.07], [0.11, 0.03], [0.12, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)),
      40
    ),
    brass
  );
  finial.rotation.x = Math.PI / 2; // lathe axis y → facing us
  finial.position.z = 0.15;
  group.add(finial);

  // --- Animation ---------------------------------------------------------------
  /**
   * @param time       real seconds (for the gentle ring motion)
   * @param clockTime  the clock's own, warped time (drives the hands)
   * @param explode    0 = whole, 1 = coming apart, 2+ = scattered
   * @param nudge      extra angle from the mouse (time follows your hand)
   * @param presence   0–1, scales reflections so the clock can vanish in the dark
   */
  function update({ time, clockTime: t, explode: e, nudge = 0, presence = 1 }) {
    materials.forEach(({ material, env }) => (material.envMapIntensity = env * presence));

    // Hour hand runs BACKWARDS.
    const hour = 2.1 - t * 0.05 + nudge * 0.5;
    // Minute hand ticks forward with a spring… and every 7th tick slips back 3.
    const ticks = t * 1.2;
    const tick = Math.floor(ticks);
    const effective = tick - 3 * Math.floor(tick / 7);
    const snap = easeOutBack(Math.min((ticks - tick) * 4, 1));
    const minute = ((effective - 1 + snap) * TAU) / 60 + nudge;
    // Second hand: fast, but it hesitates and stutters.
    const second = t * 0.9 + 0.35 * Math.sin(t * 2.3) + 0.2 * Math.sin(t * 5.7) * Math.max(0, Math.sin(t * 0.6));
    // The wanderer never settles; it keeps searching around midnight.
    const wanderer = Math.sin(t * 0.37) * 1.3 + Math.sin(t * 1.13) * 0.45 + Math.sin(t * 2.9) * 0.08;

    // Rotation.z is counter-clockwise, clocks turn clockwise → negate.
    hands.hour.rotation.z = -hour;
    hands.minute.rotation.z = -minute;
    hands.second.rotation.z = -second;
    hands.wanderer.rotation.z = -wanderer;

    // Coming apart: wedges drift forward/back and outward, hands float toward us.
    for (const w of wedges) {
      w.mesh.position.set(w.dir.x * w.push * e, w.dir.y * w.push * e, (w.depth - 0.7) * e);
      w.mesh.rotation.set(w.tilt.x * e * 0.4, w.tilt.y * e * 0.4, 0);
    }
    hands.hour.position.z = 0.05 + e * 0.5;
    hands.minute.position.z = 0.08 + e * 0.8;
    hands.second.position.z = 0.11 + e * 1.1;
    hands.wanderer.position.z = 0.14 + e * 1.4;
    finial.position.z = 0.15 + e * 0.35;
    bezel.position.z = -e * 0.6;
    bezel.scale.setScalar(1 + e * 0.08);

    rings[0].rotation.set(1.15 + time * 0.05, time * 0.11, 0);
    rings[1].rotation.set(0.45 - time * 0.04, -time * 0.07, 0.3);
  }

  return { group, update };
}
