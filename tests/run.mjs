// Separate processes keep DOM stubs, simulated clocks and storage independent.
import { spawnSync } from 'node:child_process';
const suites = [
  ['tools/versions.mjs', '--check'],
  ...['platform', 'video', 'loading', 'profile', 'pet', 'tasks', 'daily', 'saves', 'special', 'experience', 'precision', 'balance', 'jungle-puzzles', 'vessels', 'endless', 'tiles', 'bounds', 'contacts', 'collections']
    .map(name => ['tests/' + name + '.mjs']),
  ['tests/game.cjs'],
  ...['chance', 'cycle', 'stars', 'preview', 'balance', 'special', 'cloud', 'winter', 'space', 'guide', 'resume', 'audit']
    .map(name => ['tests/game.cjs', '--' + name]),
];
if (process.argv.includes('--stress')) suites.push(['tests/game.cjs', '--audit', '--stress']);
const failures = [];
for (const args of suites) {
  console.log('\n> node ' + args.join(' '));
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) failures.push(args.join(' '));
}
console.log('\nPassed ' + (suites.length - failures.length) + ' of ' + suites.length + ' suites');
if (failures.length) {
  console.error('Failed:', failures.join(', '));
  process.exitCode = 1;
}
