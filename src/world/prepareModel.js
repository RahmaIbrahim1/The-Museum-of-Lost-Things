import * as THREE from 'three';

/**
 * Models from different sources come in every size and with their origin
 * anywhere. This normalises one so we can art-direct it simply:
 *   - centred on (0,0,0)
 *   - scaled so its height (fit: 'height') or its largest side
 *     (fit: 'max' — good for flat things like paper) equals `size`
 *   - shadows switched on/off
 *
 * Returns a wrapper Group: move/rotate the wrapper, never the raw model.
 */
export function prepareModel(
  model,
  { size, height, fit = 'height', castShadow = true, receiveShadow = false } = {}
) {
  const target = size ?? height ?? 1;

  const box = new THREE.Box3().setFromObject(model);
  const dims = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  model.position.sub(center); // centre it

  const measured = fit === 'max' ? Math.max(dims.x, dims.y, dims.z) : dims.y;
  const scale = target / measured;

  const wrapper = new THREE.Group();
  wrapper.add(model);
  wrapper.scale.setScalar(scale);

  const materials = new Set();
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = castShadow;
    child.receiveShadow = receiveShadow;
    const list = Array.isArray(child.material) ? child.material : [child.material];
    list.forEach((m) => materials.add(m));
  });

  return { object: wrapper, materials: [...materials], size: dims.multiplyScalar(scale) };
}
