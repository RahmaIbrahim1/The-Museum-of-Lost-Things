/**
 * The camera director: the ONLY code that moves the camera rig.
 *
 * Why? If two scroll timelines tween the same camera, then when you scroll
 * fast both are still easing during the same frames and whichever updates
 * last "wins" — the camera can get stuck in the wrong room.
 *
 * So each room animates its own private `pose` object (see animations/camera.js),
 * and every frame the director copies the pose of the furthest room that has
 * started into the real rig. One owner per value → no fights.
 */
export function createCameraDirector(stage) {
  const tracks = [];

  /** Creates a pose for one room, starting at that room's first shot. */
  function createTrack(firstShot) {
    const shot = firstShot();
    const track = {
      pose: { position: { ...shot.position }, rotation: { ...shot.rotation } },
      timeline: null, // set by attach()
      attach(timeline) {
        track.timeline = timeline;
      },
    };
    tracks.push(track);
    return track;
  }

  stage.onUpdate(() => {
    if (!tracks.length) return;
    let active = tracks[0];
    for (const track of tracks) {
      if (track.timeline && track.timeline.progress() > 0) active = track;
    }
    const { position, rotation } = active.pose;
    stage.rig.position.set(position.x, position.y, position.z);
    stage.rig.rotation.set(rotation.x, rotation.y, rotation.z);
  });

  return { createTrack };
}
