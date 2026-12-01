import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS } from '../config/shots.js';
import { PAGES } from '../config/stories.js';
import { cameraMove } from './camera.js';
import { revealLines, hideLines, fadeIn, fadeOut } from './reveal.js';

/**
 * 06 — Unfinished Stories, scroll choreography (800vh — a long read).
 *
 *   0.00 – 0.12  out of the dark; the reading light comes on
 *   0.05         "Stories we started."
 *   0.20 …       a page turns, then a pause to read it, page after page
 *   ~0.80        the last pages are blank: "Endings we never wrote."
 *   0.90 – 1.00  the light goes out; we rise and move on
 *
 * This room owns: its camera pose and bookScene.state.
 */
export function createBookScroll({ dom, book, director }) {
  const camera = director.createTrack(SHOTS.neverExit);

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

  // --- Camera ----------------------------------------------------------------------
  cameraMove(tl, camera.pose, SHOTS.neverExit, SHOTS.bookFront, { at: 0, duration: 0.12, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.bookFront, SHOTS.bookClose, { at: 0.14, duration: 0.6, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.bookClose, SHOTS.bookExit, { at: 0.9, duration: 0.1, ease: 'power1.in' });
  camera.attach(tl);

  // --- Light -------------------------------------------------------------------------
  tl.to(book.state, { presence: 1, duration: 0.1, ease: 'power2.out' }, 0.02).to(
    book.state,
    { presence: 0, duration: 0.1, ease: 'power1.in' },
    0.9
  );

  // --- Pages: turn, pause to read, turn… ------------------------------------------
  const first = 0.2;
  const gap = 0.15; // one turn + time to read the new spread
  PAGES.forEach((_, i) => {
    tl.to(book.state, { turn: i + 1, duration: 0.07, ease: 'power1.inOut' }, first + i * gap);
  });

  // --- Words -------------------------------------------------------------------------
  fadeIn(tl, dom.index, { at: 0.04, duration: 0.04 });
  revealLines(tl, dom.lines.slice(0, 1), { at: 0.05, duration: 0.06 });
  hideLines(tl, dom.lines.slice(0, 1), { at: 0.17, duration: 0.04 });
  fadeOut(tl, dom.index, { at: 0.17, duration: 0.04 });

  // The last turn reveals blank pages.
  const blankAt = first + (PAGES.length - 1) * gap + 0.08;
  revealLines(tl, dom.lines.slice(1), { at: blankAt, duration: 0.06 });
  hideLines(tl, dom.lines.slice(1), { at: 0.9, duration: 0.04 });

  return tl;
}
