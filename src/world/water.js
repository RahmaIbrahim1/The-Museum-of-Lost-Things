import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

/**
 * Still black water that reflects.
 *
 * A Reflector renders the scene a second time from a camera mirrored in
 * the water plane, into a texture, and shows that texture on the plane —
 * a real mirror. We give it our own shader so that:
 *   - small, slow waves wobble the reflection (offsetting where we read it)
 *   - a ripple ring spreads from a point (the mouse, or a boat set down)
 *   - the water darkens with distance, so it melts into the black
 *
 * Mirrors are expensive (the scene is drawn twice), so the reflection is
 * rendered at reduced resolution, and only while the water is visible.
 */

const WaterShader = {
  name: 'MuseumWater',
  uniforms: {
    color: { value: null }, // set by Reflector
    tDiffuse: { value: null }, // set by Reflector: the reflection image
    textureMatrix: { value: null }, // set by Reflector
    uTime: { value: 0 },
    uRipple: { value: new THREE.Vector3(0, 0, -100) }, // x, z, start time
    uPresence: { value: 0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uRipple;
    uniform float uPresence;
    varying vec4 vUv;
    varying vec3 vWorld;

    void main() {
      // Gentle, slow waves.
      vec2 offset = vec2(
        sin(vWorld.x * 2.6 + uTime * 1.1) + sin(vWorld.z * 1.7 - uTime * 0.7),
        cos(vWorld.z * 2.2 + uTime * 0.9) + cos(vWorld.x * 1.3 + uTime * 0.5)
      ) * 0.0035;

      // One ripple ring, spreading outward and fading.
      vec2 fromRipple = vWorld.xz - uRipple.xy;
      float d = length(fromRipple);
      float age = uTime - uRipple.z;
      float ring = sin(d * 16.0 - age * 7.0)
                 * exp(-d * 1.1) * exp(-age * 0.7)
                 * step(0.0, age) * (1.0 - smoothstep(age * 1.1 - 0.4, age * 1.1 + 0.4, d));
      offset += normalize(fromRipple + 1e-4) * ring * 0.03;

      // Read the reflection a little to the side, by "offset".
      vec4 reflected = texture2DProj(tDiffuse, vec4(vUv.xy + offset * vUv.w, vUv.zw));

      float fade = 1.0 - smoothstep(3.0, 30.0, distance(cameraPosition, vWorld));
      vec3 water = color + reflected.rgb * 0.75 * fade;
      gl_FragColor = vec4(water * uPresence, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

export function createWater({ size = 60, pixelRatio = 1, small = false }) {
  const scale = small ? 0.4 : 0.6;
  const water = new Reflector(new THREE.PlaneGeometry(size, size), {
    shader: WaterShader,
    color: '#050608',
    clipBias: 0.003,
    textureWidth: Math.round(window.innerWidth * pixelRatio * scale),
    textureHeight: Math.round(window.innerHeight * pixelRatio * scale),
    multisample: small ? 0 : 4,
  });
  water.rotation.x = -Math.PI / 2;

  // Keep the reflection's resolution in step with the window.
  window.addEventListener('resize', () => {
    water
      .getRenderTarget()
      .setSize(Math.round(window.innerWidth * pixelRatio * scale), Math.round(window.innerHeight * pixelRatio * scale));
  });

  const uniforms = water.material.uniforms; // Reflector copied our uniforms

  /** Start a new ripple ring at a point on the water (world x, z). */
  function ripple(x, z) {
    uniforms.uRipple.value.set(x, z, uniforms.uTime.value);
  }

  return { object: water, uniforms, ripple };
}
