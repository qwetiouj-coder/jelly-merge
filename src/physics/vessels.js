import { vessels, glassWidth as wall, inside } from '../core/vessels.js';
import { session, time } from '../core/state.js';
import { FLOOR, TOP } from '../core/viewport.js';
import { Bodies, Composite } from './matter.js';
import { addBody, createBlob, removeBlob, pruneRemoved } from './blobs.js';
import { wakePile } from './pile.js';
import { rewards } from '../render/rewards.js';

export function installVessels(world,options) {
  vessels.forEach(({x,y,w,h},i)=>{
    if (session.vessels[i] !== null) return;
    const o={...options,vessel:i,chamfer:{radius:4}};
    const side=(w-wall)/2;
    Composite.add(world,[
      Bodies.rectangle(x-side,y+h/2,wall,h,o),
      Bodies.rectangle(x+side,y+h/2,wall,h,o),
      Bodies.rectangle(x,y+h-wall/2,w,wall,o),
    ]);
  });
}

function clearGlass(i) {
  const world=session.engine.world;
  Composite.remove(world,world.bodies.filter(b=>b.vessel===i));
  session.dirty=true;
  wakePile();
}

// Run between Matter steps, after simultaneous merges. Only a blob whose
// centre is inside the open glass counts, including one falling in from above.
export function checkVessels() {
  let changed=false;
  for (const j of session.items) {
    const {x,y}=j.hub.position;
    if (y-j.r>FLOOR+4) {
      removeBlob(j);
      changed=true;
      continue;
    }
    const i=vessels.findIndex((v,k)=>session.vessels[k]===null &&
      j.v===v.target && inside(v,x,y));
    if (i<0) continue;
    session.vessels[i]=time.now;
    clearGlass(i);
    rewards.burst(x,y,j.r,'#baffff');
    removeBlob(j);
    changed=true;
  }
  if (changed) pruneRemoved();
}

// The first release stored three stacks per glass instead of Matter bodies.
// Restore their values in the physical cups and keep the pending two shots.
export function restoreStacks(puzzle) {
  puzzle.jars.forEach((columns,i)=>{
    const v=vessels[i];
    if (!columns) {
      session.vessels[i]=time.now-1;
      clearGlass(i);
      return;
    }
    columns.forEach((stack,col)=>{
      let y=v.y+v.h-wall;
      for (const value of stack) {
        const j=createBlob(v.x+(col-1)*(v.w-2*wall)/3,0,value);
        j.y=y-j.r;
        y-=2*j.r;
        addBody(j);
      }
    });
  });
  session.current=createBlob(180,TOP,puzzle.current);
  session.nextValue=puzzle.next;
  session.preview=createBlob(314,106,puzzle.next);
}
