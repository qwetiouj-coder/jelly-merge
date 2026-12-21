let stock=[3,3],tool=-1,cut=null;
try{
 const saved=JSON.parse(localStorage.getItem('jtools'));
 if(saved?.length===2&&saved.every(x=>Number.isSafeInteger(x)&&x>=0))stock=saved
}catch{}
function saveStock(){try{localStorage.setItem('jtools',JSON.stringify(stock))}catch{}}
function grantTool(){
 const i=Math.random()<.5?0:1;stock[i]++;saveStock();
 return '+1 '+['нож','молот'][i]
}
function reward(){
 $('prize').textContent=grantTool()
}
function buttons(){
 for(let i=0;i<2;i++){
  const x=47+i*51,y=108;
  C.save();C.translate(x,y);
  if(!stock[i])C.globalAlpha=.5;
  bubbleTool(i,tool===i);
  C.restore();if(!jellyImage('badge',x+6,y+5,20,20))dot(x+15,y+14,9,'#152c65');label(stock[i],x+16,y+14,11,'#fff')
 }
 if(cut&&tool===0){
  C.save();C.setLineDash([6,5]);C.strokeStyle='#fff9ae';C.lineWidth=3;C.beginPath();C.moveTo(cut.x,cut.y);C.lineTo(cut.u,cut.v);C.stroke();C.restore()
 }
}
function beginTool(e,x,y){
 for(let i=0;i<2;i++)if(Math.hypot(x-47-51*i,y-108)<24){
  tool=tool===i||!stock[i]?-1:i;fxSound('ui_click');return true
 }
 if(tool<0)return false;
 cut={x,y,u:x,v:y,id:e.pointerId};cv.setPointerCapture(e.pointerId);return true
}
function inside(j,x,y){
 C.save();C.resetTransform();path(outline(j));const hit=C.isPointInPath(x,y);C.restore();return hit
}
function finishTool(e){
 const [u,v]=pos(e),{x,y}=cut,dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
 cut=null;
 const hits=items.filter(j=>{
  if(j.ice)return false;
  if(tool===1)return inside(j,u,v)||Math.hypot(j.x-u,j.y-v)<52+j.r*.55;
  if(len<8||j.v<2)return false;
  const h=outline(j);
  if(inside(j,x,y)||inside(j,u,v))return true;
  return h.some(([a,b],i)=>{
   const [c,d]=h[(i+1)%h.length],p=c-a,q=d-b,k=dx*q-dy*p;
   if(!k)return false;
   const f=((a-x)*q-(b-y)*p)/k,g=((a-x)*dy-(b-y)*dx)/k;
   return f>=0&&f<=1&&g>=0&&g<=1
  })
 });
 if(!hits.length)return;
 const focus=hits[Math.floor(hits.length/2)];
 rewards.celebrate(tool?u:focus.x,tool?v:focus.y,tool?52:focus.r,Math.min(3,hits.length-1));
 for(const j of hits){
  Composite.remove(eng.world,[...new Set([...j.parts,j.hub,...j.cons])]);j.gone=true;
  rewards.burst(j.x,j.y,j.r,tool?"#ffc13a":"#66edff");
  fx.push({k:2,x:j.x,y:j.y,r:j.r,c:'#afffff',l:1});
  if(tool===0)for(const sign of [-1,1]){
   const r=rad(j.v/2),nx=-dy*sign/len,ny=dx*sign/len;
   const child=J(cl(j.x+nx*r,L+r,W-L-r),cl(j.y+ny*r,TOP,ground(j.x)-r),j.v/2,true);
   if(mode===16)child.x=j.side<0?Math.min(child.x,175-r):Math.max(child.x,185+r);
   child.shape=inJungle()?randomShape():j.shape;child.gray=j.gray;child.hard=j.hard;child.splitFrom=j.id;
   addBody(child,nx*4,ny*4-3)
  }
 }
 items=items.filter(j=>!j.gone);wakePile();if(AC)(tool?JellyAudio.hammer():JellyAudio.cut());
 stock[tool]--;saveStock();tool=-1
}

