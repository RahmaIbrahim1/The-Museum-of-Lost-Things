/**
 * Tiny text splitters, so GSAP can animate single letters or words.
 * (GSAP has a SplitText plugin too; this is ~30 lines and has no edge cases
 * we need to worry about for short display text.)
 */

/**
 * Splits an element's text into letters:
 *   <span class="char-wrap"><span class="char">A</span></span>
 * Returns both layers so different animations can own different layers.
 */
export function splitChars(element) {
  const text = element.textContent.trim();
  element.textContent = '';

  const wraps = [];
  const chars = [];

  for (const letter of text) {
    const wrap = document.createElement('span');
    wrap.className = 'char-wrap';
    wrap.setAttribute('aria-hidden', 'true');

    const char = document.createElement('span');
    char.className = 'char';
    char.textContent = letter === ' ' ? ' ' : letter;

    wrap.appendChild(char);
    element.appendChild(wrap);
    wraps.push(wrap);
    chars.push(char);
  }

  return { wraps, chars };
}

/** Splits an element's text into <span class="word"> elements. */
export function splitWords(element) {
  const words = element.textContent.trim().split(/\s+/);
  element.textContent = '';

  return words.map((word, index) => {
    const span = document.createElement('span');
    span.className = 'word';
    span.textContent = word;
    element.appendChild(span);
    if (index < words.length - 1) element.appendChild(document.createTextNode(' '));
    return span;
  });
}
