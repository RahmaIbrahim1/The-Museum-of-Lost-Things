import './styles/main.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { createSmoothScroll } from './core/smoothScroll.js';
import { createStage } from './core/stage.js';
import { createCameraDirector } from './core/cameraDirector.js';
import { createEntranceScene } from './scenes/entranceScene.js';
import { createObjectScene } from './scenes/objectScene.js';
import { playEntranceIntro } from './animations/entranceIntro.js';
import { createEntranceScroll } from './animations/entranceScroll.js';
import { createObjectScroll } from './animations/objectScroll.js';
import { createLettersScene } from './scenes/lettersScene.js';
import { createLettersScroll } from './animations/lettersScroll.js';
import { createTimeScene } from './scenes/timeScene.js';
import { createTimeScroll } from './animations/timeScroll.js';
import { createNeverSaidScene } from './scenes/neverSaidScene.js';
import { createNeverSaidScroll } from './animations/neverSaidScroll.js';
import { createBookScene } from './scenes/bookScene.js';
import { createBookScroll } from './animations/bookScroll.js';
import { createMemoryScene } from './scenes/memoryScene.js';
import { createMemoryScroll } from './animations/memoryScroll.js';
import { createLostScene } from './scenes/lostScene.js';
import { createLostScroll } from './animations/lostScroll.js';
import { createPathsScene } from './scenes/pathsScene.js';
import { createPathsScroll } from './animations/pathsScroll.js';
import { createWaterScene } from './scenes/waterScene.js';
import { createWaterScroll } from './animations/waterScroll.js';
import { createExitScene } from './scenes/exitScene.js';
import { createFinaleScene } from './scenes/finaleScene.js';
import { createExitScroll } from './animations/exitScroll.js';
import { createHud } from './ui/hud.js';
import { createRestart } from './ui/restart.js';
import { splitChars, splitWords } from './ui/splitText.js';
import { lockScroll, unlockScroll, resetScrollPosition } from './utils/scrollLock.js';
import { device } from './utils/device.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (selector) => document.querySelector(selector);

/** Collects every DOM element the entrance animations need, in one place. */
function getEntranceDom() {
  const title = $('.entrance__title');
  title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());

  // Split each title line into letters (two layers: wraps + chars).
  const split = [...title.querySelectorAll('.line')].map(splitChars);

  return {
    section: $('.chapter--entrance'),
    veil: $('.veil'),
    hud: $('.hud'),
    eyebrow: $('.entrance__eyebrow'),
    eyebrowWrap: $('.entrance__eyebrow-wrap'),
    title,
    chars: split.flatMap((s) => s.chars),
    charWraps: split.flatMap((s) => s.wraps),
    subtitleWrap: $('.entrance__subtitle-wrap'),
    subtitleWords: splitWords($('.entrance__subtitle')),
    cue: $('.scroll-cue'),
    cueWrap: $('.scroll-cue-wrap'),
  };
}

function getLettersDom() {
  return {
    section: $('.chapter--letters'),
    index: $('.letters__index'),
    lines: [...document.querySelectorAll('.chapter--letters .statement__line > span')],
  };
}

function getObjectDom() {
  return {
    section: $('.chapter--object'),
    index: $('.object__index'),
    lines: [...document.querySelectorAll('.chapter--object .statement__line > span')],
    placard: $('.placard'),
  };
}

async function init() {
  // 0. Smooth scrolling first, so the scroll lock below can pause it.
  const lenis = createSmoothScroll();
  resetScrollPosition();
  lockScroll();

  // 1. The 3D world. Rooms are created up front; their assets load in the
  //    background while the entrance (which needs none) is already playing.
  const stage = createStage($('.webgl'));
  const entrance = createEntranceScene(stage);
  const object = createObjectScene(stage);
  const letters = createLettersScene(stage);
  const time = createTimeScene(stage);
  const neverSaid = createNeverSaidScene(stage, { labelLayer: $('.never__labels') });
  const book = createBookScene(stage);
  const memory = createMemoryScene(stage);
  const lost = createLostScene(stage);
  const paths = createPathsScene(stage);
  const water = createWaterScene(stage);
  const exit = createExitScene(stage);
  const finale = createFinaleScene(stage);

  // Dev-only handle for poking at the scene from the browser console,
  // e.g. __museum.stage.rig.position. Stripped from production builds.
  if (import.meta.env.DEV) {
    window.__museum = {
      stage, entrance, object, letters, time, neverSaid, book, memory, lost, paths, water, exit, finale,
      gsap, ScrollTrigger, lenis,
    };
  }

  object.load().catch((error) => console.error('[museum] Room 02 assets failed to load:', error));
  letters.load().catch((error) => console.error('[museum] Room 03 assets failed to load:', error));
  time.load().catch((error) => console.error('[museum] Room 04 assets failed to load:', error));
  neverSaid.load().catch((error) => console.error('[museum] Room 05 assets failed to load:', error));
  book.load().catch((error) => console.error('[museum] Room 06 assets failed to load:', error));
  memory.load().catch((error) => console.error('[museum] Room 07 assets failed to load:', error));
  lost.load().catch((error) => console.error('[museum] Room 08 assets failed to load:', error));
  paths.load().catch((error) => console.error('[museum] Room 09 assets failed to load:', error));
  water.load().catch((error) => console.error('[museum] Room 10 assets failed to load:', error));
  finale.load().catch((error) => console.error('[museum] Finale assets failed to load:', error));

  // 2. Wait for the fonts, otherwise letters would be measured in a fallback font.
  await document.fonts.ready;
  const entranceDom = getEntranceDom();
  const objectDom = getObjectDom();

  // The closing sign is split into letters, like the entrance title.
  const closedTitle = $('.exit__closed-title');
  closedTitle.setAttribute('aria-label', closedTitle.textContent.trim());
  const closedChars = splitChars(closedTitle).chars;

  // GSAP can't blend from the CSS default `filter: none`, so give every
  // element we blur an explicit, numeric starting point.
  gsap.set(
    [entranceDom.chars, entranceDom.charWraps, entranceDom.subtitleWords, entranceDom.subtitleWrap, closedChars],
    { filter: 'blur(0px)' }
  );

  // 3. Scroll-driven rooms (built now, idle until the visitor scrolls).
  //    Reset scroll first so they're measured from the top of the page.
  resetScrollPosition();
  const director = createCameraDirector(stage);
  createEntranceScroll({ dom: entranceDom, scene: entrance, director });
  createObjectScroll({ dom: objectDom, object, entrance, director });
  createLettersScroll({ dom: getLettersDom(), letters, director });
  createTimeScroll({
    dom: {
      section: $('.chapter--time'),
      index: $('.time__index'),
      lines: [...document.querySelectorAll('.chapter--time .statement__line > span')],
    },
    time,
    director,
  });
  createNeverSaidScroll({
    dom: {
      section: $('.chapter--never'),
      index: $('.never__index'),
      lines: [...document.querySelectorAll('.chapter--never .statement__line > span')],
    },
    neverSaid,
    director,
  });
  createBookScroll({
    dom: {
      section: $('.chapter--book'),
      index: $('.book__index'),
      lines: [...document.querySelectorAll('.chapter--book .statement__line > span')],
    },
    book,
    director,
  });
  createMemoryScroll({
    dom: {
      section: $('.chapter--memory'),
      index: $('.memory__index'),
      lines: [...document.querySelectorAll('.chapter--memory .statement__line > span')],
      hint: $('.memory__hint'),
    },
    memory,
    director,
  });
  createLostScroll({
    dom: {
      section: $('.chapter--lost'),
      index: $('.lost__index'),
      lines: [...document.querySelectorAll('.chapter--lost .statement__line > span')],
    },
    lost,
    director,
  });
  createPathsScroll({
    dom: {
      section: $('.chapter--paths'),
      index: $('.paths__index'),
      lines: [...document.querySelectorAll('.chapter--paths .statement__line > span')],
    },
    paths,
    director,
  });
  createWaterScroll({
    dom: {
      section: $('.chapter--water'),
      index: $('.water__index'),
      lines: [...document.querySelectorAll('.chapter--water .statement__line > span')],
    },
    water,
    director,
  });
  createExitScroll({
    dom: {
      section: $('.chapter--exit'),
      lines: [...document.querySelectorAll('.chapter--exit .statement__line > span')],
      closedChars,
      restart: $('.restart'),
    },
    exit,
    finale,
    director,
  });
  createHud(entranceDom.hud);

  // 4. The opening sequence. Scrolling unlocks once the title has arrived.
  //    The same sequence is replayed by "Enter again" at the end of the visit.
  const intro = playEntranceIntro({
    dom: entranceDom,
    scene: entrance,
    stage,
    reducedMotion: device.reducedMotion,
    onReady: () => {
      unlockScroll();
      ScrollTrigger.refresh();
    },
  });

  createRestart({ button: $('.restart'), veil: entranceDom.veil, intro, reducedMotion: device.reducedMotion });
}

init();
