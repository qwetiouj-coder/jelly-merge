import assert from 'node:assert/strict';
import {createPuzzle,movePuzzle} from '../src/core/puzzles.js';
import {gridAim,cluster,pegX,towerHint,advanceChain,onTrail,marbleDistance,pathEnd,gap} from '../src/core/jungle-puzzles.js';

let seed=7;
Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
const board=createPuzzle(34);
board.cells.fill(8);
for (const i of [0,1,8,17]) board.cells[i]=2;
board.current=2;
board.next=4;
assert.equal(movePuzzle(board,29,243,0,0).points,10);
assert.equal(board.animation.popped.length,3);
assert.equal(board.cells[17],2);
const prev=board.cells.slice();
assert.equal(movePuzzle(board,331,243,0,0).points,0);
assert.deepEqual(board.cells,prev);
const lanes=[];
for(let i=0;i<8;i++){
  const y=243+i*34,x=61+i*34;
  for(const [a,b,index] of [[29,y,i*8],[331,y,i*8+7],[x,211,i],[x,512,i+56]]){
    assert.equal(gridAim(a,b).index,index);
    lanes.push({a,b,index});
  }
}
const g=createPuzzle(34);
let score=0,turns=0;
while(score<600 && turns<100){
  const n=({index})=>g.cells[index]===g.current?cluster(g.cells,index).length:0;
  const best=lanes.reduce((a,b)=>n(b)>n(a)?b:a);
  const expected=n(best)?(g.current+n(best))*2:0;
  const {points}=movePuzzle(g,best.a,best.b,0,0);
  assert.equal(points,expected);
  assert.equal(g.cells.length,64);
  assert.ok(g.cells.every(v=>[2,4,8].includes(v)));
  score+=points;
  turns++;
}
assert.ok(score>=600);

function shoot(p,i){
  const {x,y}=onTrail(marbleDistance(p,i));
  assert.ok(movePuzzle(p,x,y,0,0));
  let n=0;
  for(let k=0;k<90;k++){
    const r=advanceChain(p,1/60);
    assert.ok(!r?.stuck);
    n+=r?.bursts?.length||0;
    if(!p.shot&&!p.offsets)break;
  }
  return n;
}
const cascade=createPuzzle(41);
assert.equal(advanceChain(cascade,1),null);
cascade.cells=[2,2,4,4,2];
cascade.current=4;
assert.equal(shoot(cascade,2),6);
assert.equal(cascade.cells.length,0);
const p=createPuzzle(41);
let shots=0;
while(p.cells.length && shots<100){
  const i=p.cells.findIndex((v,k)=>v===p.current && p.cells[k+1]===v);
  const target=i<0?p.cells.indexOf(p.current):i;
  assert.ok(target>=0);
  shoot(p,target);
  shots++;
}
assert.equal(p.cells.length,0);
const lose=createPuzzle(41);
lose.started=true;
lose.tail=pathEnd-gap*(lose.cells.length-1)-.05;
assert.ok(advanceChain(lose,1/60).stuck);

const t=createPuzzle(48);
assert.equal(movePuzzle(t,70,300,0,0),null);
assert.ok(movePuzzle(t,180,300,0,0));
assert.equal(movePuzzle(t,70,300,110,0),null);
for(const dest of [1,2]){
  const h=createPuzzle(48);
  for(let count=255;count>0;count--){
    const hint=towerHint(h.cells);
    assert.equal(hint.count,count);
    let {from,to}=hint;
    if(count===255) to=3-dest;
    const r=movePuzzle(h,pegX(from),300,pegX(to)-pegX(from),0);
    assert.ok(r);
    assert.equal(r.matched===8,count===1);
  }
  assert.deepEqual(h.cells[dest],[8,7,6,5,4,3,2,1]);
}
console.log('Jungle clears:',turns,'edge shots,',shots,'trail shots, both tower destinations in 255 moves');
