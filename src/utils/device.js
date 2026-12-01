// Small, read-once facts about the visitor's device.
// Used to scale down effects on phones and respect motion preferences.

const matches = (query) => window.matchMedia(query).matches;

const isSmall = window.innerWidth < 768;

export const device = {
  isSmall,
  isTouch: matches('(pointer: coarse)'),
  reducedMotion: matches('(prefers-reduced-motion: reduce)'),
  // Rendering at full retina resolution is expensive; cap it.
  pixelRatio: Math.min(window.devicePixelRatio || 1, isSmall ? 1.5 : 2),
};
