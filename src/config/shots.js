/**
 * Camera "shots", like a film's shot list.
 *
 * Each shot is where the camera rig stands and where it looks. Scroll
 * animations simply move the rig from one shot to the next. Shots are
 * functions so they can change with the screen shape (phones get a
 * centred composition, desktops leave room for text on the left).
 *
 * Positions are in world units (≈ metres). Rotations are in radians.
 */

import * as THREE from 'three';
import {
  OBJECT_ANCHOR,
  LETTERS_ROOM,
  TIME_ROOM,
  NEVER_SAID_ROOM,
  BOOK_ROOM,
  MEMORY_ROOM,
  LOST_ROOM,
  PATHS_ROOM,
  WATER_ROOM,
  EXIT_ROOM,
  FINALE,
  FLOOR_Y,
} from './world.js';

const isNarrow = () => window.innerWidth < 768;
const aspect = () => window.innerWidth / window.innerHeight;

// --- Room 04's orbit, shared so Room 05 can start exactly where it ends -----

/** How close the camera circles the clock (further back on narrow windows). */
export const timeCloseRadius = () => (isNarrow() ? 9.2 : Math.max(6.2, 8.6 / aspect()));

/** Where Room 04's orbit finishes. */
export const TIME_ORBIT_END = { angle: 0.35, height: -0.3, extraRadius: 3.5 };

const _eye = new THREE.Vector3();
const _target = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _matrix = new THREE.Matrix4();
const _euler = new THREE.Euler();

/** A camera pose standing at `eye` and looking at `target` (both {x, y, z}). */
export function lookAtPose(eye, target) {
  _eye.set(eye.x, eye.y, eye.z);
  _target.set(target.x, target.y, target.z);
  _matrix.lookAt(_eye, _target, _up);
  _euler.setFromRotationMatrix(_matrix);
  return {
    position: { x: eye.x, y: eye.y, z: eye.z },
    rotation: { x: _euler.x, y: _euler.y, z: _euler.z },
  };
}

/**
 * A camera pose on a circle around the clock, looking at it.
 * angle: around the clock (+ = to its right) · height: above its centre
 * frame: extra yaw (slides the clock sideways) · roll: camera tilt
 */
export function timeOrbitPose({ angle, radius, height, frame = 0, roll = 0 }) {
  const C = TIME_ROOM.center;
  _eye.set(C.x + Math.sin(angle) * radius, C.y + height, C.z + Math.cos(angle) * radius);
  _target.set(C.x, C.y, C.z);
  _matrix.lookAt(_eye, _target, _up); // the same maths a camera uses to look at a point
  _euler.setFromRotationMatrix(_matrix);
  return {
    position: { x: _eye.x, y: _eye.y, z: _eye.z },
    rotation: { x: _euler.x, y: _euler.y + frame, z: _euler.z + roll },
  };
}

/**
 * Distance at which something `needHalfWidth` metres wide (half its width +
 * margin) fits the screen. Same lens rule as core/stage.js: portrait screens
 * get the wider 52° lens.
 */
function fitDistance(needHalfWidth, min = 2.6) {
  const halfFov = ((aspect() < 1 ? 52 : 38) / 2) * (Math.PI / 180);
  return Math.max(min, needHalfWidth / (Math.tan(halfFov) * aspect()));
}

/** Room 06: the open book is ≈1.9m wide. */
const bookDistance = () => fitDistance(1.2);

/** Finale: the ring of echoes (radius + the objects' own size) must fit across. */
const finaleDistance = () => {
  const radius = isNarrow() ? FINALE.radiusSmall : FINALE.radius;
  // The near side of the ring is closer to the camera than the centre,
  // so give it a little extra room (×1.15). On a narrow portrait screen,
  // fitting the whole ring would make every echo tiny — let it run past
  // the edges instead (×0.7); the arc swings past the ones at the sides.
  const fit = isNarrow() ? 0.7 : 1.15;
  return fitDistance((radius + 0.8) * fit, 8) + radius * 0.5;
};

/** Room 07: the photograph is MEMORY_ROOM.width wide. */
const memoryDistance = () => fitDistance(MEMORY_ROOM.width / 2 + 0.35, 3.2);

// Room 05 walk: stand ~3m in front of an exhibit, turned slightly toward it.
const facing = (exhibitIndex, yawToward = 0.2) => () => {
  const e = NEVER_SAID_ROOM.exhibits[exhibitIndex];
  const narrow = isNarrow();
  const x = e.position[0] * (narrow ? NEVER_SAID_ROOM.narrowSpread : 1);
  const side = Math.sign(x) || 1;
  // Desktop: stay near the centre line and turn toward the object (label beside it).
  // Phones: step sideways so the object is centred, with its label underneath.
  return {
    position: {
      x: narrow ? x * 0.85 : side * -0.15,
      y: narrow ? e.position[1] - 0.25 : e.position[1] * 0.4,
      z: e.position[2] + (narrow ? 3.4 : 3.1),
    },
    rotation: { x: -e.position[1] * 0.04, y: narrow ? 0 : side * -yawToward, z: 0 },
  };
};

// Desktop lens is 38° tall, so half of it is 19°.
const HALF_FOV_TAN = Math.tan((19 * Math.PI) / 180);

/**
 * How far from the object the camera must stand so the object (pushed to
 * the right of the screen) is never cut off, even in a narrow window.
 */
function objectDistance() {
  const needHalfWidth = 1.3; // object's right edge + margin, from the camera's axis
  return Math.max(2.6, needHalfWidth / (HALF_FOV_TAN * aspect()));
}

export const SHOTS = {
  // 01 — standing at the museum doors
  entrance: () => ({
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
  }),

  // End of 01: looking down at the empty spot where the beam lands
  threshold: () => ({
    position: { x: 0, y: -0.35, z: -1.2 },
    rotation: { x: -0.12, y: 0, z: 0 },
  }),

  // 02 — close to the photograph. Desktop: object right, text left.
  objectClose: () =>
    isNarrow()
      ? {
          position: { x: 0, y: OBJECT_ANCHOR.y - 0.28, z: OBJECT_ANCHOR.z + 2.15 },
          rotation: { x: 0.02, y: 0, z: 0 },
        }
      : {
          position: { x: -0.62, y: OBJECT_ANCHOR.y - 0.04, z: OBJECT_ANCHOR.z + objectDistance() },
          rotation: { x: 0, y: 0, z: 0 },
        },

  // End of 02: the object has risen into the dark; we step into its place
  objectExit: () => ({
    position: { x: 0, y: -0.4, z: -6.3 },
    rotation: { x: 0.12, y: 0, z: 0 },
  }),

  // 03 — at the mouth of the corridor of letters
  lettersEnter: () => ({
    position: { x: 0, y: LETTERS_ROOM.centerY, z: LETTERS_ROOM.zStart + 2.5 },
    rotation: { x: 0, y: 0, z: 0 },
  }),

  // 03 — deep inside, glancing slightly to one side as if reading
  lettersDeep: () => ({
    position: { x: 0.15, y: LETTERS_ROOM.centerY + 0.1, z: LETTERS_ROOM.zEnd + 5 },
    rotation: { x: 0.02, y: 0.1, z: 0.015 },
  }),

  // End of 03: past the last letter, facing the dark
  lettersExit: () => ({
    position: { x: 0, y: LETTERS_ROOM.centerY + 0.2, z: LETTERS_ROOM.zEnd - 1 },
    rotation: { x: 0, y: 0, z: 0 },
  }),

  // End of 04: the last point of the orbit around the clock
  timeExit: () =>
    timeOrbitPose({
      angle: TIME_ORBIT_END.angle,
      radius: timeCloseRadius() + TIME_ORBIT_END.extraRadius,
      height: TIME_ORBIT_END.height,
    }),

  // 05 — entering the hall of things never said
  neverEnter: () => ({
    position: { x: 0, y: 0, z: NEVER_SAID_ROOM.zStart + 1 },
    rotation: { x: 0, y: 0, z: 0 },
  }),

  // 05 — one stop in front of each exhibit
  neverKey: facing(0),
  neverPhotograph: facing(1),
  neverChair: facing(2, 0.22),
  neverFlower: facing(3),
  neverNote: facing(4, 0.1),

  // End of 05: past the last exhibit, into the dark
  neverExit: () => ({
    position: { x: 0, y: 0.1, z: NEVER_SAID_ROOM.zEnd },
    rotation: { x: 0, y: 0, z: 0 },
  }),

  // 06 — in front of the open book (further back on narrow screens so both pages fit)
  bookFront: () => ({
    position: { x: 0, y: BOOK_ROOM.center.y + 0.15, z: BOOK_ROOM.center.z + bookDistance() + 0.8 },
    rotation: { x: -0.04, y: 0, z: 0 },
  }),

  // 06 — leaning in to read, while the pages turn
  bookClose: () => ({
    position: { x: 0, y: BOOK_ROOM.center.y + 0.05, z: BOOK_ROOM.center.z + bookDistance() },
    rotation: { x: -0.02, y: 0, z: 0 },
  }),

  // End of 06: rising above the book as its light fades, heading on
  bookExit: () => ({
    position: { x: 0, y: BOOK_ROOM.center.y + 1.1, z: BOOK_ROOM.center.z + 1.6 },
    rotation: { x: -0.32, y: 0, z: 0 },
  }),

  // 07 — facing the photograph made of light
  // (camera sits a little below the photo, so it rides above the words)
  memoryFront: () => ({
    position: { x: 0, y: MEMORY_ROOM.center.y - 0.4, z: MEMORY_ROOM.center.z + memoryDistance() + 1.2 },
    rotation: { x: 0, y: 0, z: 0 },
  }),

  // 07 — a little closer while it fades
  memoryClose: () => ({
    position: { x: 0, y: MEMORY_ROOM.center.y - 0.42, z: MEMORY_ROOM.center.z + memoryDistance() },
    rotation: { x: 0.01, y: 0, z: 0 },
  }),

  // End of 07: walking through where the photograph was
  memoryExit: () => ({
    position: { x: 0, y: MEMORY_ROOM.center.y - 0.1, z: MEMORY_ROOM.center.z - 1 },
    rotation: { x: 0, y: 0, z: 0 },
  }),

  // 08 — very close to one tag, close enough to read it
  lostHero: () => {
    const h = LOST_ROOM.hero;
    return {
      // level with the tag's body, which hangs ~0.7m below its string's top
      position: { x: h.x - 0.02, y: h.y - 0.7, z: h.z + (aspect() < 1 ? 1.25 : 0.95) },
      rotation: { x: 0.02, y: 0, z: 0 },
    };
  },

  // 08 — pulled back and risen: the one tag is one of thousands
  lostWide: () => {
    const h = LOST_ROOM.hero;
    return {
      position: { x: 0, y: h.y + 0.75, z: h.z + 4.2 },
      rotation: { x: -0.04, y: 0, z: 0 },
    };
  },

  // 08 — drifting along the rows, glancing into them
  lostSide: () => {
    const h = LOST_ROOM.hero;
    return {
      position: { x: -1.6, y: h.y + 0.95, z: h.z + 2.6 },
      rotation: { x: -0.05, y: 0.32, z: 0 },
    };
  },

  // End of 08: the lights are out; step into the dark
  lostExit: () => {
    const h = LOST_ROOM.hero;
    return {
      position: { x: 0, y: h.y + 0.3, z: h.z - 1 },
      rotation: { x: 0, y: 0, z: 0 },
    };
  },

  // 09 — at eye height, looking down at the first footprints
  // (gaze lowered: the nearest prints are ~2–3m away, large enough to read)
  pathsEnter: () => ({
    position: { x: 0, y: FLOOR_Y + 1.6, z: PATHS_ROOM.trailStart + 3.5 },
    rotation: { x: -0.5, y: 0, z: 0 },
  }),

  // 09 — following the steps, almost to the fork
  pathsFollow: () => ({
    position: { x: 0, y: FLOOR_Y + 1.55, z: PATHS_ROOM.fork.z + 3.2 },
    rotation: { x: -0.5, y: 0, z: 0 },
  }),

  // 09 — risen above the fork, looking down on every way it could have gone
  pathsFork: () => ({
    position: { x: 0, y: FLOOR_Y + (aspect() < 1 ? 6.2 : 4.4), z: PATHS_ROOM.fork.z + (aspect() < 1 ? 4.2 : 5.2) },
    rotation: { x: aspect() < 1 ? -0.85 : -0.66, y: 0, z: 0 },
  }),

  // End of 09: down again, walking on into the dark
  pathsExit: () => ({
    position: { x: 0, y: FLOOR_Y + 1.6, z: PATHS_ROOM.fork.z - 6 },
    rotation: { x: 0, y: 0, z: 0 },
  }),

  // 10 — arriving at the water's edge
  waterEnter: () => ({
    position: { x: 0, y: FLOOR_Y + 1.3, z: WATER_ROOM.shoreZ + 4 },
    rotation: { x: -0.1, y: 0, z: 0 },
  }),

  // 10 — crouched at the shore, low over the water, watching the boats go
  waterHold: () => ({
    position: { x: 0, y: FLOOR_Y + (aspect() < 1 ? 1.15 : 0.85), z: WATER_ROOM.shoreZ + 1.6 },
    rotation: { x: aspect() < 1 ? -0.12 : -0.05, y: 0, z: 0 },
  }),

  // End of 10: standing, then walking on across where the water was
  waterExit: () => ({
    position: { x: 0, y: FLOOR_Y + 1.5, z: WATER_ROOM.shoreZ - 8 },
    rotation: { x: 0, y: 0, z: 0 },
  }),

  // 11 — standing before the last beam, looking down at the empty pool of light
  exitApproach: () => ({
    position: { x: 0, y: FLOOR_Y + 2.3, z: EXIT_ROOM.beam.z + 5.6 },
    rotation: { x: -0.17, y: 0, z: 0 },
  }),

  // 11 — the finale: risen and pulled back, the whole collection gathered
  //      in a ring around the last beam
  //      (far enough back that the whole ring fits the screen's width)
  exitMaster: () => {
    const { x, z } = EXIT_ROOM.beam;
    const d = finaleDistance();
    return lookAtPose({ x, y: FLOOR_Y + 1.3 + d * 0.42, z: z + d }, { x, y: FLOOR_Y + 1.3, z });
  },

  // 11 — the finale: a long arc around to the side, still looking in
  exitMasterArc: () => {
    const { x, z } = EXIT_ROOM.beam;
    const d = finaleDistance() * 0.9;
    const a = -0.75; // radians around the beam, to the left
    return lookAtPose(
      { x: x + Math.sin(a) * d, y: FLOOR_Y + 1.4 + d * 0.3, z: z + Math.cos(a) * d },
      { x, y: FLOOR_Y + 1.4, z }
    );
  },

  // 11 — a last, very slow step closer while the light goes out
  exitHold: () => ({
    position: { x: 0, y: FLOOR_Y + 2.45, z: EXIT_ROOM.beam.z + 4.9 },
    rotation: { x: -0.13, y: 0, z: 0 },
  }),
};
