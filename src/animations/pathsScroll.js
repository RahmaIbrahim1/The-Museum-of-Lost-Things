import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS } from '../config/shots.js';
import { cameraMove } from './camera.js';
import { revealLines, hideLines, fadeIn, fadeOut } from './reveal.js';

/**
 * 09 — Paths Not Taken, scroll choreography (700vh).
 *
 * `walk` runs 0 → 1 across most of the room, linearly, so the footprints
 * keep pace with the scroll (their appear times are in footprints.js):
 *   walk 0.00 – 0.36  the one path, a few steps ahead of the camera
 *   walk 0.55 – 0.97  the seven paths from the fork, all at once
 *
 *   0.00 – 0.12  out of the dark, down to the floor
 *   0.12 – 0.45  follow the footprints to the fork
 *   0.47 – 0.62  rise above the fork; a wide light comes on
 *   0.60 / 0.68  "Every road we didn't take / still goes somewhere."
 *   0.86 – 1.00  the footprints fade; walk on into the dark
 *
 * This room owns: its camera pose and pathsScene.state.
 */
export function createPathsScroll({ dom, paths, director }) {
  const camera = director.createTrack(SHOTS.lostExit);

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: dom.section,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB, // shared — see config/motion.js
      invalidateOnRefresh: true,
    },
  });

  cameraMove(tl, camera.pose, SHOTS.lostExit, SHOTS.pathsEnter, { at: 0, duration: 0.12, ease: 'sine.inOut' });
  // Linear, to keep step with the footprints.
  cameraMove(tl, camera.pose, SHOTS.pathsEnter, SHOTS.pathsFollow, { at: 0.12, duration: 0.33, ease: 'none' });
  cameraMove(tl, camera.pose, SHOTS.pathsFollow, SHOTS.pathsFork, { at: 0.47, duration: 0.15, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.pathsFork, SHOTS.pathsExit, { at: 0.88, duration: 0.12, ease: 'sine.inOut' });
  camera.attach(tl);

  tl.to(paths.state, { presence: 1, duration: 0.1, ease: 'power2.out' }, 0.04)
    .to(paths.state, { walk: 1, duration: 0.75 }, 0.1)
    .to(paths.state, { overview: 1, duration: 0.12, ease: 'sine.inOut' }, 0.5)
    .to(paths.state, { fade: 1, duration: 0.1, ease: 'power1.in' }, 0.86)
    .to(paths.state, { presence: 0, duration: 0.1, ease: 'power1.in' }, 0.9);

  fadeIn(tl, dom.index, { at: 0.57, duration: 0.04 });
  revealLines(tl, dom.lines.slice(0, 1), { at: 0.6, duration: 0.06 });
  revealLines(tl, dom.lines.slice(1), { at: 0.68, duration: 0.07 });
  hideLines(tl, dom.lines, { at: 0.86, duration: 0.04, stagger: 0.02 });
  fadeOut(tl, dom.index, { at: 0.86, duration: 0.04 });

  return tl;
}
