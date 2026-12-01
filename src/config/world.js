// The museum's floor plan: shared coordinates, so scenes and camera shots
// always agree on where things are. Units ≈ metres. The camera starts at z 0
// and walks toward negative z.

export const FLOOR_Y = -2.6;

// The single beam of light from the entrance.
export const BEAM = { x: 0, z: -8 };

// Room 02: where the photograph floats (inside the beam).
export const OBJECT_ANCHOR = { x: BEAM.x, y: -0.7, z: BEAM.z };

// Room 03: a corridor of floating paper beyond the beam.
// The camera walks down its middle; paper floats around that path.
export const LETTERS_ROOM = {
  zStart: -9.5,
  zEnd: -25,
  centerY: -0.1,
  clearRadius: 0.65, // keep the walking path free
  outerRadius: 2.3,
};

// Room 04: the clock hangs in the dark beyond the corridor.
// The orbit starts exactly where Room 03's camera ends (lettersExit):
// center.z + startRadius = -34 + 8 = -26.
export const TIME_ROOM = {
  center: { x: 0, y: 0.1, z: -34 },
  startRadius: 8,
  dialRadius: 2,
};

// Room 06: an open book whose stories stop mid-sentence.
export const BOOK_ROOM = {
  center: { x: 0, y: -0.15, z: -67 },
};

// Room 07: a photograph made of light, fading like a memory.
export const MEMORY_ROOM = {
  center: { x: 0, y: 0.1, z: -80 },
  width: 3.2, // the photograph, in metres
};

// Room 08: a vast lost-property store — tags hanging in the dark.
// `hero` is the one tag we read up close; the field stretches behind it.
export const LOST_ROOM = {
  hero: { x: 0.12, y: 0.05, z: -87 },
  field: { xHalf: 7, yMin: 0.4, yMax: 2.4, zNear: -88.5, zFar: -104 },
};

// Room 09: footprints in the dust, a fork, and every path not taken.
export const PATHS_ROOM = {
  trailStart: -107, // where the first footprint is
  fork: { x: 0, z: -119 }, // where the one path becomes seven
  branches: 7,
};

// Room 10: black water; paper boats carry candles away.
export const WATER_ROOM = {
  shoreZ: -132.5, // where each boat is set down
  center: { x: 0, z: -152 }, // middle of the water
  size: 60, // the water plane is size × size metres
  boats: 9,
};

// The finale: echoes of every room in a ring around the last beam.
export const FINALE = {
  radius: 4.6, // ring radius (m)
  radiusSmall: 3.3, // on phones
};

// Room 11: the last beam of light, falling on nothing.
export const EXIT_ROOM = {
  beam: { x: 0, z: -178 },
  zStart: -171,
};

// Room 05: five objects, each in its own shaft of light, at different depths.
// position = [x, y, z] in metres · size = largest dimension · words = what was never said.
export const NEVER_SAID_ROOM = {
  zStart: -38,
  zEnd: -60,
  narrowSpread: 0.55, // on phones, objects sit closer to the centre line
  exhibits: [
    { id: 'key', no: '002', name: 'Key', words: 'I kept the key.', position: [-1.05, 0.25, -43], size: 0.8 },
    { id: 'photograph', no: '003', name: 'Photograph', words: 'I was happy that summer.', position: [1.15, -0.2, -46.5], size: 0.55 },
    { id: 'chair', no: '004', name: 'Empty chair', words: 'I wish you had stayed.', position: [-1.3, -0.45, -50.5], size: 1.3 },
    { id: 'flower', no: '005', name: 'Flower', words: 'These were for you.', position: [1.05, 0.25, -54], size: 0.8 },
    { id: 'note', no: '006', name: 'Note', words: 'I am sorry.', position: [-0.55, -0.05, -57.5], size: 0.5 },
  ],
};
