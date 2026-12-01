import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SHOTS } from '../config/shots.js';
import { cameraMove } from './camera.js';

/**
 * The cinematic transition out of the entrance — driven by SCROLL.
 *
 * `scrub` links the timeline's playhead to the scrollbar: scrolling down
 * plays it forward, scrolling up rewinds it. `scrub` (config/motion.js) adds a little
 * smoothing, so the motion glides even on a jerky mouse wheel.
 *
 * Timeline length is 1 unit, so positions read like percentages of the
 * scroll: 0.2 = "20% of the way through the entrance section".
 */
export function createEntranceScroll({ dom, scene, director }) {
  const camera = director.createTrack(SHOTS.entrance);

  // Letters fly outward from the centre of the screen as they come toward us.
  const spreadX = (i, el) => {
    const rect = el.getBoundingClientRect();
    const fromCentre = rect.left + rect.width / 2 - window.innerWidth / 2;
    return fromCentre * 0.9;
  };

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: dom.section,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB, // shared — see config/motion.js
      invalidateOnRefresh: true, // recompute spreadX after a resize
    },
  });

  tl
    // Wayfinding leaves first.
    .to(dom.cueWrap, { opacity: 0, y: 24, duration: 0.08 }, 0)
    .to(dom.eyebrowWrap, { opacity: 0, y: -16, duration: 0.15 }, 0.02)
    .to(dom.subtitleWrap, { opacity: 0, y: -28, filter: 'blur(6px)', duration: 0.22 }, 0.04)

    // The title dissolves: each letter drifts toward the camera, blurs, fades.
    .to(
      dom.charWraps,
      {
        z: () => gsap.utils.random(260, 620),
        x: spreadX,
        opacity: 0,
        filter: 'blur(10px)',
        duration: 0.42,
        ease: 'power2.in',
        stagger: { each: 0.006, from: 'center' },
      },
      0.04
    )

    // The beam answers: it brightens as we approach.
    .to(scene.state, { beam: 1, duration: 0.7, ease: 'power1.in' }, 0.25);

  // Meanwhile we walk into the hall, lowering our gaze to the empty spot
  // on the floor. (Shot positions live in config/shots.js.)
  cameraMove(tl, camera.pose, SHOTS.entrance, SHOTS.threshold, { at: 0, duration: 1, ease: 'power1.inOut' });
  camera.attach(tl);

  return tl;
}

export { ScrollTrigger };
