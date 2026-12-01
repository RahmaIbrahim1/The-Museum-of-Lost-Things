/**
 * Shared motion settings.
 *
 * SCRUB: how many seconds a scroll-driven animation takes to catch up with
 * the scroll position. Lenis (core/smoothScroll.js) already smooths the
 * scroll itself, so this only needs to be small — just enough to soften
 * the start and end of each move. Too large and the two smoothings stack:
 * the camera feels like it drags behind your hand.
 */
export const SCRUB = 0.6;
