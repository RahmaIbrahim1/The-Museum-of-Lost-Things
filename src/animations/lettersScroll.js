import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS } from '../config/shots.js';
import { cameraMove } from './camera.js';
import { revealLines, hideLines, fadeIn, fadeOut } from './reveal.js';

/**
 * 03 — The Room of Letters, scroll choreography (500vh).
 *
 *   0.00 – 0.14  step through the dark into the corridor; the lantern warms up
 *   0.14 – 0.78  walk slowly among the letters
 *   0.22         "Things we wrote."
 *   0.40         "Things we never sent."   (a pause between the two thoughts)
 *   0.70         the words leave
 *   0.78 – 1.00  the paper is swept away into darkness; the lantern dies
 *
 * This room owns: its camera pose and lettersScene.state.
 */
export function createLettersScroll({ dom, letters, director }) {
  const camera = director.createTrack(SHOTS.objectExit);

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

  // --- Camera: three segments, one continuous walk -----------------------------
  cameraMove(tl, camera.pose, SHOTS.objectExit, SHOTS.lettersEnter, { at: 0, duration: 0.14, ease: 'power1.inOut' });
  cameraMove(tl, camera.pose, SHOTS.lettersEnter, SHOTS.lettersDeep, { at: 0.14, duration: 0.64, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.lettersDeep, SHOTS.lettersExit, { at: 0.78, duration: 0.22, ease: 'power1.in' });
  camera.attach(tl);

  // --- The room ------------------------------------------------------------------
  tl.to(letters.state, { presence: 1, duration: 0.12, ease: 'power2.out' }, 0.02)
    .to(letters.state, { spin: 1, duration: 1 }, 0)
    .to(letters.state, { scatter: 1, duration: 0.22, ease: 'power1.in' }, 0.78)
    .to(letters.state, { presence: 0, duration: 0.12, ease: 'power1.in' }, 0.88);

  // --- Words -----------------------------------------------------------------------
  fadeIn(tl, dom.index, { at: 0.2 });
  revealLines(tl, dom.lines.slice(0, 1), { at: 0.22, duration: 0.1 });
  revealLines(tl, dom.lines.slice(1), { at: 0.4, duration: 0.12 });
  hideLines(tl, dom.lines, { at: 0.7, duration: 0.08, stagger: 0.04 });
  fadeOut(tl, dom.index, { at: 0.7 });

  return tl;
}
