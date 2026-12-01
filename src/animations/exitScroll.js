import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS } from '../config/shots.js';
import { cameraMove } from './camera.js';
import { revealLines, hideLines } from './reveal.js';

/**
 * 11 — The Exit, with its finale. Scroll choreography (1000vh — the longest room).
 *
 *   0.00 – 0.10  out of the dark, toward one last, empty beam of light
 *   0.10 / 0.17  "Some things are lost. / Some things are left behind."
 *   0.27         the words leave
 *   ── the finale ──
 *   0.27 – 0.47  the camera rises and pulls back; around the beam, an echo
 *                of every room appears, one by one, in a slow ring
 *   0.47 – 0.67  a long arc around the gathered collection
 *   0.67 – 0.78  they go dark one by one, in reverse; we come back down
 *   ── the close ──
 *   0.76 – 0.88  the beam narrows to nothing
 *   0.86 – 0.93  THE MUSEUM IS CLOSED.  (letters surface out of a blur,
 *                like the title did at the entrance)
 *   0.94         a quiet way back in
 *
 * The section is the last thing on the page, so its end (progress 1) is the
 * end of the scroll: the closed sign and the restart stay on screen.
 * This room owns: its camera pose, exit.state and finale.state.
 */
export function createExitScroll({ dom, exit, finale, director }) {
  const camera = director.createTrack(SHOTS.waterExit);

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

  // --- Camera ------------------------------------------------------------------------
  cameraMove(tl, camera.pose, SHOTS.waterExit, SHOTS.exitApproach, { at: 0, duration: 0.1, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.exitApproach, SHOTS.exitMaster, { at: 0.27, duration: 0.2, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.exitMaster, SHOTS.exitMasterArc, { at: 0.47, duration: 0.2, ease: 'sine.inOut' });
  cameraMove(tl, camera.pose, SHOTS.exitMasterArc, SHOTS.exitHold, { at: 0.67, duration: 0.14, ease: 'sine.inOut' });
  camera.attach(tl);

  // --- The beam -----------------------------------------------------------------------
  tl.to(exit.state, { presence: 1, duration: 0.08, ease: 'power2.out' }, 0.02).to(
    exit.state,
    { close: 1, duration: 0.12, ease: 'sine.inOut' },
    0.76
  );

  // --- The finale: the collection gathers, turns, and goes dark -------------------
  tl.to(finale.state, { gather: 1, duration: 0.2, ease: 'none' }, 0.28)
    .to(finale.state, { spin: 0.9, duration: 0.4, ease: 'sine.inOut' }, 0.3)
    .to(finale.state, { release: 1, duration: 0.11, ease: 'none' }, 0.67);

  // --- Words ------------------------------------------------------------------------
  revealLines(tl, dom.lines.slice(0, 1), { at: 0.1, duration: 0.05 });
  revealLines(tl, dom.lines.slice(1), { at: 0.17, duration: 0.06 });
  hideLines(tl, dom.lines, { at: 0.27, duration: 0.04, stagger: 0.02 });

  // THE MUSEUM IS CLOSED — each letter out of a blur, in a random order.
  gsap.set(dom.closedChars, { opacity: 0, filter: 'blur(12px)', yPercent: 30 });
  tl.to(
    dom.closedChars,
    {
      opacity: 1,
      filter: 'blur(0px)',
      yPercent: 0,
      duration: 0.04,
      ease: 'power2.out',
      stagger: { each: 0.0025, from: 'random' },
    },
    0.86
  );

  // autoAlpha = opacity + visibility: while invisible, the button can't be
  // clicked or reached with the Tab key.
  gsap.set(dom.restart, { autoAlpha: 0, y: 10 });
  tl.to(dom.restart, { autoAlpha: 1, y: 0, duration: 0.04, ease: 'power2.out' }, 0.94);

  return tl;
}
