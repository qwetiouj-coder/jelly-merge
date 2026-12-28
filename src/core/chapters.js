import { regions } from './cloud.js';
import { Mode } from './modes.js';

// Save keys and level IDs are part of the persisted profile format.
export const ocean = {
  name: 'Океан', first: Mode.TUTORIAL, last: Mode.PULSE, progress: 'completed', key: 'jelly.campaign.v1', legacy: true,
};
export const jungle = {
  name: 'Джунгли', first: Mode.JUNGLE, last: Mode.CURSE, progress: 'jungleCompleted', key: 'jelly.jungle.completed', legacy: true,
};
export const chapters = [ocean, jungle, ...regions.map(area => ({
  ...area, region: area, key: 'jelly.' + area.id + '.completed',
}))];
const byLevel = [];
for (const chapter of chapters) {
  for (let id = chapter.first; id <= chapter.last; id++) byLevel[id] = chapter;
}
export const chapterFor = n => byLevel[n];
export const chapterSize = chapter => chapter.last - chapter.first + 1;
export const maxStars = chapter => 3 * chapterSize(chapter);

export const campaignMaxStars = chapters.reduce((total, chapter) => total + maxStars(chapter), 0);

export function levelName(mode, compact = false) {
  const chapter = chapterFor(mode);
  const title = compact && chapter.shortName ? chapter.shortName : chapter.name;
  return title + ' ' + (mode - chapter.first + 1);
}
