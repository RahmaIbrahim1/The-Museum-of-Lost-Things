import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS } from '../config/shots.js';
import { cameraMove } from './camera.js';
import { revealLines, hideLines, fadeIn, fadeOut } from './reveal.js';

/**
 * 02 — The Forgotten Object, scroll choreography.
 *
 * Positions are fractions of the room's 400vh of scroll:
 *   0.00 – 0.45  arrive: the photograph materialises in the beam, camera approaches
 *   0.26 – 0.50  read:   label, statement and placard appear
 *   0.50 – 0.72  linger: only the slow turn continues
 *   0.72 – 1.00  let go: words leave, the object rises into darkness, the light dies
 *
 * Rule: every value is animated by exactly ONE timeline. This room owns
 * its camera pose, the object's state, and the beam's `beamScale`
 * (the entrance owns `beam` itself).
 */
export function createObjectScroll({ dom, object, entrance, director }) {
  const camera = director.createTrack(SHOTS.threshold);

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

  // --- Arrive -----------------------------------------------------------------
  cameraMove(tl, camera.pose, SHOTS.threshold, SHOTS.objectClose, { at: 0, duration: 0.45 });

  tl.to(object.state, { reveal: 1, duration: 0.28, ease: 'power2.out' }, 0.02)
    .to(object.state, { rise: 0, duration: 0.4, ease: 'power2.out' }, 0.02)
    // The beam softens so it doesn't wash over the photograph.
    .to(entrance.state, { beamScale: 0.5, duration: 0.3 }, 0.1)
    // One slow turn across the whole stay.
    .to(object.state, { turn: 0.35, duration: 0.72, ease: 'power1.inOut' }, 0.04);

  // --- Read -------------------------------------------------------------------
  fadeIn(tl, dom.index, { at: 0.26 });
  revealLines(tl, dom.lines, { at: 0.3, duration: 0.12, stagger: 0.07 });
  fadeIn(tl, dom.placard, { at: 0.44 });

  // --- Let go -----------------------------------------------------------------
  hideLines(tl, dom.lines, { at: 0.72 });
  fadeOut(tl, [dom.index, dom.placard], { at: 0.72 });

  tl.to(object.state, { leave: 1, duration: 0.26, ease: 'power2.in' }, 0.74)
    .to(object.state, { reveal: 0, duration: 0.18, ease: 'power1.in' }, 0.82)
    .to(entrance.state, { beamScale: 0, duration: 0.2 }, 0.8);

  cameraMove(tl, camera.pose, SHOTS.objectClose, SHOTS.objectExit, { at: 0.74, duration: 0.26, ease: 'power1.inOut' });
  camera.attach(tl);

  return tl;
}
