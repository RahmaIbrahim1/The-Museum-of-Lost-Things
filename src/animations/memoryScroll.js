import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS } from '../config/shots.js';
import { cameraMove } from './camera.js';
import { revealLines, hideLines, fadeIn, fadeOut } from './reveal.js';

/**
 * 07 — Forgotten Memories, scroll choreography (600vh).
 *
 *   0.00 – 0.14  out of the dark; the photograph appears, whole
 *   0.12         "We remember them"
 *   0.24         "a little less each year."
 *   0.20 – 0.85  it forgets itself, edges first
 *   0.30 – 0.80  a hint: move to remember
 *   0.86 – 1.00  the last of it fades; we walk through where it hung
 *
 * This room owns: its camera pose and memoryScene.state.
 */
export function createMemoryScroll({ dom, memory, director }) {
  const camera = director.createTrack(SHOTS.bookExit);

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

  cameraMove(tl, camera.pose, SHOTS.bookExit, SHOTS.memoryFront, { at: 0, duration: 0.14, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.memoryFront, SHOTS.memoryClose, { at: 0.16, duration: 0.68, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.memoryClose, SHOTS.memoryExit, { at: 0.88, duration: 0.12, ease: 'power1.in' });
  camera.attach(tl);

  tl.to(memory.state, { presence: 1, duration: 0.12, ease: 'power2.out' }, 0.02)
    .to(memory.state, { erode: 1, duration: 0.65, ease: 'sine.inOut' }, 0.2)
    .to(memory.state, { presence: 0, duration: 0.12, ease: 'power1.in' }, 0.86);

  fadeIn(tl, dom.index, { at: 0.1, duration: 0.04 });
  revealLines(tl, dom.lines.slice(0, 1), { at: 0.12, duration: 0.06 });
  revealLines(tl, dom.lines.slice(1), { at: 0.24, duration: 0.07 });
  fadeIn(tl, dom.hint, { at: 0.32, duration: 0.05, y: 6 });
  fadeOut(tl, dom.hint, { at: 0.78, duration: 0.05, y: 0 });
  hideLines(tl, dom.lines, { at: 0.8, duration: 0.05, stagger: 0.02 });
  fadeOut(tl, dom.index, { at: 0.8, duration: 0.05 });

  return tl;
}
