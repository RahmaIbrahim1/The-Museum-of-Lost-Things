import { getLenis } from '../core/smoothScroll.js';

// Prevents scrolling while the entrance plays, so nobody skips past it
// before the museum has "opened its doors".
// With smooth scrolling on, Lenis must be paused too — otherwise it would
// keep listening to the wheel and move the page anyway.

const root = document.documentElement;

export function lockScroll() {
  root.classList.add('is-locked');
  getLenis()?.stop();
}

export function unlockScroll() {
  root.classList.remove('is-locked');
  getLenis()?.start();
}

// Always start the visit at the entrance, even after a page reload.
export function resetScrollPosition() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  // Jump Lenis there too, instantly — `force` works even while it's paused.
  getLenis()?.scrollTo(0, { immediate: true, force: true });
}
