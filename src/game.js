const STEP=10000;
let nextClear,notice,noticeUntil;
let mixedShapes=false;
function randomShape(){
 if(inJungle())return Math.random()<.5?'circle':'square';
 if(!mixedShapes||mode)return 'circle';
 const u=Math.random();
 return u<.03?'star':u<.21?'triangle':u<.41?'square':'circle'
}
let sweep=null,finishing=false;
function clearSmall(){
 if(mode||score<nextClear)return;
 const limit=nextClear>=2*STEP?8:4;
 nextClear+=STEP;
 const queue=items.filter(j=>[2,4,8].includes(j.v)&&j.v<=limit);
 queue.forEach(sync);queue.sort((a,b)=>b.y-a.y||a.x-b.x);
 cancel();over=0;
 sweep={queue,points:0,index:0,next:t+.14,delay:cl(2.4/queue.length,.055,.15),prize:grantTool()};
 notice='Очистка · '+(limit===8?'2, 4, 8':'2, 4');noticeUntil=Infinity;
 rewards.celebrate(180,490,55,limit===8?3:2);fxSound('new_best')
}
// Hold the pile during the wave so queued blobs cannot merge or trigger a loss.
function advanceSweep(){
 const s=sweep;
 if(t<s.next)return;
 if(s.index===s.queue.length){
  notice=(s.points?'+'+s.points+' очков · ':'')+s.prize;
  noticeUntil=t+2.5;sweep=null;wakePile();dirty=true;return
 }
 const j=s.queue[s.index++];
 Composite.remove(eng.world,[...new Set([...j.parts,j.hub,...j.cons])]);
 j.gone=true;items=items.filter(a=>a!==j);
 score+=j.v;s.points+=j.v;hud();
 rewards.burst(j.x,j.y,j.r,pal(j.v).base);
 fx.push({k:1,x:j.x,y:j.y,l:1,txt:'+'+j.v,s:1.2});
 fxSound('bubble_pop_'+(1+s.index%3),.65,false,.85+Math.min(1,s.index*.085));
 s.next+=s.delay
}
// Normalized centers of the soft perimeter particles, in winding order.
function profile(shape,v){
 const ring=(n,r,start=0)=>Array.from({length:n},(_,i)=>{
  const a=start+2*Math.PI*i/n,d=typeof r==='function'?r(i):r;
  return [Math.cos(a)*d,Math.sin(a)*d]
 });
 if(shape==='star')return ring(10,i=>i%2?.39:.82,-Math.PI/2);
 if(shape==='square'||shape==='triangle'){
  const square=shape==='square',corners=ring(square?4:3,square?.78:.8,square?-Math.PI/4:-Math.PI/2);
  return corners.flatMap(([x,y],i)=>{
   const [u,w]=corners[(i+1)%corners.length];
   return [0,1/3,2/3].map(f=>[x+(u-x)*f,y+(w-y)*f])
  })
 }
 return ring(cl(Math.round(7+Math.log2(v)),3,14),.55)
}
const bead=shape=>shape==='circle'?.42:shape==='star'?.245:.29;
function J(x,y,v,pop,shape='circle'){
  return{shape,side:x<180?-1:1,id:++uid,v,r:rad(v),x,y,vx:0,vy:0,gv:0,top:y,sc:pop?.7:1,sv:0,gone:false,age:0,parts:[],hub:null,cons:[],h:null};
}
// Связанные частицы контура и упругое ядро не сталкиваются внутри одной фигуры.
function addBody(j,vx=0,vy=0,world=eng.world){
  if(j.hard){
   const p=Bodies.circle(j.x,j.y,j.r,{restitution:.52,friction:.08,frictionAir:.009,density:.0008},40);
   p.owner=j;j.hub=p;j.parts=[p];Body.setVelocity(p,{x:vx,y:vy});Composite.add(world,p);if(world===eng.world)items.push(j);return
  }
  const offsets=profile(j.shape,j.v),k=offsets.length,pr=j.r*bead(j.shape),g=-j.id;
  const o={restitution:.12+.005*j.r,friction:.025,frictionStatic:.02,frictionAir:.009,density:.0006,slop:.5};
  for(const [u,v] of offsets){const p=Bodies.circle(j.x+u*j.r,j.y+v*j.r,pr,o);
    p.collisionFilter.group=g;Body.setInertia(p,Infinity);Body.setVelocity(p,{x:vx,y:vy});p.owner=j;j.parts.push(p)}
  const h=Bodies.circle(j.x,j.y,j.r*.44,{...o,density:.00025});
  h.collisionFilter.group=g;h.owner=j;Body.setInertia(h,Infinity);Body.setVelocity(h,{x:vx,y:vy});j.hub=h;
  const C=(a,b)=>j.cons.push(Constraint.create({bodyA:a,bodyB:b,stiffness:.052+j.r*.00065,damping:.14}));
  for(let i=0;i<k;i++){C(j.parts[i],j.parts[(i+1)%k]);C(j.parts[i],h);if(j.shape!=='circle')C(j.parts[i],j.parts[(i+2)%k]);C(j.parts[i],j.parts[(i+Math.floor(k/2))%k])}
  j.spokes=j.cons.filter(c=>c.bodyB===h);
  j.pressure=0;
  j.compliance=cl((j.r-25)/24,0,1.8);
  for(const c of j.cons){c.rest=c.length;c.base=c.stiffness}
  if(world===eng.world)items.push(j);Composite.add(world,[...j.parts,h,...j.cons]);
}
// центр, скорость и верхняя точка тела — по частицам
function sync(j){
  let sx=0,sy=0,vx=0,vy=0,tp=1e9;const n=j.parts.length;
  for(const p of j.parts){sx+=p.position.x;sy+=p.position.y;vx+=p.velocity.x;vy+=p.velocity.y;tp=Math.min(tp,p.position.y-p.circleRadius)}
  j.x=sx/n;j.y=sy/n;j.vx=vx/n;j.vy=vy/n;j.top=tp;
}
function anim(j){j.sv+=(1-j.sc)*.2;j.sv*=.8;j.sc+=j.sv;j.age++} // sc-всплеск при слиянии (только визуальный)

// ---- мир ----
let resting=false,quiet=0;
function wakePile(){
 resting=false;quiet=0;
 for(const j of items)j.anchor=null
}
// Track net motion instead of contact velocities, which oscillate under load.
function settle(){
 if(resting)return;
 let active=false;
 for(const j of items){
  if(!j.anchor)j.anchor=[j.x,j.y];
  const d=Math.hypot(j.x-j.anchor[0],j.y-j.anchor[1]);
  if(j.age<24||d>1.5||Math.hypot(j.vx,j.vy)>1.15)active=true;
 }
 if(active){wakePile();return}
 if(++quiet>=32){
  resting=true;
  for(const j of items){
   j.vx=j.vy=j.wind=0;
   for(const p of [...j.parts,j.hub]){
    Body.setVelocity(p,{x:0,y:0});
    p.constraintImpulse.x=p.constraintImpulse.y=p.constraintImpulse.angle=0;
    p.positionImpulse.x=p.positionImpulse.y=0
   }
  }
 }
}
// Filter only the displayed surface. Fast throws still follow the simulation.
function smoothSkin(j){
 if(!j.skin)j.skin=j.parts.map(p=>({...p.position}));
 const moving=Math.hypot(j.vx,j.vy);
 for(let i=0;i<j.parts.length;i++){
  const p=j.parts[i].position,q=j.skin[i],u=p.x-q.x,v=p.y-q.y,d=Math.hypot(u,v);
  if(d<.32&&moving<.65)continue;
  const gain=cl(.14+Math.max(0,d-1.6)*.17+Math.max(0,moving-.7)*.22,.14,1);
  q.x+=gain*u;q.y+=gain*v
 }
}
let paused=false,drag=null,guide=[],power=0,dx=0,dy=1,shots=0,dirty=true;
function build(){
 const e=Engine.create({gravity:{y:mode===24?.18:mode===12?.04:mode===13?2.15:1},positionIterations:7,velocityIterations:6,constraintIterations:3});
 const o={isStatic:true,friction:0,frictionStatic:0,restitution:.18};
 Composite.add(e.world,[mode===15?Bodies.rectangle(171.12,ground(180)+28.655,viewWidth+100,60,{...o,angle:Math.atan(.31)}):Bodies.rectangle(W/2,floorY()+30,viewWidth,60,{...o,mat:true}),Bodies.rectangle(L-20,H/2,40,H*2,o),Bodies.rectangle(W-L+20,H/2,40,H*2,o)]);
 if(mode===16)Composite.add(e.world,Bodies.rectangle(180,H/2,10,H*2,o));
 if(mode===17)switchGravity(e,shots+1);
 if(mode===2)for(const [x,y,w,h] of ledges)Composite.add(e.world,Bodies.rectangle(x+w/2,y+h/2,w,h,o));
 if(mode===7){
 const a=eng?.rotor?.[0].angle||0;
 e.rotor=[0,Math.PI/2].map(b=>Bodies.rectangle(180,420,230,24,{...o,angle:a+b,chamfer:{radius:8}}));
 Composite.add(e.world,e.rotor)
 }
 installMotion(e,o);if([5,11,12,16,17,21,23,24,27].includes(mode))Composite.add(e.world,Bodies.rectangle(180,45,viewWidth,60,o));
 return e
}
function reset(){
 mixedShapes=mode===0&&Math.random()<.25;
 sweep=null;finishing=false;rewards.reset();nextClear=STEP;noticeUntil=0;nj=null;elapsed=0;bubble=null;nextBubble=7+Math.random()*2;bonus=false;shots=0;rightNext=rv();wildNext=false;twin=null;impactTime=-10;won=false;fanAt=1000;gust=0;nextHard=mode===4;recorded=false;warning=-10;
 eng=null;eng=build();items=[];wakePile();mq=[];fx=[];score=shots=combo=over=cool=shake=0;lastM=-9;dead=paused=false;px=180;cancel();
 Events.on(eng,'collisionStart',e=>{for(const p of e.pairs){touch(p);landSfx(p)}});
 Events.on(eng,'collisionActive',e=>{for(const p of e.pairs)touch(p)});
 seedChallenge();Events.on(eng,'collisionStart',spring);
 for(const [x,v] of [9,10,14,25].includes(mode)?[]:mode===16?[[55,4],[130,8],[230,2],[305,16]]:mode===8?row():mode===3?[[180,2048]]:[[45,4],[97,2],[156,8],[232,16],[300,4]]){
 const j=J(x,ground(x)-rad(v),v,false,randomShape());addBody(j)}
 if(mode===25)resting=true;nextV=mode===9?1:mode===22?rv():2;spawn();soundScene();$('over').style.display='none'
}
function hud(){if(score>best){recorded=true;best=score;try{localStorage.setItem('jbest',best)}catch{}}}
function show(end){$('prize').textContent='';
 $('advance').hidden=true;
 $('over').dataset.state=end?(won?'win':'loss'):'pause';
 cancel();dead=end;paused=!end;soundScene();
 $('fs').textContent=score;$('record').textContent=best;
 document.querySelector('h2').textContent=end?'Банка полна!':'Пауза';
 $('over').style.display='flex';$('resume').style.display=end?'none':'grid';
 $('rb').classList.toggle('primary',end);if(end){if(won)fxSound('new_best');else sfxOver()}
}
$('pause').onclick=()=>{audioInit();fxSound('ui_pause');show(false)};
$('resume').onclick=()=>{audioInit();fxSound('ui_resume');paused=false;soundScene();$('over').style.display='none'};
$('rb').onclick=()=>{audioInit();fxSound('ui_restart');reset()};
document.addEventListener('click',e=>{if(e.target.closest('button'))fxSound('ui_click',.22)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!dead&&!screenMode)show(false)});
function touch(p){contact(p);if(mode===20)sticky(p);
  const a=p.bodyA.owner,b=p.bodyB.owner;
  if(a&&b&&!a.gray&&!b.gray&&!a.ice&&!b.ice&&!(a.splitFrom&&a.splitFrom===b.splitFrom&&Math.min(a.age,b.age)<110)&&a!==b&&(mode!==16||a.side===b.side)&&(a.v===b.v||a.wild||b.wild)&&Math.max(a.v,b.v)<16384&&!a.gone&&!b.gone&&a.age>1&&b.age>1){a.gone=b.gone=true;mq.push([a,b])}
}
function doMerges(){
  for(const [a,b] of mq){
    sync(a);sync(b);
    const ma=a.r*a.r,mb=b.r*b.r,m=ma+mb,x=(a.x*ma+b.x*mb)/m,y=(a.y*ma+b.y*mb)/m,v=(a.wild?b.v:a.v)*2;
    const vx=(a.vx*ma+b.vx*mb)/m,vy=(a.vy*ma+b.vy*mb)/m-.8;  // средневзвешенная скорость, лёгкий подброс вверх
    Composite.remove(eng.world,[...a.parts,a.hub,...a.cons,...b.parts,b.hub,...b.cons]); // убираем частицы и связи обоих тел
    const n=J(x,y,v,true,randomShape());n.hard=mode===4&&Math.random()<.42;n.sc=.5;n.sv=0;addBody(n,vx,vy);   // всплеск при слиянии
    thaw(n);score+=v;hud();
    const P=pal(mode===18?'red':v);
    combo=t-lastM<1.6?combo+1:1;lastM=t;                      // [эффекты] комбо: слияния подряд за 1.6 с
    sfxMerge(v,combo);rewards.merge(x,y,n.r,v,combo);
    fx.push({k:2,x,y,l:1,r:n.r,c:P.base});
    for(let k=0,N=12+Math.min(combo*3,12);k<N;k++){const an=Math.random()*6.28,sp=1+Math.random()*2.6;
      fx.push({k:0,x:x+Math.cos(an)*n.r*.6,y:y+Math.sin(an)*n.r*.6,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp-1.2,l:1,r:2+Math.random()*3.2,c:P.base})}
    fx.push({k:1,x,y:y-n.r,l:1,txt:'+'+v,s:1+Math.min(combo-1,4)*.15});
    if(combo>1)fx.push({k:1,x,y:y-n.r-22,l:1,txt:'комбо x'+combo,s:.8,c:P.base});
    if(combo===1&&v<256)try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}
  }
  mq=[];
}
// [физика] падающее и «следующее» — без физики (J без частиц); физическое тело создаётся только в drop()
function spawn(){if(shots)fxSound('spawn',.55);
 wv=mode===6?(Math.random()<.5?-1:1)*(10+Math.floor(Math.random()*6)):0;
 pj=J(mode===16?94.5:180,TOP,nextV,false,nj?.shape??randomShape());
 if(mode===16){twin=J(265.5,TOP,rightNext);rightNext=rv();previewB=J(322,106,rightNext)}
 pj.masked=mode===22;if(pj.masked)pj.r=31;bonus=mode===26&&Math.random()<.5;
 if(mode===26)twin=bonus?J(270,TOP,rv()):null;
 if(bonus)pj.x=105;
 pj.wild=wildNext;wildNext=mode===19&&(shots===0||Math.random()<.14);
 pj.hard=nextHard;nextHard=mode===4&&Math.random()<.33;
 
 nextV=mode===9?(Math.random()<.9?1:2):mode===1?(shots===0?4:[4,8,16,32,32,64][Math.floor(Math.random()*6)]):rv();nj=J(mode===16?296:314,106,nextV,false,randomShape());nj.wild=wildNext;nj.masked=mode===22;nj.hard=nextHard;dirty=true
}
function launch(world,pj){
 const j=J(pj.x,TOP,pj.v,false,pj.shape);j.wild=pj.wild;j.wind=wv;j.hard=pj.hard;
 addBody(j,dx*power*11,dy*power*11+(mode===17?2:0),world);return j
}
function blow(j){
 if(!j.wind)return;
 const force=j.wind*.000055*(1.17-j.r*.007);
 for(const p of j.parts){
 const x=p.position.x,dist=j.wind>0?W-L-x:x-L;
 Body.applyForce(p,p.position,{x:p.mass*force*cl((dist-p.circleRadius)/32,0,1),y:0})
 }
}
function contact(pair){
 const a=pair.bodyA,b=pair.bodyB;
 if(a.owner&&b.owner||a.position.y>floorY()||b.position.y>floorY()){
 if(a.owner)a.owner.wind=0;if(b.owner)b.owner.wind=0;return true
 }
}
// Прогноз выполняется в отдельной банке с теми же стенами и шагом времени.
function predict(pj){
 const sim=build(),j=launch(sim.world,pj),points=[];
 let stop=false;
 Events.on(sim,'collisionStart',e=>{for(const p of e.pairs)if(contact(p)||(mode===20&&sticky(p)))stop=true});
 for(let i=0;i<(mode===12?950:350)&&!stop;i++){
 motion(sim,elapsed+(i+1)/120);rotateCross(sim);blow(j);Engine.update(sim,1000/120);
 if(i%2===0||stop){sync(j);points.push([j.x,j.y])}
 }
 Engine.clear(sim);return points
}
function cancel(){JellyAudio.stretchRelease();cut=null;tool=-1;stopPull();drag=null;aim=false;power=dx=0;dy=1;dirty=true}
function pos(e){const r=cv.getBoundingClientRect();return [(e.clientX-r.left)/S-extra,(e.clientY-r.top)/S]}
function move(e){if(cut?.id===e.pointerId){[cut.u,cut.v]=pos(e);return}
 if(!drag||drag.id!==e.pointerId)return;
 const [x,y]=pos(e),u=x-drag.x,v=Math.max(0,y-drag.y),d=Math.hypot(u,v);
 power=cl((d-5)/115,0,1);
 const edge=(u<0?pj.x:W-pj.x)-L,limit=Math.min(1.29,Math.asin(Math.min(1,edge/(pj.r+25+power*72))));
 const angle=cl(Math.atan2(u,v),-limit,limit);
 dx=Math.sin(angle);dy=Math.cos(angle);dirty=true;
 const level=Math.floor(power*4);
 if(mode%2===0&&AC){
  if(power>.05){JellyAudio.stretchStart();JellyAudio.stretchSet(power)}else JellyAudio.stretchRelease()
 }else{
 if(level>drag.level)fxSound('stretch_'+level);
 if(power>.05){if(!pull)pull=fxSound('stretch_loop',.6,true);if(pull)pull.playbackRate.setTargetAtTime(.8+.7*power,AC.currentTime,.03)}else stopPull();}
 drag.level=level
}
cv.onpointerdown=e=>{
 if(sweep||finishing||screenMode||cut||dead||paused||drag||e.button!==0)return;
 audioInit();const [x,y]=pos(e);if(beginTool(e,x,y)||!pj)return;
 if(items.some(j=>Math.hypot(j.x-x,j.y-y)<j.r))layer('squish',4);else layer('smack',6);drag={id:e.pointerId,x,y,level:0};aim=true;cv.setPointerCapture(e.pointerId);
 if(mode!==16){
  const bound=L+insetAt(elapsed)+pj.r+3;
  pj.x=cl(x,bound,W-bound);
  if(bonus)twin.x=pj.x<180?W-L-twin.r-5:L+twin.r+5
 }
 dirty=true
};
cv.onpointermove=move;
cv.onpointerup=e=>{if(cut?.id===e.pointerId){finishTool(e);return}
 if(!drag||drag.id!==e.pointerId)return;
 move(e);wakePile();if(mode===17){switchGravity(eng,shots+1);if((shots+1)%5===0)over=0}
 launch(eng.world,pj);if(twin)launch(eng.world,twin);shots++;if(mode%2||power<=.05)fxSound('release_'+(power<.3?'soft':power<.7?'mid':'hard'));
 fx.push({k:2,x:pj.x,y:TOP,r:pj.r,c:'#afffff',l:1});
 pj=null;cool=34;cancel()
};
cv.onlostpointercapture=cv.onpointercancel=e=>{if(cut?.id===e.pointerId||drag?.id===e.pointerId)cancel()};
cv.oncontextmenu=e=>e.preventDefault();
// A merge or split can create a small body entirely inside a larger one.
// Move the whole particle mesh together, preserving its velocity and shape.
function releaseTrapped(){
 for(const j of items)sync(j);
 for(const small of items){
  if(small.ice||small.stuck)continue;
  for(const big of items){
   if(small.r>=big.r*.82||mode===16&&small.side!==big.side)continue;
   const dx=small.x-big.x,dy=small.y-big.y;
   if(dx*dx+dy*dy>=(big.r*.61)**2)continue;
   const start=dx||dy?Math.atan2(dy,dx):-Math.PI/2;
   let best=Infinity,dest;
   for(let i=0;i<24;i++){
    const a=start+Math.ceil(i/2)*(i%2?-1:1)*Math.PI/12;
    const d=big.r+small.r,x=big.x+Math.cos(a)*d,y=big.y+Math.sin(a)*d;
    const r=small.r,edge=L+insetAt(elapsed)+r;
    if(x<edge||x>W-edge||y<75+r||y>ground(x)-r)continue;
    if(mode===16&&(x-180)*small.side<5+r)continue;
    let cost=i*.2;
    for(const other of items)if(other!==big&&other!==small)
     cost+=Math.max(0,other.r+r-Math.hypot(x-other.x,y-other.y));
    for(const wall of eng.world.bodies)if(wall.isStatic&&!wall.owner){
     const {min,max}=wall.bounds;
     if(x+r>min.x&&x-r<max.x&&y+r>min.y&&y-r<max.y)cost+=100
    }
    if(cost<best){best=cost;dest={x,y}}
    if(cost===0)break
   }
   if(!dest)continue;
   const delta={x:dest.x-small.x,y:dest.y-small.y};
   for(const p of new Set([...small.parts,small.hub]))Body.translate(p,delta);
   small.skin=small.textPose=null;sync(small);
   break
  }
 }
}
// Compressed spokes push the free rim outwards. Keep the hub solid and
// relax the mesh back to its original shape when the load is removed.
function softenPile(){
 for(const j of items){
  if(j.hard||j.ice||j.stuck||j.age<6)continue;
  const {x,y}=j.hub.position;
  let squeeze=0;
  for(const c of j.spokes){
   const p=c.bodyA.position;
   squeeze+=Math.max(0,c.rest-Math.hypot(p.x-x,p.y-y))
  }
  const strain=cl(squeeze/(j.r*j.spokes.length),0,.1);
  const target=Math.min(.32,strain*3.2);
  j.pressure+=(target-j.pressure)*.12;
  for(const c of j.cons){
   c.length=c.rest*(1+j.pressure*(c.bodyB===j.hub?1:.48));
   c.stiffness=c.base/(1+12*j.pressure+j.compliance)
  }
 }
}
function tick(){
 t+=1/60;
 if(finishing){if(!rewards.active())win();else ageEffects();return}
 if(sweep){advanceSweep();ageEffects();return}
 updateMotion();
 if(!resting)for(let s=0;s<2;s++){
 releaseTrapped();
 if(!s)softenPile();
 for(const j of items)blow(j);
 motion(eng,elapsed-(1-s)/120);rotateCross(eng);Engine.update(eng,1000/120);bounce();if(mode===20)glue();if(mode===16)items.forEach(keepSide);doMerges();items=items.filter(j=>!j.gone)
 }
 clearSmall();
 let danger=false;
 for(const j of items){if(!resting)sync(j);anim(j);smoothSkin(j);if(unsafe(j))danger=true}
 if(mode&&score>=goal(mode)){if(rewards.active()){cancel();finishing=true}else win();return}
 spin+=(gust?.44:.044);if(gust&&!--gust&&fanLevel())JellyAudio.fanSpeed(.1);
 if(mode===11&&score>=fanAt&&!gust)pulse();
 if(fanLevel()&&score>=fanAt&&!gust)fan();
 if(!movingLevel())settle();else if(Math.floor(t*60)%5===0)dirty=true;
 over=danger?over+1:Math.max(0,over-3);
 if(over>5&&t-warning>1.5){warning=t;fxSound('danger')}if(over>=150)show(true);
 if(cool>0&&!--cool)spawn();
 ageEffects()
}
function ageEffects(){
 for(const p of fx){p.l-=p.k===1?.018:p.k===2?.045:.03;if(p.k===0){p.x+=p.vx;p.y+=p.vy;p.vy+=.12;p.vx*=.98}else if(p.k===1)p.y-=.7}
 fx=fx.filter(p=>p.l>0)
}
let prev=0,acc=0;
function loop(now){
 requestAnimationFrame(loop);
 acc+=Math.min(66,now-prev);prev=now;
 if(screenMode){t+=acc/1000;acc=0;scenery();return}if(dead||paused){acc=0;return}
 while(!dead&&acc>=1000/60){tick();acc-=1000/60}
 render()
}
function hull(P){
  P.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lo=[];for(const p of P){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
  const up=[];for(let i=P.length-1;i>=0;i--){const p=P[i];while(up.length>=2&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
  up.pop();lo.pop();return lo.concat(up);
}
// контур тела: по 8 точек на окружности каждой частицы → оболочка → sc-масштаб → pad (метаболы)
// у «призрака» (без частиц) — круг с лёгкой волной и растяжением по горизонтали от скорости прицела
function outline(j,k=1,pad=1.5){
  if(j.hard)return Array.from({length:48},(_,i)=>[j.x+j.r*k*Math.cos(i*Math.PI/24),j.y+j.r*k*Math.sin(i*Math.PI/24)]);
  let h,cx,cy;
  if(j.shape!=='circle'){
    cx=j.x;cy=j.y;
    const points=j.skin|| (j.hub?j.parts.map(p=>p.position):
      profile(j.shape,j.v).map(([u,v])=>({x:cx+u*j.r*k,y:cy+v*j.r*k})));
    const rr=j.r*k*bead(j.shape);
    if(j.shape==='star'){
      h=[];
      points.forEach(({x,y},i)=>{
        const a=Math.atan2(y-cy,x-cx);
        for(const offset of (i%2?[0]:[-.92,0,.92])){
          h.push([x+rr*Math.cos(a+offset),y+rr*Math.sin(a+offset)])
        }
      })
    }else{
      h=hull(points.flatMap(({x,y})=>Array.from({length:12},(_,i)=>
        [x+rr*Math.cos(i*Math.PI/6),y+rr*Math.sin(i*Math.PI/6)])))
    }
  }else if(j.hub){
    const P=[];for(const p of (j.skin||j.parts.map(q=>q.position))){const rr=j.parts[0].circleRadius;for(let m=0;m<8;m++){const a=m*Math.PI/4;P.push([p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr])}}
    h=hull(P);cx=j.x;cy=j.y;
  }else{
    const r=j.r*k,s=cl(Math.abs(j.gv)*.03,0,.2);h=[];cx=j.x;cy=j.y;
    for(let i=0;i<24;i++){const a=i/24*Math.PI*2,q=r*(1+.045*Math.sin(3*a+t*5));h.push([cx+Math.cos(a)*q*(1+s),cy+Math.sin(a)*q*(1-s*.6)])}
  }
  return h.map(([x,y])=>{const dx=(x-cx)*j.sc,dy=(y-cy)*j.sc,m=Math.hypot(dx,dy)||1;return[cx+dx+dx/m*pad,cy+dy+dy/m*pad]});
}
// сглаживание: quadraticCurveTo через середины рёбер оболочки
function path(h){
  const n=h.length;ctx.beginPath();ctx.moveTo((h[n-1][0]+h[0][0])/2,(h[n-1][1]+h[0][1])/2);
  for(let i=0;i<n;i++){const q=h[(i+1)%n];ctx.quadraticCurveTo(h[i][0],h[i][1],(h[i][0]+q[0])/2,(h[i][1]+q[1])/2)}
  ctx.closePath();
}
const C=ctx;
function box(x,y,w,h,r,c,line){
 C.beginPath();C.roundRect(x,y,w,h,r);C.fillStyle=c;C.fill();if(line){C.lineWidth=1.5;C.strokeStyle=line;C.stroke()}
}
function dot(x,y,r,c){C.beginPath();C.arc(x,y,r,0,7);C.fillStyle=c;C.fill()}
function label(s,x,y,size,c='#fff',align='center',weight=700){
 C.font=weight+' '+size+'px Fredoka,Nunito,system-ui';C.textAlign=align;C.textBaseline='middle';C.fillStyle=c;C.fillText(s,x,y)
}
function grad(y,h,...colors){const g=C.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function star(x,y,r,c,n=4){
 C.beginPath();for(let i=0;i<2*n;i++){let a=Math.PI*i/n-Math.PI/2,d=i%2?r*(n===4?.32:.56):r;C.lineTo(x+d*Math.cos(a),y+d*Math.sin(a))}C.closePath();C.fillStyle=c;C.fill()
}
function draw(j,k=1){
 const h=outline(j,k,k===1?1.2:0),P=j.masked?{lo:'#485175',base:'#121426',hi:'#040717',tx:'#fff'}:pal(j.gray?0:mode===18&&!screenMode?'red':j.v);
 let left=Infinity,right=-Infinity,top=Infinity,bot=-Infinity;
 for(const [x,y] of h){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bot=Math.max(bot,y)}
 const w=right-left,b=bot-top,x=(left+right)/2,y=(top+bot)/2;
 C.save();path(h);
 C.fillStyle=j.wild?grad(top,b,'#ff838a','#ffca45','#eeff71','#66ffbe','#53d2ff','#bb79ff','#ff75bc'):grad(top,b,P.lo,P.base,P.base,P.hi);C.fill();
 C.strokeStyle=P.hi;C.lineWidth=2;C.stroke();C.clip();
 if(j.hard){C.strokeStyle='#32547d';C.lineWidth=9*k;C.stroke()} C.strokeStyle='#ffffff65';C.lineWidth=4;C.stroke();
 C.beginPath();C.ellipse(x-w*.208,y-b*.307,w*.105,b*.046,-.46,0,7);C.fillStyle='#fffe';C.fill();
 dot(x-w*.039,y-b*.36,w*.025,'#ffffffe0');
 C.beginPath();C.ellipse(x+w*.21,y+b*.31,w*.12,b*.035,-.55,0,7);C.fillStyle='#ffffff59';C.fill();
 // Подбираем размер надписи внутри контура, учитывая сжатие по обеим осям.
 if(j.wild){star(x,y,w*.31,'#633693');star(x,y,w*.24,'white');C.restore();return}
 if(j.gray){C.restore();return}
 const str=j.masked?'?':String(j.v);C.font='600 40px Fredoka,Nunito,sans-serif';C.textBaseline='alphabetic';const m=C.measureText(str);
 let sx=Math.min(w*.74/m.width,Math.sqrt(w*b)*.54/40),sy=Math.min(b*.54/40,sx*1.14);
 sx=Math.min(sx,sy*1.16);
 const cy=y+b*.038;path(h);
 for(let i=0;i<9;i++){
 const a=m.width*sx*.52,d=sy*16;
 if([-a,a].every(u=>[-d,d].every(v=>C.isPointInPath((x+u+extra)*cv.width/viewWidth,(cy+v)*cv.height/H))))break;
 sx*=.92;sy*=.92
 }
 if(j.hub){
  if(!j.textPose)j.textPose={x,y:cy,sx,sy};
  const q=j.textPose,d=Math.hypot(x-q.x,cy-q.y);
  if(d>.45){const f=cl(.22+(d-1)*.26,.22,1);q.x+=(x-q.x)*f;q.y+=(cy-q.y)*f}
  for(const k of ['sx','sy']){
   const diff=(k==='sx'?sx:sy)-q[k];
   if(Math.abs(diff)>.009)q[k]+=diff*(diff<-.08?.8:.21)
  }
  C.translate(q.x,q.y);C.scale(q.sx,q.sy)
 }else{C.translate(x,cy);C.scale(sx,sy)}C.textAlign='center';C.textBaseline='alphabetic';
 const offset=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
 C.fillStyle='#ffffff68';C.fillText(str,0,offset+2);C.fillStyle=P.tx;C.fillText(str,0,offset);C.restore()
}
const bubbles=Array.from({length:28},(_,i)=>[22+(i*137)%314,i*193%590,1+i%6,4+i%9]);
function sea(){
 const top=screenMode?65:81,depth=screenMode==='map'?632:666-top,forest=inJungle();
 box(L-1.25,top,W-2*L+2.5,depth,28,forest?grad(top,depth,'#328d6c','#1c6954','#114539','#092d29'):grad(top,depth,'#338bc1','#245ca4','#243c87','#191f62'),forest?'#a8e4a0':'#a3efffbb');
 C.save();C.clip();
 if(forest){
  const width=W-2*L+2.5;
  jellyImage('rainforest',L-1.25,top,width,depth);
  C.fillStyle=grad(top,depth,'#022c3a91','#053d3859','#00212377');
  C.fillRect(L-1.25,top,width,depth);
  lossLine();C.restore();return
 }
 C.fillStyle=grad(65,410,'#b3ffff21','#b3ffff00');
 for(let i=0;i<5;i++){let x=i*93;C.beginPath();C.moveTo(x,65);C.lineTo(x+20+i*9,65);C.lineTo(x-72,490);C.lineTo(x-158,490);C.fill()}
 for(const [x,y,r,s] of bubbles){
 let a=x+Math.sin(t*.6+y)*6,b=654-((y+t*s)%590);
 dot(a,b,r,'#c9ffff0b');C.strokeStyle='#afffff26';C.lineWidth=.9;C.stroke();dot(a-r*.3,b-r*.5,r*.2,'#eeffff4d')
 }
 for(let i=0;i<12;i++)star(32+i*97%295,213+i*107%337,2.7+Math.sin(t*2+i),'#b2f6ff77');
 for(let side=0;side<2;side++){
 C.save();if(side){C.translate(W,0);C.scale(-1,1)}
 for(let i=0;i<13;i++){
 let x=L+5+i*14,b=top-2+depth,h=(1-i/15)*(86+53*Math.sin(i*8+side)),u=17*Math.cos(i)+Math.sin(t+i)*4;
 C.fillStyle=i%2?'#4374be44':'#439ecd33';C.beginPath();C.moveTo(x-11,b);C.bezierCurveTo(x-24,b-h*.7,x+u+18,b-h*.6,x+u,b-h);C.bezierCurveTo(x+u+35,b-h*.64,x-1,b-h*.6,x+10,b);C.fill()
 }
 C.restore()
 }
 C.strokeStyle='#ffffff25';C.lineWidth=3;C.lineCap='round';C.beginPath();C.moveTo(L+6,111);C.lineTo(L+6,152);C.moveTo(L+6,161);C.lineTo(L+6,166);C.stroke();
 if(screenMode){C.restore();return} lossLine();
 C.restore();
}
function panel(){
 if(!jellyImage('star',9,15,32,32))goldStar(25,31,15);
 label('СЧЁТ',46,20,10,'#abe3ff','left');label(score,45,40,score>99999?16:21,'white','left');
 if(!jellyImage('cup',113,13,35,35))cup(130,31);
 label(mode?'ЦЕЛЬ':'РЕКОРД',152,20,10,'#abe3ff','left');label(mode?targetText(mode):best,151,40,best>99999?16:21,'white','left');
 if(!mode){
  const progress=1-(nextClear-score)/STEP;
  jellyBar(20,54,320,18,progress);
 }
 if(wv){C.save();C.translate(0,55);box(25,75,97,28,14,'#112d646e');label('ВЕТЕР',51,89,10,'#c1f3ff');
 label(!wv?'–':wv>0?'→':'←',85,88,19,'#fff');label(Math.abs(wv),108,89,15);C.restore()}
 if(!jellyImage('next',234,90,104,33))box(238,92,97,28,14,'#112d646e');label('ДАЛЕЕ',mode===16?261:269,106,mode===16?8:10,'#c1f3ff');draw(nj,12/nj.r);if(mode===16)draw(previewB,11/previewB.r);
 if(tool>=0)label(tool?'Удар по области · выбери точку':'Проведи линию через блобы',180,686,14);
 else if(aim){
 jellyBar(61,678,188,15,power,'power');
 label(Math.round(power*100)+'%',278,686,14)
 }else if(over)label(lossBoundary().dir?'Освободи место за линией!':'Освободи место над линией!',180,686,13,'#ffafb8');
 else if(!mode&&t<noticeUntil)label(notice,180,686,14,'#89ffde');
 else if(!mode&&shots)label('До чистки и бонуса · '+(nextClear-score),180,686,13);
 else if(mode===16)label('Один жест — два броска',180,686,13);
 else if(mode===17){
 const arrow=n=>['↓','←','→'][Math.floor(n/5)%3];
 label('Гравитация '+arrow(shots)+'   ·   Через '+(5-shots%5)+' броск'+(['','', 'а','а','а','ов'][5-shots%5])+' '+arrow(shots+5),180,686,13)
 }
 else if(mode===11)label('До подброса · '+Math.max(0,fanAt-score),180,686,13);
 else if(fanLevel())label('До порыва · '+Math.max(0,fanAt-score),180,687,13);else label(shots?'Касание — сброс   ·   Потяни — бросок':'Тяни в сторону броска и отпусти',180,686,13,'#ccedff','center',650)
}
function trajectory(pj,guide){
 let last=pj,dist=0,end=last;
 for(const [x,y] of guide){
 if(items.some(a=>Math.hypot(x-a.x,y-a.y)<a.r+pj.r-1))break;
 const step=Math.hypot(x-last.x,y-last.y);
 if(dist+step>=13){const k=(13-dist)/step;dot(last.x+(x-last.x)*k,last.y+(y-last.y)*k,aim?2.45:1.9,aim?'#ffffffea':'#e2ffff8c');dist-=13}
 dist+=step;last=end={x,y};
 }
 if(end!==pj){dot(end.x,end.y,6,'#ffffff30');C.strokeStyle='#ffffffaa';C.lineWidth=1.5;C.stroke()}
 if(aim&&power>0){
 C.save();C.translate(pj.x,pj.y);C.rotate(Math.atan2(dy,dx));
 const len=pj.r+25+power*72;
 C.beginPath();C.moveTo(0,-4);for(const [x,y] of [[len-16,-4],[len-16,-11],[len,0],[len-16,11],[len-16,4],[0,4]])C.lineTo(x,y);
 C.closePath();C.lineJoin='round';C.lineWidth=4;C.strokeStyle='#124c82';C.stroke();C.fillStyle=power>.95?'#ffde72':'#8dffeb';C.fill();C.restore()
 }
}
function render(){
 beginFrame();
 sea();panel();if(mode){label(inJungle()?'Ур. '+(mode-places.length):'Ур. '+mode,180,106,13);jellyBar(20,54,320,18,score/goal(mode))}
 if(pj&&!dead&&tool<0){if(dirty){guide=predict(pj);if(twin)secondGuide=predict(twin);dirty=false}trajectory(pj,guide);draw(pj);if(twin){trajectory(twin,secondGuide);draw(twin)}}
 C.save();C.beginPath();C.roundRect(L-1,82,W-2*L+2,582,26);C.clip();

 terrain();motionArt();decor();rewards.field();for(const j of items){draw(j);if(j.ice)ice(j)}C.restore();if(tool<0)tutorial();buttons();lossClock();
  // капли и очки
  for(const p of fx){
    ctx.globalAlpha=Math.max(0,p.l);
    if(p.k===1){ctx.fillStyle=p.c||'#fff';ctx.font='700 '+18*(p.s||1)+'px Fredoka,Nunito,system-ui';ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillText(p.txt,p.x,p.y)}
    else if(p.k===2){ctx.strokeStyle=p.c;ctx.lineWidth=4*p.l;ctx.beginPath();ctx.arc(p.x,p.y,p.r*(1+(1-p.l)*1.2),0,7);ctx.stroke()}
    else{ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,p.r*p.l+.5,0,7);ctx.fill()}
  }
  ctx.globalAlpha=1;rewards.overlay();
}

page('home');requestAnimationFrame(loop);

