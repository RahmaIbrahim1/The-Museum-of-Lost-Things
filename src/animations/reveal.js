import gsap from 'gsap';

/**
 * Line-by-line text reveals for the museum's statements.
 *
 * Markup:  <span class="statement__line"><span>Text</span></span>
 * The outer span hides overflow (a "mask"); the inner span slides up into it.
 */

export function revealLines(tl, lines, { at = 0, duration = 0.12, stagger = 0.05 } = {}) {
  // With a stagger, GSAP only pre-applies the "from" state to the first
  // element, so set the hidden state on all of them ourselves.
  const hidden = { yPercent: 115, opacity: 0 };
  gsap.set(lines, hidden);
  return tl.fromTo(
    lines,
    hidden,
    { yPercent: 0, opacity: 1, duration, stagger, ease: 'power3.out' },
    at
  );
}

export function hideLines(tl, lines, { at = 0, duration = 0.1, stagger = 0.03 } = {}) {
  return tl.to(
    lines,
    { yPercent: -115, opacity: 0, duration, stagger, ease: 'power2.in' },
    at
  );
}

/** Simple fade + rise for labels and placards. */
export function fadeIn(tl, targets, { at = 0, duration = 0.1, y = 14 } = {}) {
  gsap.set(targets, { opacity: 0, y });
  return tl.fromTo(targets, { opacity: 0, y },{ opacity: 1, y: 0, duration, ease: 'power2.out' }, at);
}

export function fadeOut(tl, targets, { at = 0, duration = 0.08, y = -10 } = {}) {
  return tl.to(targets, { opacity: 0, y, duration, ease: 'power2.in' }, at);
}
