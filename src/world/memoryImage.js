import * as THREE from 'three';

/**
 * A photograph made of light, that forgets itself.
 *
 * We read the pixels of a real photo (one card from the postcard atlas)
 * into a small canvas, and turn every pixel into one point of light, in
 * sepia, brighter where the photo is brighter. ~24,000 points, ONE draw call.
 *
 * Everything else happens on the GPU, per point, every frame:
 *  - `uErode` (0 → 1): the memory fades. Each point has a "forget threshold"
 *    — lower near the edges, plus randomness — so the photo dissolves from
 *    its borders inward. A forgotten point drifts upward like dust and fades.
 *  - `uPointer`: points near the mouse are remembered — they return home.
 *    Attention brings the memory back, briefly.
 */

/**
 * Samples a rectangle of an image into colour + brightness per point.
 * `rect` is in 0–1 image coordinates: { x, y, w, h }.
 */
function sampleImage(image, rect, cols, rows) {
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const W = image.width;
  const H = image.height;
  ctx.drawImage(image, rect.x * W, rect.y * H, rect.w * W, rect.h * H, 0, 0, cols, rows);
  return ctx.getImageData(0, 0, cols, rows).data; // RGBA bytes, row by row from the top
}

export function createMemoryImage({ image, rect, width = 3.2, cols = 200, pixelRatio = 1 }) {
  const aspect = (rect.w * image.width) / (rect.h * image.height);
  const rows = Math.round(cols / aspect);
  const height = width / aspect;
  const pixels = sampleImage(image, rect, cols, rows);

  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  const light = new Float32Array(count);
  const seeds = new Float32Array(count);
  const drift = new Float32Array(count * 3);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const p = i * 4;
      // Perceived brightness (luma) of the pixel.
      const luma = (0.2126 * pixels[p] + 0.7152 * pixels[p + 1] + 0.0722 * pixels[p + 2]) / 255;

      positions[i * 3 + 0] = (c / (cols - 1) - 0.5) * width;
      positions[i * 3 + 1] = (0.5 - r / (rows - 1)) * height; // canvas rows go down, 3D y goes up
      positions[i * 3 + 2] = 0;

      light[i] = luma;
      seeds[i] = Math.random();
      drift[i * 3 + 0] = (Math.random() - 0.5) * 2;
      drift[i * 3 + 1] = Math.random() * 1.5 + 0.5; // mostly upward
      drift[i * 3 + 2] = (Math.random() - 0.5) * 2;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aLight', new THREE.BufferAttribute(light, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aDrift', new THREE.BufferAttribute(drift, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uErode: { value: 0 },
      uPresence: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uRemember: { value: 0 }, // radius (m) of the remembered area
      uHalfSize: { value: new THREE.Vector2(width / 2, height / 2) },
      uSize: { value: 30 },
      uPixelRatio: { value: pixelRatio },
      uDark: { value: new THREE.Color('#2a1f16') },
      uLight: { value: new THREE.Color('#f3e2c4') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uErode;
      uniform float uPresence;
      uniform vec2  uPointer;
      uniform float uRemember;
      uniform vec2  uHalfSize;
      uniform float uSize;
      uniform float uPixelRatio;

      attribute float aLight;
      attribute float aSeed;
      attribute vec3  aDrift;

      varying float vLight;
      varying float vAlpha;

      void main() {
        vec3 home = position;

        // How far this point is from the photo's edge (0 at the edge, 1 at the centre).
        vec2 q = abs(home.xy) / uHalfSize;
        float centre = 1.0 - max(q.x, q.y);

        // Forget threshold: edges first, with randomness so it's ragged.
        float threshold = centre * 0.6 + aSeed * 0.4;
        float forgotten = smoothstep(threshold, threshold + 0.18, uErode * 1.05);

        // Being looked at: points near the pointer are remembered.
        float look = 1.0 - smoothstep(uRemember * 0.35, uRemember, distance(home.xy, uPointer));
        forgotten *= 1.0 - look;

        // A forgotten point drifts away (mostly upward) and slowly swirls.
        vec3 p = home;
        float t = uTime * (0.3 + aSeed * 0.4) + aSeed * 50.0;
        p += aDrift * forgotten * vec3(1.2, 1.4, 0.9);
        p.x += sin(t) * 0.05 * forgotten;
        p.y += cos(t * 0.8) * 0.04 * forgotten;
        // Even remembered points breathe a little.
        p.z += sin(uTime * 0.7 + aSeed * 30.0) * 0.008;

        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = uSize * uPixelRatio * (0.7 + aLight * 0.6) / max(-view.z, 0.1);

        vLight = aLight;
        vAlpha = uPresence * (1.0 - forgotten * 0.92) * (0.2 + aLight * 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDark;
      uniform vec3 uLight;
      varying float vLight;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        float shape = smoothstep(0.5, 0.1, d);
        // Sepia: dark brown in the shadows, warm ivory in the highlights.
        vec3 color = mix(uDark, uLight, vLight);
        gl_FragColor = vec4(color, shape * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false; // points move on the GPU

  return { object: points, uniforms: material.uniforms, width, height };
}
