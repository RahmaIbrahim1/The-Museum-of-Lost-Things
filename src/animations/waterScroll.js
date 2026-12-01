import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS } from '../config/shots.js';
import { cameraMove } from './camera.js';
import { revealLines, hideLines, fadeIn, fadeOut } from './reveal.js';

/**
 * 10 — Letting Go, scroll choreography (700vh).
 *
 *   0.00 – 0.12  out of the dark, to the water's edge
 *   0.12 – 0.22  crouch low over the water
 *   0.14 – 0.95  `drift` runs linearly: boats are set down one by one and
 *                carried away (release times are in waterScene.js)
 *   0.30 / 0.40  "Some things we let go / on purpose."
 *   0.86 – 1.00  the last candles go out of sight; stand and walk on
 *
 * This room owns: its camera pose and waterScene.state.
 */
export function createWaterScroll({ dom, water, director }) {
  const camera = director.createTrack(SHOTS.pathsExit);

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

  cameraMove(tl, camera.pose, SHOTS.pathsExit, SHOTS.waterEnter, { at: 0, duration: 0.12, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.waterEnter, SHOTS.waterHold, { at: 0.12, duration: 0.1, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.waterHold, SHOTS.waterExit, { at: 0.9, duration: 0.1, ease: 'sine.inOut' });
  camera.attach(tl);

  tl.to(water.state, { presence: 1, duration: 0.1, ease: 'power2.out' }, 0.03)
    .to(water.state, { drift: 1, duration: 0.81 }, 0.14)
    .to(water.state, { presence: 0, duration: 0.1, ease: 'power1.in' }, 0.88);

  fadeIn(tl, dom.index, { at: 0.27, duration: 0.04 });
  revealLines(tl, dom.lines.slice(0, 1), { at: 0.3, duration: 0.06 });
  revealLines(tl, dom.lines.slice(1), { at: 0.4, duration: 0.07 });
  hideLines(tl, dom.lines, { at: 0.8, duration: 0.05, stagger: 0.02 });
  fadeOut(tl, dom.index, { at: 0.8, duration: 0.05 });

  return tl;
}
