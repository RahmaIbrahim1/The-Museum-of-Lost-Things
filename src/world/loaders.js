import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * Asset loading, in one place.
 *
 * Files in /public are served from the site root, so
 *   public/assets/models/photograph-frame.glb  →  assetUrl('models/photograph-frame.glb')
 * BASE_URL keeps that working even if the site is deployed in a sub-folder.
 */
export const assetUrl = (path) => `${import.meta.env.BASE_URL}assets/${path}`;

const manager = new THREE.LoadingManager();

// Our GLB files are compressed with meshopt (see ASSETS.md);
// the decoder un-compresses the geometry in the browser.
const gltfLoader = new GLTFLoader(manager);
gltfLoader.setMeshoptDecoder(MeshoptDecoder);

const hdrLoader = new HDRLoader(manager);
const textureLoader = new THREE.TextureLoader(manager);

/**
 * Loads an image texture. Colour images must be tagged sRGB; data images
 * (normal, roughness) must not — otherwise lighting maths goes wrong.
 */
export async function loadTexture(path, { color = false, repeat = false } = {}) {
  const texture = await textureLoader.loadAsync(assetUrl(path));
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** Loads a .glb/.gltf file and resolves with its root THREE.Group. */
export async function loadModel(path) {
  try {
    const gltf = await gltfLoader.loadAsync(assetUrl(path));
    return gltf.scene;
  } catch (error) {
    throw new Error(`Could not load model "${assetUrl(path)}". Is the file in public/assets/? (${error.message})`);
  }
}

/**
 * Loads an .hdr image and turns it into an environment map that
 * physically based materials can reflect.
 *
 * Cached: several rooms can ask for the same HDRI and it's loaded once.
 */
const environmentCache = new Map();

export function loadEnvironment(path, renderer) {
  if (!environmentCache.has(path)) {
    environmentCache.set(
      path,
      hdrLoader.loadAsync(assetUrl(path)).then((hdr) => {
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        // PMREM pre-blurs the image at several roughness levels, so rough wood
        // reflects a soft glow while glass reflects a sharp highlight.
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envMap = pmrem.fromEquirectangular(hdr).texture;
        hdr.dispose();
        pmrem.dispose();
        return envMap;
      })
    );
  }
  return environmentCache.get(path);
}

export { manager as loadingManager };
