import { createPuzzle } from '../core/puzzles.js';
import { bindPet, syncPet } from './pet.js';
import { challengeFor } from '../core/daily.js';
import { refreshBalance } from './shop.js';
import { bindMenu, updateHome, startNew } from './menu.js';
import { bindMap, leaveMap, openMap, queueReveal, setChapter } from './level-map.js';
import { cancelDrag } from './chapter-gestures.js';
import { bindResults, closeDialog, exitTarget, finish as showResult, show } from './results.js';
import { recordAttempt } from '../core/attempts.js';
import { kingdom, winter, locationFor, regions } from '../core/cloud.js';
import { silenceGame, soundScene } from '../sound/effects.js';
import { jungleLast, places } from '../core/rules.js';
import { discardCheckpoint, restoreCheckpoint, checkpoint, boardWidth } from '../play/checkpoint.js';
import { forestTheme, input, screen, session } from '../core/state.js';
import { cycleIndex, cycleKey, cycleScale } from '../core/endless-cycle.js';
import { readValue, testMap, unlocked } from '../core/storage.js';
import { $, main } from '../core/viewport.js';
import { cancel } from '../play/input.js';
import { releaseWorld, reset } from '../play/session.js';
import { releaseHome } from './home.js';

function page(name, fromHome = false, requested = null) {
  releaseHome();
  screen.page = name;
  document.body.classList.toggle('home', name === 'home');
  main.classList.remove('puzzleGame', 'cloudGame', 'spaceGame', 'winterGame');
  if (name) main.classList.toggle('forestGame', false);
  cancel();
  closeDialog();
  $('menu').hidden = !name;
  $('home').hidden = name !== 'home';
  $('map').hidden = name !== 'map';
  $('pause').hidden = !!name;
  $('mu').hidden = name === 'home';
  $('skins').hidden = name !== 'home';
  $('balance').hidden = name !== 'home';
  if (name) {
    refreshBalance();
    releaseWorld();
    boardWidth();
    soundScene();
  }
  if (name === 'home') updateHome();
  if (name === 'map') openMap(fromHome, requested);
  else leaveMap();
  syncPet();
}

function setGameTheme() {
  main.classList.toggle('puzzleGame', !!session.puzzle);
  const area = locationFor(session.mode);
  main.classList.toggle('forestGame', forestTheme());
  for (const region of regions) main.classList.toggle(region.id + 'Game', region === area);
}

function restart(blitz = session.blitz, daily = null) {
  silenceGame();
  boardWidth(daily ? 0 : undefined);
  const index = !session.mode && !blitz && !daily ? cycleIndex(readValue(cycleKey, 0)) : null;
  reset(blitz, daily, index === null ? 1 : cycleScale(index), daily ? null : createPuzzle(session.mode));
  session.cycleIndex = index;
  discardCheckpoint();
  setGameTheme();
  soundScene();
  closeDialog();
}
function play(n) {
  if (n !== 0 && !unlocked(n)) return;
  session.mode = n;
  page('');
  restart(false);
}

function playDaily() {
  const daily = challengeFor();
  session.mode = daily.mode;
  page('');
  restart(false,daily);
}

function resumeSavedGame() {
  const data = checkpoint();
  if (!data || (!data.daily && data.mode && !unlocked(data.mode))) return;
  session.mode = data.mode;
  page('');
  if (restoreCheckpoint()) {
    setGameTheme();
    input.guardUntil = performance.now() + 200;
    soundScene();
  } else page('home');
}
function returnToModes() {
  page('home');
  $('special').onclick();
}

function pauseIfPlaying() {
  if (!screen.platformPaused && !screen.page && !session.paused && !session.dead) show(false);
}

export function finish(result) {
  const next = showResult(result);
  if (next) queueReveal(next);
}

export function bindNavigation(platform) {
  bindMenu(play, resumeSavedGame, area => page('map', true, area), playDaily);
  bindMap(play, returnToModes, () => page('home'));
  bindResults(platform);
  bindPet(page);
  $('levels').onclick = () => page('map', true);
  $('infinite').onclick = () => startNew(() => play(0));
  $('mainMenu').onclick = () => {
    const target = exitTarget();
    if (target === 'special') returnToModes();
    else page(target);
  };
  $('advance').onclick = () => {
    if (session.dead && session.won && session.mode && !session.daily) {
      if (session.mode === locationFor(session.mode)?.last) {
        page('map');
      } else if (session.mode === places.length || session.mode === jungleLast) {
        page('map');
        setChapter(true);
      } else play(session.mode + 1);
    }
  };
  $('rb').onclick = () => {
    if (!session.dead && !session.finishing) recordAttempt(session, 'restart');
    if (session.daily) return playDaily();
    restart();
  };
  addEventListener('pagehide', pauseIfPlaying);
  addEventListener('blur', () => {
    cancelDrag();
    pauseIfPlaying();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseIfPlaying();
  });
}

export function openStartPage() {
  if (testMap && location.hash === '#winter') page('map', true, winter);
  else if (testMap && location.hash === '#clouds') {
    page('map', true, kingdom);
  } else page('home');
}
export { page, play, show };
