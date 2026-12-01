import * as THREE from 'three';

/**
 * An antique brass key, built in code (no CC0 key model was available).
 *
 *   bow    — the ornamental ring you hold: a ring with a four-leaf (quatrefoil) inside
 *   shaft  — turned on a lathe: a round rod with collars, like a machined part
 *   bit    — the flat, cut part that turns the lock, extruded from a 2D outline
 *
 * Built pointing down (-y), bow at the top, about 0.8 units long.
 * Material: aged brass that reflects the studio HDRI (pass `envMap`).
 */
export function createKey({ envMap } = {}) {
  const brass = new THREE.MeshStandardMaterial({
    color: '#a8834d',
    metalness: 1,
    roughness: 0.42,
    envMap,
    envMapIntensity: 1,
  });

  const key = new THREE.Group();
  key.name = 'key';

  // --- Bow ---------------------------------------------------------------------
  const bow = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 16, 64), brass);
  bow.add(ring);
  // Quatrefoil: four small rings meeting in the middle.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const leaf = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 10, 32), brass);
    leaf.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0);
    bow.add(leaf);
  }
  bow.position.y = 0.13;
  key.add(bow);

  // --- Shaft (lathe profile: [radius, height]) -----------------------------
  const profile = [
    [0.0, 0.0],
    [0.034, 0.0],
    [0.04, -0.02], // collar under the bow
    [0.03, -0.045],
    [0.022, -0.06],
    [0.02, -0.4],
    [0.03, -0.42], // small collar before the bit
    [0.03, -0.45],
    [0.019, -0.47],
    [0.019, -0.66],
    [0.0, -0.67],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), brass);
  key.add(shaft);

  // --- Bit (the cut "teeth") --------------------------------------------------
  const bit = new THREE.Shape();
  bit.moveTo(0, 0);
  bit.lineTo(0.16, 0);
  bit.lineTo(0.16, -0.035);
  bit.lineTo(0.11, -0.035);
  bit.lineTo(0.11, -0.06);
  bit.lineTo(0.16, -0.06);
  bit.lineTo(0.16, -0.11);
  bit.lineTo(0.07, -0.11);
  bit.lineTo(0.07, -0.085);
  bit.lineTo(0.035, -0.085);
  bit.lineTo(0.035, -0.13);
  bit.lineTo(0, -0.13);
  bit.closePath();
  const bitMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(bit, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    }),
    brass
  );
  bitMesh.position.set(0.012, -0.52, -0.014);
  key.add(bitMesh);

  key.traverse((child) => {
    if (child.isMesh) child.castShadow = true;
  });

  return { object: key, materials: [brass] };
}
