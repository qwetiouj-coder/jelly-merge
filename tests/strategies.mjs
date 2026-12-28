// Run each game in a fresh process so Matter body IDs and profiles start identically.
// node tests/strategies.mjs > tests/strategies.csv
// SEEDS=104,105 JOBS=4 node tests/strategies.mjs 57 65
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const playtest = fileURLToPath(new URL('./playtest.mjs', import.meta.url));
const levels = process.argv.length > 2 ? process.argv.slice(2).map(Number) :
  [1,7,12,16,22,32,35,41,42,44,47,48,50,51,52,54,57,60,65,66,70,72];
const trials = (process.env.SEEDS || '101,102,103').split(',').map(Number);
const jobs = Number(process.env.JOBS || 4);
assert.ok(Number.isInteger(jobs) && jobs>0);
const run = promisify(execFile);
const queue = [];
for (const mode of levels) for (const trial of trials) for (const strategy of ['spam','half','target']) {
  queue.push({mode,trial,strategy});
}
let cursor = 0;
const rows = [];
async function worker() {
  while (cursor<queue.length) {
    const index = cursor++;
    const {mode,trial,strategy} = queue[index];
    const {stdout} = await run(process.execPath,[playtest,trial,mode],{
      env:{...process.env,STRATEGY:strategy,SHOT_TICKS:'34'}
    });
    assert.ok(stdout.startsWith(mode+','+trial+','));
    rows[index] = strategy+','+stdout.trim();
  }
}
await Promise.all(Array.from({length:Math.min(jobs,queue.length)}, worker));
console.log('strategy,level,trial,outcome,throws,seconds,score,bestBlob,goal,throwIntervalTicks');
console.log(rows.join('\n'));
