import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS } from '../config/shots.js';
import { cameraMove } from './camera.js';
import { revealLines, hideLines, fadeIn, fadeOut } from './reveal.js';

/**
 * 05 — The Things We Never Said, scroll choreography (600vh).
 *
 * A slow walk with pauses. Each exhibit gets a stop; between stops the
 * camera glides on. The pauses (where only the objects float) are what
 * make it feel unhurried.
 *
 *   0.00 – 0.10  out of the clock room's dark: the title
 *   0.12 – 0.22  → key          (pause)
 *   0.28 – 0.40  → photograph   (pause)
 *   0.46 – 0.58  → empty chair  (pause)
 *   0.64 – 0.76  → flower       (pause)
 *   0.80 – 0.88  → note         (pause)
 *   0.92 – 1.00  on, into the dark
 *
 * Labels beside each object are driven by distance in neverSaidScene.js,
 * so they always match where the camera actually is.
 * This room owns: its camera pose and neverSaid.state.
 */
export function createNeverSaidScroll({ dom, neverSaid, director }) {
  const camera = director.createTrack(SHOTS.timeExit);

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

  const walk = (from, to, at, duration) =>
    cameraMove(tl, camera.pose, from, to, { at, duration, ease: 'sine.inOut' });

  walk(SHOTS.timeExit, SHOTS.neverEnter, 0, 0.1);
  walk(SHOTS.neverEnter, SHOTS.neverKey, 0.12, 0.1);
  walk(SHOTS.neverKey, SHOTS.neverPhotograph, 0.28, 0.12);
  walk(SHOTS.neverPhotograph, SHOTS.neverChair, 0.46, 0.12);
  walk(SHOTS.neverChair, SHOTS.neverFlower, 0.64, 0.12);
  walk(SHOTS.neverFlower, SHOTS.neverNote, 0.8, 0.08);
  walk(SHOTS.neverNote, SHOTS.neverExit, 0.92, 0.08);
  camera.attach(tl);

  tl.to(neverSaid.state, { presence: 1, duration: 0.1, ease: 'power2.out' }, 0.02).to(
    neverSaid.state,
    { presence: 0, duration: 0.08, ease: 'power1.in' },
    0.92
  );

  // The room's title, spoken once, in the dark before the first object.
  fadeIn(tl, dom.index, { at: 0.02, duration: 0.04 });
  revealLines(tl, dom.lines, { at: 0.03, duration: 0.05, stagger: 0.03 });
  hideLines(tl, dom.lines, { at: 0.12, duration: 0.04, stagger: 0.015 });
  fadeOut(tl, dom.index, { at: 0.12, duration: 0.04 });

  return tl;
}
