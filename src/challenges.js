function ground(x){return mode===15?FLOOR-.31*(W-L-x):floorY()}
function seedChallenge(){
 if(mode===25){
  let y=FLOOR;
  for(let v=256;v>=2;v/=2){const r=rad(v);addBody(J(180,y-r,v));y-=2*r}
 }
 if(mode===10)for(const [x,y,v] of [[76,598,128],[205,598,128],[301,530,64],[48,455,8],[143,465,4],[223,470,2]]){
  const j=J(x,y,v);j.gray=true;addBody(j)
 }
 if(mode===14)for(const [x,y,v] of [[66,500,8],[180,470,16],[288,537,4],[84,333,64],[265,316,128]]){
  const j=J(x,y,v);j.ice=true;addBody(j);
  for(const p of [...j.parts,j.hub])Body.setStatic(p,true)
 }
}
function thaw(n){
 for(const j of items)if(j.ice&&Math.hypot(j.x-n.x,j.y-n.y)<j.r+n.r+50){
  for(const p of [...j.parts,j.hub])Body.setStatic(p,false);
  j.ice=false;if(AC)JellyAudio.ice();fx.push({k:2,x:j.x,y:j.y,l:1,r:j.r,c:'#9effff'})
 }
}
function terrain(){
 if(mode===16)box(175,115,10,FLOOR-115,5,metal(175,10,'#2472aa','#beffff','#48c6db','#135091'));
 if(mode===20)for(const x of [14,346]){
  box(x-4,LINE,8,FLOOR-LINE,4,'#a5e942');
  for(let i=0;i<19;i++){const y=LINE+9+i*24;dot(x,y,5+2*Math.sin(i*8+t), '#a5e942');dot(x,y-2,2,'#eeffc7')}
 }
 if(mode===15){
 C.beginPath();C.moveTo(L,ground(L));C.lineTo(W-L,FLOOR);C.lineTo(L,FLOOR);C.closePath();
 C.fillStyle=grad(ground(L),105,'#77e4df','#324d96');C.fill();C.strokeStyle='#bdffff';C.lineWidth=3;C.stroke()
 }
 if(mode===11)trampoline()
}
// Apply one impulse per impact, not one per perimeter particle.
function spring(e){
 if(mode!==11)return;
 for(const p of e.pairs){
  const a=p.bodyA,b=p.bodyB,j=a.mat?b.owner:b.mat?a.owner:null;
  if(!j||j.vy<2||t-(j.lastJump??-1)<.25)continue;
  impactX=j.x;impactTime=t;j.lastJump=t;const speed=Math.min(19,j.vy*.94,j.previousBounce==null?Infinity:j.previousBounce*.84);
  j.previousBounce=speed;j.jump=speed>1.3?-speed:0
 }
}
function bounce(){
 for(const j of items)if(j.jump){
  for(const p of [...j.parts,j.hub])Body.setVelocity(p,{x:p.velocity.x,y:j.jump});
  if(AC)JellyAudio.trampoline(1.2+Math.max(-.55,j.jump*.03));j.jump=0
 }
}

let twin,previewB,rightNext,secondGuide=[],wildNext=false;
function gravityFor(n){
 const d=Math.floor(n/5)%3;
 return {x:[0,-1,1][d],y:d?0:1}
}
function switchGravity(world,n){
 Object.assign(world.gravity,gravityFor(n))
}
function pulse(){
 fanAt+=1000;gust=45;wakePile();impactX=180;impactTime=t;
 for(const j of items){
  j.previousBounce=null;const v=Math.min(17,Math.sqrt(Math.max(0,j.y-205)*.68));
  if(!v)continue;
  for(const p of [...j.parts,j.hub])Body.setVelocity(p,{x:p.velocity.x*.6,y:-v})
 }
 if(AC)JellyAudio.trampoline(.78)
}
function sticky(pair){
 const {bodyA:a,bodyB:b}=pair;
 const wall=a.isStatic&&!a.owner?a:b.isStatic&&!b.owner?b:null;
 const j=a.owner||b.owner;
 if(!wall||!j||j.stuck||wall.position.x>=0&&wall.position.x<=W)return false;
 const hit=a.owner?a:b;
 if(hit.position.y<LINE)return false;
 j.glue=true;return true
}
function glue(){
 for(const j of items)if(j.glue&&!j.gone){
  j.glue=false;j.stuck=true;
  for(const p of [...j.parts,j.hub]){Body.setVelocity(p,{x:0,y:0});Body.setStatic(p,true)}
  if(AC)JellyAudio.stick()
 }
}
function keepSide(j){
 for(const p of [...j.parts,j.hub]){
  const edge=j.side<0?175-p.circleRadius:185+p.circleRadius;
  if((p.position.x-edge)*j.side<0){
   Body.setPosition(p,{x:edge,y:p.position.y});
   Body.setVelocity(p,{x:j.side*Math.abs(p.velocity.x)*.3,y:p.velocity.y})
  }
 }
}
