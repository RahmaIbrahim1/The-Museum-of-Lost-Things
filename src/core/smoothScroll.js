import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { device } from '../utils/device.js';

/**
 * Smooth scrolling for the whole museum, with Lenis.
 *
 * A mouse wheel normally moves the page in jumps (~100px per notch). Lenis
 * catches the wheel and eases the page toward where it should be, a little
 * every frame — so the page text and the 3D camera glide together.
 *
 * Wiring:
 *  - Lenis is driven by GSAP's ticker (the same clock that renders the 3D
 *    scene), and is added at the FRONT of it, so each frame goes:
 *    scroll moves → ScrollTrigger updates the rooms → the frame is drawn.
 *  - Every Lenis scroll tells ScrollTrigger to update.
 *  - GSAP's lag smoothing is turned off (recommended with Lenis): after a
 *    slow frame, animations jump to where they belong instead of crawling.
 *
 * Not used when the visitor prefers reduced motion (native scrolling then).
 * On touch screens Lenis leaves the phone's own, already smooth, scrolling.
 */

let lenis = null;

export function createSmoothScroll() {
  if (device.reducedMotion) return null;

  lenis = new Lenis({
    lerp: 0.085, // how much of the remaining distance to cover each frame (lower = silkier, slower)
    smoothWheel: true,
    wheelMultiplier: 0.9,
    syncTouch: false, // keep native touch scrolling on phones
    autoRaf: false, // GSAP's ticker drives it (below)
  });

  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000), false, true); // true = run first each frame
  gsap.ticker.lagSmoothing(0);

  return lenis;
}

/** The Lenis instance, or null when native scrolling is in use. */
export const getLenis = () => lenis;
