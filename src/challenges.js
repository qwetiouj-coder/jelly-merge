function ground(x){return mode===15?FLOOR-.31*(W-L-x):floorY()}
function seedChallenge(){
 if(mode===10)for(const [x,y,v] of [[76,598,128],[205,598,128],[301,530,64],[48,455,8],[143,465,4],[223,470,2]]){
  const j=J(x,y,v);j.gray=true;addBody(j)
 }
 if(mode===14)for(const [x,y,v] of [[73,513,8],[185,427,16],[288,550,4]]){
  const j=J(x,y,v);j.ice=true;addBody(j);
  for(const p of [...j.parts,j.hub])Body.setStatic(p,true)
 }
}
function thaw(n){
 for(const j of items)if(j.ice&&Math.hypot(j.x-n.x,j.y-n.y)<j.r+n.r+50){
  for(const p of [...j.parts,j.hub])Body.setStatic(p,false);
  j.ice=false;fxSound('bubble_pop_2');fx.push({k:2,x:j.x,y:j.y,l:1,r:j.r,c:'#9effff'})
 }
}
function ice(j){
 const r=j.r+3;
 box(j.x-r,j.y-r,2*r,2*r,11,grad(j.y-r,2*r,'#ecffff99','#67dcff44','#43aeffaa'),'#c8ffff');
 C.save();C.translate(j.x+r*.62,j.y-r*.6);C.strokeStyle='white';C.lineWidth=2;
 for(let i=0;i<6;i++){C.rotate(Math.PI/3);C.beginPath();C.moveTo(0,0);C.lineTo(0,10);C.moveTo(-3,6);C.lineTo(0,3);C.lineTo(3,6);C.stroke()}C.restore()
}
function terrain(){
 if(mode===15){
 C.beginPath();C.moveTo(L,ground(L));C.lineTo(W-L,FLOOR);C.lineTo(L,FLOOR);C.closePath();
 C.fillStyle=grad(ground(L),105,'#77e4df','#324d96');C.fill();C.strokeStyle='#bdffff';C.lineWidth=3;C.stroke()
 }
 if(mode===11){
 box(14,644,332,20,7,'#152559');
 for(let i=20;i<340;i+=18)box(i,649,9,10,3,'#fdbc63');
 box(14,642,332,7,3,'#84ffe4')
 }
}
// Apply one impulse per impact, not one per perimeter particle.
function spring(e){
 if(mode!==11)return;
 for(const p of e.pairs){
  const a=p.bodyA,b=p.bodyB,j=a.mat?b.owner:b.mat?a.owner:null;
  if(!j||j.vy<2||t-(j.lastJump??-1)<.25)continue;
  j.lastJump=t;j.jump=-Math.min(27,j.vy*1.5)
 }
}
function bounce(){
 for(const j of items)if(j.jump){
  for(const p of [...j.parts,j.hub])Body.setVelocity(p,{x:p.velocity.x,y:j.jump});
  j.jump=0;fxSound('wobble_1',.4)
 }
}
