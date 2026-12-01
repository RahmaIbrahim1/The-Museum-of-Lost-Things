import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS } from '../config/shots.js';
import { cameraMove } from './camera.js';
import { revealLines, hideLines, fadeIn, fadeOut } from './reveal.js';

/**
 * 08 — Lost Property, scroll choreography (700vh).
 *
 *   0.00 – 0.10  out of the dark, right up to one tag
 *   0.10 – 0.24  read it
 *   0.24 – 0.48  pull back and rise: it is one of thousands
 *   0.34 / 0.44  "Everything that was lost / is kept somewhere."
 *   0.50 – 0.76  drift along the rows; a breath of wind passes through them
 *   0.80 – 1.00  the store's lights go out; step into the dark
 *
 * This room owns: its camera pose and lostScene.state.
 */
export function createLostScroll({ dom, lost, director }) {
  const camera = director.createTrack(SHOTS.memoryExit);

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

  cameraMove(tl, camera.pose, SHOTS.memoryExit, SHOTS.lostHero, { at: 0, duration: 0.1, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.lostHero, SHOTS.lostWide, { at: 0.24, duration: 0.24, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.lostWide, SHOTS.lostSide, { at: 0.5, duration: 0.26, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.lostSide, SHOTS.lostExit, { at: 0.8, duration: 0.2, ease: 'sine.inOut' });
  camera.attach(tl);

  tl.to(lost.state, { presence: 1, duration: 0.1, ease: 'power2.out' }, 0.02)
    // The rest of the store stays dark until we pull back from the one tag.
    .to(lost.state, { reveal: 1, duration: 0.2, ease: 'power1.inOut' }, 0.26)
    .to(lost.state, { wind: 1, duration: 0.1, ease: 'sine.inOut' }, 0.52)
    .to(lost.state, { wind: 0.2, duration: 0.14, ease: 'sine.inOut' }, 0.64)
    .to(lost.state, { presence: 0, duration: 0.12, ease: 'power1.in' }, 0.82);

  fadeIn(tl, dom.index, { at: 0.3, duration: 0.04 });
  revealLines(tl, dom.lines.slice(0, 1), { at: 0.34, duration: 0.06 });
  revealLines(tl, dom.lines.slice(1), { at: 0.44, duration: 0.07 });
  hideLines(tl, dom.lines, { at: 0.74, duration: 0.05, stagger: 0.02 });
  fadeOut(tl, dom.index, { at: 0.74, duration: 0.05 });

  return tl;
}
