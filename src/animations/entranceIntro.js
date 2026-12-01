import gsap from 'gsap';

/**
 * The opening sequence — plays once, on load, by itself (not scroll-driven).
 *
 * A GSAP timeline is like a video editing timeline: each `.to()` / `.from()`
 * is a clip, and the number at the end is the clip's start time in seconds.
 * Overlapping clips are what makes motion feel layered and cinematic.
 */
export function playEntranceIntro({ dom, scene, stage, reducedMotion, onReady }) {
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

  tl
    // Darkness slowly lifts, and the 3D world wakes up.
    .to(dom.veil, { opacity: 0, duration: 3, ease: 'power2.inOut' }, 0)
    .fromTo(stage.offset, { z: 5 }, { z: 0, duration: 7, ease: 'power2.out' }, 0)
    .to(scene.state, { dust: 1, duration: 4.5, ease: 'power1.inOut' }, 0.3)
    .to(scene.state, { beam: 0.32, duration: 5, ease: 'power1.inOut' }, 1.2)

    // A quiet line above the title.
    .from(dom.eyebrow, { opacity: 0, y: 10, duration: 1.8 }, 1.1)

    // The title: letters surface out of a blur, in a random order...
    .from(
      dom.chars,
      {
        opacity: 0,
        yPercent: 30,
        filter: 'blur(14px)',
        duration: 2.6,
        stagger: { each: 0.055, from: 'random' },
      },
      1.3
    )
    // ...while the whole word slowly draws itself together.
    .fromTo(
      dom.title,
      { letterSpacing: '0.36em' },
      { letterSpacing: '0.12em', duration: 5, ease: 'expo.out' },
      1.3
    )

    // Subtitle, word by word.
    .from(
      dom.subtitleWords,
      { opacity: 0, y: 12, filter: 'blur(8px)', duration: 1.8, stagger: 0.07 },
      3.2
    )

    // Wayfinding last.
    .from([dom.cue, dom.hud], { opacity: 0, duration: 2, ease: 'power1.out' }, 4.4)
    .add(() => onReady?.(), 4.0);

  // Respect "reduce motion": jump straight to the finished state.
  if (reducedMotion) tl.progress(1);

  return tl;
}
