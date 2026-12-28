export const cycleKey = 'jelly.endless.cycle';
export const cycleLength = 10;
export const qualifyingThrows = 10;
export const cycleScale = index => (116 - index * 2) / 100;

export function cycleIndex(saved) {
  return Number.isInteger(saved) && saved >= 0 && saved < cycleLength ? saved : 0;
}

// A saved run owns the size it started with. Replaying a checkpoint from
// before throw ten cannot advance an already committed step a second time.
export function qualifyEndless(run, readValue, saveValue) {
  if (run.mode || run.blitz || run.daily || run.cycleIndex == null ||
      run.shots < qualifyingThrows) return;
  const index = cycleIndex(readValue(cycleKey, 0));
  if (index !== run.cycleIndex || saveValue(cycleKey, (index + 1) % cycleLength)) {
    run.cycleIndex = null;
  }
}
