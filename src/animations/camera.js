/**
 * Adds a camera move (from one shot to another) to a GSAP timeline.
 *
 * It animates a room's private `pose` (from the camera director),
 * never the real camera — see core/cameraDirector.js for why.
 *
 * Values are functions, so they're re-read after a resize
 * (together with ScrollTrigger's `invalidateOnRefresh`).
 */
export function cameraMove(tl, pose, fromShot, toShot, { at = 0, duration = 1, ease = 'power2.inOut' } = {}) {
  const vars = (shot, key) => ({
    x: () => shot()[key].x,
    y: () => shot()[key].y,
    z: () => shot()[key].z,
  });

  const common = { duration, ease, immediateRender: false };
  tl.fromTo(pose.position, vars(fromShot, 'position'), { ...vars(toShot, 'position'), ...common }, at);
  tl.fromTo(pose.rotation, vars(fromShot, 'rotation'), { ...vars(toShot, 'rotation'), ...common }, at);
  return tl;
}
