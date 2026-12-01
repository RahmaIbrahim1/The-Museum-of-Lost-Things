import gsap from 'gsap';
import { SCRUB } from '../config/motion.js';
import { SHOTS, timeOrbitPose, timeCloseRadius, TIME_ORBIT_END } from '../config/shots.js';
import { TIME_ROOM } from '../config/world.js';
import { revealLines, hideLines, fadeIn, fadeOut } from './reveal.js';

/**
 * 04 — The Room of Time, scroll choreography (500vh).
 *
 * Instead of moving between fixed shots, the camera ORBITS the clock.
 * GSAP animates plain numbers — angle, radius, height — and `applyOrbit()`
 * turns them into a position on a circle plus a rotation that looks at the
 * clock (Matrix4.lookAt). Linear tweens between shots would cut straight
 * across the circle; this keeps a true arc.
 *
 *   0.00 – 0.18  approach out of the dark; the clock lights up
 *   0.10 – 0.62  orbit to its left side, rising; the dial starts to come apart
 *   0.30         "We thought / we had more time."
 *   0.55 – 0.80  time accelerates…
 *   0.80 – 0.92  …and stops dead
 *   0.62 – 0.92  orbit back past the front
 *   0.85 – 1.00  pull away; the pieces scatter; the light goes out
 *
 * This room owns: its camera pose, its orbit values, and timeScene.state.
 */

const isNarrow = () => window.innerWidth < 768;

export function createTimeScroll({ dom, time, director }) {
  const camera = director.createTrack(SHOTS.lettersExit);

  // Orbit values. At these starting values the camera is exactly at the
  // end of Room 03 (center.z + 8 = -26, looking straight ahead).
  const orbit = {
    angle: 0, // around the clock (radians, + = to its right)
    radius: TIME_ROOM.startRadius,
    height: 0, // above/below the clock's centre
    frame: 0, // small extra yaw: slides the clock right to leave room for text
    roll: 0, // a slight, uneasy camera tilt
  };

  // Turn the orbit numbers into this room's camera pose (maths in config/shots.js).
  function applyOrbit() {
    const pose = timeOrbitPose(orbit);
    Object.assign(camera.pose.position, pose.position);
    Object.assign(camera.pose.rotation, pose.rotation);
  }
  applyOrbit();

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: applyOrbit,
    scrollTrigger: {
      trigger: dom.section,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB, // shared — see config/motion.js
      invalidateOnRefresh: true,
    },
  });
  camera.attach(tl);

  // Narrower windows need the camera further back (timeCloseRadius), and the
  // clock pushed further right, so it doesn't sit under the text.
  const aspect = () => window.innerWidth / window.innerHeight;
  const closeRadius = timeCloseRadius;
  const textFrame = () => (isNarrow() ? 0 : aspect() < 1.4 ? 0.21 : 0.16);
  const END = TIME_ORBIT_END;

  // --- Camera orbit ------------------------------------------------------------
  tl.to(orbit, { radius: closeRadius, duration: 0.2, ease: 'power2.inOut' }, 0)
    .to(orbit, { angle: -1.0, duration: 0.52, ease: 'sine.inOut' }, 0.1)
    .to(orbit, { height: 0.9, duration: 0.4, ease: 'sine.inOut' }, 0.1)
    .to(orbit, { frame: textFrame, duration: 0.15, ease: 'sine.inOut' }, 0.15)
    .to(orbit, { roll: 0.05, duration: 0.3, ease: 'sine.inOut' }, 0.4)
    .to(orbit, { angle: END.angle, duration: 0.3, ease: 'sine.inOut' }, 0.62)
    .to(orbit, { height: END.height, duration: 0.4, ease: 'sine.inOut' }, 0.5)
    .to(orbit, { frame: 0, roll: 0, duration: 0.15, ease: 'sine.inOut' }, 0.72)
    .to(orbit, { radius: () => closeRadius() + END.extraRadius, duration: 0.15, ease: 'power1.in' }, 0.85);

  // --- The clock -------------------------------------------------------------
  tl.to(time.state, { presence: 1, duration: 0.14, ease: 'power2.out' }, 0.02)
    .to(time.state, { explode: 1, duration: 0.38, ease: 'power1.inOut' }, 0.32)
    .to(time.state, { warp: 7, duration: 0.23, ease: 'power2.in' }, 0.55)
    .to(time.state, { warp: 0, duration: 0.12, ease: 'power3.out' }, 0.8)
    .to(time.state, { explode: 2.4, duration: 0.2, ease: 'power1.in' }, 0.8)
    .to(time.state, { presence: 0, duration: 0.14, ease: 'power1.in' }, 0.86);

  // --- Words ---------------------------------------------------------------------
  fadeIn(tl, dom.index, { at: 0.27 });
  revealLines(tl, dom.lines, { at: 0.3, duration: 0.12, stagger: 0.08 });
  hideLines(tl, dom.lines, { at: 0.72, duration: 0.08 });
  fadeOut(tl, dom.index, { at: 0.72 });

  // Record every tween's starting values now, while the orbit is still at
  // its start (the end of Room 03), then make sure the pose matches it.
  tl.progress(0);
  applyOrbit();

  return tl;
}
