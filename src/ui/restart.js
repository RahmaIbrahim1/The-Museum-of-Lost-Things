import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { lockScroll, resetScrollPosition } from '../utils/scrollLock.js';

/**
 * The way back in.
 *
 * Instead of scrolling back up through every room, the museum closes its
 * eyes and reopens:
 *   1. fade to black (the veil from the entrance)
 *   2. in the dark, jump to the top; the scrubbed rooms rewind unseen
 *   3. replay the opening sequence — which lifts the veil again and
 *      unlocks scrolling when the title has arrived (its own onReady)
 */
export function createRestart({ button, veil, intro, reducedMotion }) {
  let busy = false;

  async function restart() {
    if (busy) return;
    busy = true;
    button.disabled = true;

    await gsap.to(veil, { opacity: 1, duration: reducedMotion ? 0 : 1.6, ease: 'power2.inOut' });

    lockScroll();
    resetScrollPosition();
    ScrollTrigger.update();

    // Give the scrubbed rooms time to glide back to their start while it's dark.
    await new Promise((resolve) => gsap.delayedCall(reducedMotion ? 0 : 2, resolve));

    intro.restart();
    if (reducedMotion) intro.progress(1); // straight to the finished entrance
    button.disabled = false;
    busy = false;
  }

  button.addEventListener('click', restart);
  return { restart };
}
