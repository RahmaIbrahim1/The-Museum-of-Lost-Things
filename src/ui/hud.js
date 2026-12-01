import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * The room label in the top-right corner ("02  The Forgotten Object").
 * Any <section data-room="02" data-room-name="..."> updates it when it
 * reaches the middle of the screen — so new rooms need no extra code.
 */
export function createHud(root) {
  const room = root.querySelector('.hud__room');
  const num = root.querySelector('.hud__num');
  const name = root.querySelector('.hud__room-name');
  let current = num.textContent;

  function setRoom(nextNum, nextName) {
    if (nextNum === current) return;
    current = nextNum;
    gsap.killTweensOf(room);
    gsap
      .timeline()
      .to(room, { opacity: 0, y: -6, duration: 0.35, ease: 'power2.in' })
      .add(() => {
        num.textContent = nextNum;
        name.textContent = nextName;
      })
      .fromTo(room, { y: 6 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' });
  }

  document.querySelectorAll('[data-room]').forEach((section) => {
    ScrollTrigger.create({
      trigger: section,
      start: 'top 50%',
      end: 'bottom 50%',
      onToggle: (self) => {
        if (self.isActive) setRoom(section.dataset.room, section.dataset.roomName);
      },
    });
  });

  return { setRoom };
}
