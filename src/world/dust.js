import * as THREE from 'three';
import { PALETTE } from '../config/palette.js';

/**
 * Drifting dust motes — the "air" of the museum.
 *
 * Thousands of particles are drawn in ONE draw call using THREE.Points.
 * All motion happens on the GPU inside the vertex shader, so the CPU does
 * almost nothing per frame — important for performance.
 *
 * Motes that pass through the light beam glow warm, like real dust in a
 * projector beam.
 */
export function createDust({
  count = 1500,
  min = new THREE.Vector3(-9, -4, -26),
  max = new THREE.Vector3(9, 6, 14),
  size = 48,
  pixelRatio = 1,
  direction = -1, // -1: motes slowly sink (default). +1: they rise, as if time ran backwards.
} = {}) {
  const boundsSize = new THREE.Vector3().subVectors(max, min);

  // --- Geometry: random positions + per-particle "personality" -------------
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const seeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = min.x + Math.random() * boundsSize.x;
    positions[i * 3 + 1] = min.y + Math.random() * boundsSize.y;
    positions[i * 3 + 2] = min.z + Math.random() * boundsSize.z;
    // Most motes are tiny; a rare few are large, soft "bokeh" blobs.
    scales[i] = 0.25 + Math.pow(Math.random(), 4) * 2.6;
    seeds[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  // --- Material: custom shaders --------------------------------------------
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: size },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: 0 },
      uBoundsMin: { value: min.clone() },
      uBoundsSize: { value: boundsSize },
      uColor: { value: new THREE.Color(PALETTE.gray) },
      uLitColor: { value: new THREE.Color(PALETTE.light) },
      // The beam: x, z of its axis, then bottom y and top y.
      uBeam: { value: new THREE.Vector4(0, -8, -3, 8) },
      uBeamRadius: { value: new THREE.Vector2(2.4, 0.2) }, // bottom, top
      uBeamIntensity: { value: 0 },
      uDirection: { value: direction },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSize;
      uniform float uPixelRatio;
      uniform float uOpacity;
      uniform vec3  uBoundsMin;
      uniform vec3  uBoundsSize;
      uniform vec4  uBeam;
      uniform vec2  uBeamRadius;
      uniform float uDirection;

      attribute float aScale;
      attribute float aSeed;

      varying float vAlpha;
      varying float vLit;

      void main() {
        vec3 p = position;

        // Slow sinking (or rising) + lazy sideways swirl, unique per particle.
        p.y += uDirection * uTime * (0.02 + aSeed * 0.05);
        p.x += sin(uTime * 0.11 + aSeed * 40.0) * 0.7;
        p.z += cos(uTime * 0.09 + aSeed * 25.0) * 0.7;

        // Wrap vertically so the dust never runs out.
        p.y = uBoundsMin.y + mod(p.y - uBoundsMin.y, uBoundsSize.y);

        vec4 world = modelMatrix * vec4(p, 1.0);
        vec4 view  = viewMatrix * world;
        gl_Position = projectionMatrix * view;

        float depth = -view.z;
        gl_PointSize = min(uSize * aScale * uPixelRatio / max(depth, 0.1), 90.0 * uPixelRatio);

        // Is this mote inside the cone of light?
        float h = clamp((world.y - uBeam.z) / (uBeam.w - uBeam.z), 0.0, 1.0);
        float radius = mix(uBeamRadius.x, uBeamRadius.y, h);
        float dist = length(world.xz - uBeam.xy);
        float inside = step(uBeam.z, world.y) * step(world.y, uBeam.w);
        vLit = (1.0 - smoothstep(radius * 0.25, radius, dist)) * inside;

        float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed * 1.4) + aSeed * 100.0);
        float nearFade = smoothstep(0.4, 2.2, depth);          // don't pop in front of the lens
        float farFade  = 1.0 - smoothstep(9.0, 24.0, depth);   // dissolve into the dark
        vAlpha = uOpacity * twinkle * nearFade * farFade;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3  uColor;
      uniform vec3  uLitColor;
      uniform float uBeamIntensity;

      varying float vAlpha;
      varying float vLit;

      void main() {
        // Soft round sprite instead of a hard square point.
        float d = length(gl_PointCoord - 0.5);
        float shape = smoothstep(0.5, 0.0, d);
        shape *= shape;

        float lit = vLit * uBeamIntensity;
        vec3 color = mix(uColor * 0.7, uLitColor, lit);
        float alpha = shape * vAlpha * (0.5 + lit * 1.8);

        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false; // positions move on the GPU; skip CPU culling

  return {
    object: points,
    uniforms: material.uniforms,
    /** Tell the dust where the light beam is so motes can glow inside it. */
    setBeam({ x, z, bottom, top, radiusBottom, radiusTop }) {
      material.uniforms.uBeam.value.set(x, z, bottom, top);
      material.uniforms.uBeamRadius.value.set(radiusBottom, radiusTop);
    },
    update(time) {
      material.uniforms.uTime.value = time;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
