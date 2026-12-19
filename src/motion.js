// Fixed simulation time, independent of display refresh rate.
let elapsed=0, nextBubble=0, bubble=null, bonus=false;
const fanLevel=()=>mode===5||mode===24;
const movingLevel=()=>[7,21,23,27].includes(mode);
const insetAt=s=>mode===27?27*(1-Math.cos(s*.66)):0;
function platforms(s){
 const x=((W-2*L-76)/2)*(1-Math.cos(s*.62));
 return [[L+x,345,76,23],[W-L-76-x,464,76,23]]
}
function installMotion(e,o){
 if(mode===23){
  e.shelves=platforms(elapsed).map(([x,y,w,h])=>Bodies.rectangle(x+w/2,y+h/2,w,h,{...o,chamfer:{radius:5}}));
  Composite.add(e.world,e.shelves)
 }
 if(mode===27)e.sides=e.world.bodies.slice(1,3);
 if(mode===21&&bubble&&e!==eng){
  e.float=Bodies.circle(bubble.position.x,bubble.position.y,36,o);
  Composite.add(e.world,e.float)
 }
}
function motion(e,s){
 if(e.shelves)platforms(s).forEach(([x,y,w,h],i)=>Body.setPosition(e.shelves[i],{x:x+w/2,y:y+h/2},true));
 if(e.sides)e.sides.forEach((side,i)=>Body.setPosition(side,{x:i?W-L+20-insetAt(s):L-20+insetAt(s),y:H/2},true));
 if(e.float){
  const b=e.float;
  Body.setPosition(b,{x:b.position.x,y:b.position.y-1.42},true);
  if(b.position.y<120){
   Composite.remove(e.world,b);e.float=null;
   if(e===eng){bubble=null;fxSound('bubble_pop_3')}
  }
 }
}
function updateMotion(){
 elapsed+=1/60;
 if(mode===21&&elapsed>=nextBubble){
  nextBubble=elapsed+7+Math.random()*2;
  bubble=eng.float=Bodies.circle(66+Math.random()*228,FLOOR+38,36,{isStatic:true,friction:0,restitution:.45});
  Composite.add(eng.world,bubble);wakePile();fxSound('bubble_pop_1')
 }
 if(mode===27&&pj){
  const bound=L+insetAt(elapsed)+pj.r+3;
  pj.x=cl(pj.x,bound,W-bound)
 }
}
function motionArt(){
 if(mode===27)for(const x of [L+insetAt(elapsed),W-L-insetAt(elapsed)]){
  C.save();if(x>180){C.translate(W,0);C.scale(-1,1)}
  const w=Math.min(x,W-x)-L;
  box(L,111,w+1,FLOOR-111,1,'#12255799');
  box(L+w-4,111,5,FLOOR-111,2,'#83ecff');
  for(let y=230;y<640;y+=90){
   C.save();C.translate(L+w-2,y);C.scale(Math.sin(elapsed*.66)>0?1:-1,1);
   facet('M-3 -8L4 0L-3 8',null,'#e1ffff',3);C.restore()
  }
  C.restore()
 }
 if(bubble){
  const {x,y}=bubble.position;
  const g=C.createRadialGradient(x-5,y-7,1,x,y,36);
  g.addColorStop(0,'#ffffff0d');g.addColorStop(.8,'#5fe9ff4f');g.addColorStop(1,'#c6fbffe6');
  dot(x,y,36,g);C.save();C.translate(x,y);
  facet('M-27 -12 Q-24 -24 -10 -27',null,'white',4);
  facet('M8 29 Q24 26 29 9',null,'#ffaaff',2);
  dot(0,-29,2,'white');C.restore()
 }
}
function lossBoundary(){
 const dir=mode===17?eng.gravity.x:0;
 const x=dir<0?W-58:58;
 return {dir,x}
}
function unsafe(j){
 if(j.age<=60||Math.hypot(j.vx,j.vy)>=.7)return false;
 const {dir,x}=lossBoundary();
 if(!dir)return j.top<LINE;
 return j.parts.some(p=>(x-p.position.x)*dir+p.circleRadius>0)
}
function lossLine(){
 const {dir,x}=lossBoundary(),c=over?'#ff8b95':'#beefff88',pad=L+insetAt(elapsed);
 C.save();C.setLineDash([4,6]);C.lineWidth=1.5;C.strokeStyle=c;C.beginPath();
 if(dir){C.moveTo(x,118);C.lineTo(x,FLOOR)}
 else{C.moveTo(pad,LINE);C.lineTo(W-pad,LINE)}
 C.stroke();C.setLineDash([]);
 for(const [a,b] of dir?[[x,119],[x,FLOOR-3]]:[[pad+4,LINE],[W-pad-4,LINE]])dot(a,b,3,c);
 C.restore()
}
function lossClock(){
 const {dir,x}=lossBoundary();
 const a=dir?x+21:W-L-insetAt(elapsed)-22,b=dir?132:LINE-15;
 const left=Math.max(0,150-over);
 box(a-19,b-10,38,20,10,over?'#ba3359':'#113769ce',over?'#ffbc99':'#96daff88');
 label((left/60).toFixed(1).replace('.',',')+'с',a,b,11)
}
