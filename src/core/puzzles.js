import { makeJunglePuzzle, jungleMove } from './jungle-puzzles.js';
import { Mode } from './modes.js';

// The campaign IDs stay stable so chapter progress and tool unlocks survive.
const oceanBoards = [Mode.CROSS, Mode.ICE, Mode.BUBBLE];
const jungleBoards = [Mode.PYRAMID, Mode.MARK, Mode.LIGHTNING];
export const puzzleModes = [...oceanBoards, ...jungleBoards];
// Preserve the separate throw records and stars earned after the first
// vessel release, independent of the old moving-wall finale.
export const revisedModes = [...oceanBoards, Mode.VESSELS, ...jungleBoards];
export const isPuzzle = mode => puzzleModes.includes(mode);
export const originalGoals = {[Mode.CROSS]:10000, [Mode.ICE]:13500, [Mode.BUBBLE]:14000, [Mode.VESSELS]:16000,
  [Mode.PYRAMID]:14500, [Mode.MARK]:13000, [Mode.LIGHTNING]:15500};
export const board = { x: 20, y: 198, width: 320 };

function spawn(cells) {
  const free = cells.flatMap((v,i) => v ? [] : [i]);
  const index = free[Math.floor(Math.random()*free.length)];
  cells[index] = Math.random() < .9 ? 2 : 4;
  return index;
}

export function createPuzzle(mode) {
  if (mode === Mode.CROSS) {
    const cells = Array(16).fill(0);
    spawn(cells);
    spawn(cells);
    return { n:4, cells };
  }
  // Positions indexed by piece, from the top left. The empty cell is implicit.
  if (mode === Mode.ICE) return { n:3, cells:[5,1,0,6,2,7,4,3], targets:[0,1,2,3,4,5,6,7] };
  if (mode === Mode.BUBBLE) return {
    n:5, cells:[24,20,22,5,7,10,13,14], targets:[0,2,4],
    sizes:[[1,1],[1,1],[1,1],[2,1],[3,1],[2,2],[1,2],[1,2]],
  };
  return makeJunglePuzzle(mode);
}

export function canSlide(cells) {
  return cells.some((v,i) => !v || (i%4 && cells[i-1] === v) || cells[i+4] === v);
}

function slide(p, dx, dy) {
  const next = Array(16).fill(0), flights = [], merges = [];
  let points = 0;
  for (let lane=0; lane<4; lane++) {
    // Read each lane from its destination edge. Consume both inputs of a
    // pair before looking for the next pair so new tiles never merge twice.
    const start = dx ? lane*4+(dx>0?3:0) : lane+(dy>0?12:0);
    const line = [0,1,2,3].map(i => start-i*(dx+dy*4));
    const occupied = line.filter(i => p.cells[i]);
    let slot = 0;
    while (occupied.length) {
      const from = occupied.shift(), to = line[slot++], v = p.cells[from];
      next[to] = v;
      flights.push({from,to,v});
      if (p.cells[occupied[0]] === v) {
        flights.push({from:occupied.shift(),to,v});
        next[to] *= 2;
        points += next[to];
        merges.push(to);
      }
    }
  }
  if (!flights.some(f => f.from !== f.to)) return null;
  const spawned = spawn(next);
  p.cells = next;
  p.animation = { flights, spawned, merges };
  return {points, merges:merges.length, stuck:!canSlide(next)};
}

export function pieceAt(p,x,y) {
  return p.cells.findIndex((cell,i) => {
    const [w,h] = p.sizes?.[i] ?? [1,1];
    const u = x-cell%p.n, v = y-Math.floor(cell/p.n);
    return u>=0 && u<w && v>=0 && v<h;
  });
}

function fits(p,i,x,y) {
  const [w,h] = p.sizes?.[i] ?? [1,1];
  if (x<0 || y<0 || x+w>p.n || y+h>p.n) return false;
  for (let a=x; a<x+w; a++) for (let b=y; b<y+h; b++) {
    const j = pieceAt(p,a,b);
    if (j>=0 && j!==i) return false;
  }
  return true;
}

export const matched = p => p.targets.filter((cell,k)=>p.cells[k]===cell).length;

export function movePuzzle(p, x, y, u, v) {
  if (p.kind) return jungleMove(p,x,y,u,v);
  const size = board.width/p.n;
  const delta = Math.max(Math.abs(u),Math.abs(v));
  const tap = delta<10;
  let dx = Math.abs(u)>Math.abs(v) ? Math.sign(u) : 0;
  let dy = dx ? 0 : Math.sign(v);
  if (!p.targets) return tap ? null : slide(p,dx,dy);
  const i = pieceAt(p,Math.floor((x-board.x)/size),Math.floor((y-board.y)/size));
  if (i<0) return null;
  let col = p.cells[i]%p.n, row = Math.floor(p.cells[i]/p.n);
  if (tap) {
    if (p.sizes) return null;
    const empty = 36-p.cells.reduce((a,b)=>a+b,0);
    dx = empty%3-col;
    dy = Math.floor(empty/3)-row;
    if (Math.abs(dx)+Math.abs(dy)!==1) return null;
  }
  // Test every intervening cell, including the full width of large blobs.
  const steps = p.sizes ? Math.min(p.n,Math.max(1,Math.round(delta/size))) : 1;
  for (let k=0; k<steps && fits(p,i,col+dx,row+dy); k++) {
    col += dx;
    row += dy;
  }
  const from = p.cells[i], to = row*p.n+col;
  if (from===to) return null;
  p.cells[i] = to;
  p.animation = {i,from,to};
  return {matched:matched(p)};
}
