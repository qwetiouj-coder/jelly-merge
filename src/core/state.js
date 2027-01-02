import { createVessels } from './vessels.js';
import { Mode } from './modes.js';
const STEP = 10000;
const FPS = 60;
const SUBSTEPS = 2;
// Speed up motion only. Game clocks, cooldowns and loss timers stay at 60 Hz.
export const PHYSICS_MS = 1000 * 1.15 / (FPS * SUBSTEPS);
const LOSS_TICKS = 2.5 * FPS;
const screen = { page: 'home', selected: 1 };
const time = { now: 0 };
// Keep the shared reference stable across restarts. All nested collections are new.
function createSession(level) {
  return {
    mode: level,
    puzzle: null,
    vessels: level===Mode.VESSELS ? createVessels() : null,
    legacyFan: false,
    blitz: false,
    daily: null,
    faces: level >= Mode.SLEEPY && level <= Mode.HUNGRY,
    cosmic: level >= Mode.ORBIT && level <= Mode.BLACK_HOLE,
    candy: level >= Mode.SNOW && level <= Mode.CHRISTMAS,
    winter: level >= Mode.SNOW && level <= Mode.CHRISTMAS ? {
      ice: level === Mode.CHRISTMAS, snow: 0, gust: 0, giftWait: 0, links: [],
      drift: level === Mode.SNOW,
      gifts: level === Mode.PRESENTS,
      man: level === Mode.SNOWMAN,
      sticky: level === Mode.TOFFEE,
      wind: level === Mode.BLIZZARD || level === Mode.CHRISTMAS,
    } : null,
    engine: null,
    items: [],
    merges: [],
    meals: [],
    effects: [],
    nextId: 0,
    score: 0,
    fieldScale: 1,
    cycleIndex: null,
    clearIndex: 0,
    sweepPoints: 0,
    gemRun: null,
    runGems: 0,
    revived: false,
    gemNoticeUntil: 0,
    gemGain: 0,
    combo: 0,
    lastMerge: -9,
    shots: 0,
    playTicks: 0,
    boostersUsed: 0,
    attemptDone: false,
    bestBlob: 0,
    rating: 0,
    mergesMade: 0,
    peakCombo: 0,
    previousBest: 0,
    recordAt: null,
    finalTicks: 0,
    outOfMoves: false,
    rainDelay: 0,
    deck: [],
    bag: [],
    secondaryBag: [],
    patternLeft: 0,
    lastPattern: -1,
    plainBags: 0,
    difficultDraws: 0,
    secondaryDifficultDraws: 0,
    paused: false,
    dead: false,
    won: false,
    finishing: false,
    ultra: null,
    magnet: null,
    resting: false,
    quiet: 0,
    danger: 0,
    nextClear: STEP,
    clearStep: STEP,
    sweep: null,
    notice: '',
    noticeUntil: 0,
    endlessForest: level === Mode.ENDLESS && Math.random() < .5,
    mixedShapes: level === Mode.ENDLESS && Math.random() < 0.25,
    current: null,
    preview: null,
    nextValue: level === Mode.ONES ? 1 : level === Mode.MYSTERY ? randomValue() : 2,
    rightNext: randomValue(),
    nextHard: level === Mode.DENSE,
    wildNext: false,
    twin: null,
    previewB: null,
    wind: 0,
    cooldown: 0,
    forecast: null,
    twinForecast: null,
    guide: [],
    secondGuide: [],
    motionDirty: false,
    dirty: true,
    elapsed: 0,
    bubble: null,
    nextBubble: 7 + Math.random() * 2,
    bonus: false,
    fanAt: 1000,
    gust: 0,
    spin: 0,
    impactX: 180,
    impactTime: -10,
  };
}
const session = createSession(0);
// Visual theme only. Shape rules and collision logic still use the actual chapter.
export const forestTheme = () => !screen.page &&
  ((session.mode >= Mode.JUNGLE && session.mode <= Mode.CURSE) || (session.mode === Mode.ENDLESS && session.endlessForest));
const input = { guardUntil: 0, drag: null, press: null, cut: null, tool: -1, aim: false, power: 0, dx: 0, dy: 1 };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

function randomValue() {
  const r = Math.random();
  return r < 0.35 ? 2 : r < 0.65 ? 4 : r < 0.85 ? 8 : r < 0.95 ? 16 : 32;
}

export {
  FPS,
  LOSS_TICKS,
  STEP,
  SUBSTEPS,
  clamp,
  createSession,
  input,
  randomValue,
  screen,
  session,
  time,
};

