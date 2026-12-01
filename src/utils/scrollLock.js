// Prevents scrolling while the entrance plays, so nobody skips past it
// before the museum has "opened its doors".

const root = document.documentElement;

export function lockScroll() {
  root.classList.add('is-locked');
}

export function unlockScroll() {
  root.classList.remove('is-locked');
}

// Always start the visit at the entrance, even after a page reload.
export function resetScrollPosition() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
}
