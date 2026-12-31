// Coordinates are the centre of the opening in the game's 360 × 710 space.
export const vessels = [
  { x:95, y:163, target:32 }, { x:265, y:163, target:32 },
  { x:180, y:302, target:64 },
  { x:95, y:441, target:128 }, { x:265, y:441, target:128 },
];
export const spacing = 37;
const draw = () => Math.random()<.5 ? 2 : 4;
export function createVessels() {
  return { jars:vessels.map(()=>[[],[],[]]), current:draw(), next:draw(), animations:[] };
}

export function aimVessel(p,x,y) {
  const i=vessels.findIndex(v=>Math.abs(x-v.x)<=69 && y>=v.y-14 && y<=v.y+119);
  const jar=p.jars[i];
  if (!jar) return null;
  const col=Math.max(0,Math.min(2,Math.round((x-vessels[i].x)/spacing)+1));
  return {i,col,full:jar[col].length===3};
}

// Rows are numbered from the bottom. Removing an entry also drops everything
// above it, so rescan for contacts after each pair, including sideways ones.
function contact(jar) {
  for (let row=0; row<3; row++) for (let col=0; col<3; col++) {
    const v=jar[col][row];
    if (!v) continue;
    if (jar[col][row+1]===v) return {col,row,from:col,level:row+1};
    if (jar[col+1]?.[row+1]===v) return {col,row,from:col+1,level:row+1};
    if (jar[col-1]?.[row+1]===v) return {col,row,from:col-1,level:row+1};
    if (jar[col+1]?.[row]===v) return {col,row,from:col+1,level:row};
  }
}

export function dropVessel(p,x,y) {
  const aim=aimVessel(p,x,y);
  if (!aim || aim.full) return null;
  const {i,col}=aim, jar=p.jars[i];
  const frames=[];
  const snapshot=()=>jar.map(stack=>stack.slice());
  const before=snapshot(), value=p.current;
  jar[col].push(value);
  let pair, merged=0;
  while ((pair=contact(jar))) {
    frames.push({...pair,jar:snapshot()});
    jar[pair.col][pair.row]*=2;
    merged=jar[pair.col][pair.row];
    jar[pair.from].splice(pair.level,1);
    if (merged===vessels[i].target) break;
  }
  const done=merged===vessels[i].target;
  const stuck=!done && jar.every(stack=>stack.length===3);
  p.animation={i,col,before,value,frames,closed:done?jar:null};
  // Other jars can finish their animations while the next throw starts.
  p.animations[i]=p.animation;
  if (done) p.jars[i]=null;
  p.current=p.next;
  p.next=draw();
  return {matched:p.jars.filter(j=>!j).length,merges:frames.length,value:merged,stuck};
}
