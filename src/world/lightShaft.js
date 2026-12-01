import * as THREE from 'three';
import { PALETTE } from '../config/palette.js';

/**
 * A fake volumetric light beam falling from the ceiling.
 *
 * Real volumetric lighting is expensive, so we cheat: an open cone with a
 * glowing, additive shader that fades at its edges (facing away from us),
 * at its top and at its bottom. Combined with glowing dust inside it, the
 * eye reads it as a shaft of light in dusty air.
 */
export function createLightShaft({
  height = 11,
  radiusTop = 0.2,
  radiusBottom = 2.4,
  color = PALETTE.light,
} = {}) {
  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 64, 1, true);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3  uColor;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        // Bright where the surface faces us (the core), fading at silhouettes.
        float facing = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float core = pow(facing, 2.2);

        // uv.y: 0 = floor, 1 = ceiling. Brighter near the source, soft at both ends.
        float vertical = smoothstep(0.0, 0.18, vUv.y)
                       * smoothstep(1.0, 0.8, vUv.y)
                       * mix(0.35, 1.0, vUv.y);

        // Faint vertical streaks that drift — light catching uneven air.
        float streaks = 0.82 + 0.18 * sin(vUv.x * 6.2831 * 9.0 + uTime * 0.15)
                             * sin(vUv.x * 6.2831 * 4.0 - uTime * 0.08);
        float breathe = 0.94 + 0.06 * sin(uTime * 0.7);

        float alpha = core * vertical * streaks * breathe * uIntensity * 0.2;
        gl_FragColor = vec4(uColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;

  return {
    object: mesh,
    uniforms: material.uniforms,
    height,
    radiusTop,
    radiusBottom,
    update(time) {
      material.uniforms.uTime.value = time;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * The pool of light where the beam meets the floor — it tells the eye
 * "there is a floor here" without drawing a floor.
 */
export function createLightPool({ radius = 3.4, color = PALETTE.warm } = {}) {
  const geometry = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uIntensity: { value: 0 },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform vec3  uColor;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;           // 0 centre → 1 edge
        float glow = pow(1.0 - smoothstep(0.0, 1.0, d), 2.4);
        // A very soft brighter band where the cone's edge meets the floor.
        float rim  = smoothstep(0.35, 0.65, d) * (1.0 - smoothstep(0.65, 1.0, d)) * 0.12;
        float alpha = (glow + rim) * uIntensity * 0.3;
        gl_FragColor = vec4(uColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;

  return {
    object: mesh,
    uniforms: material.uniforms,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
