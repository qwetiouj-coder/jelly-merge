let stock=[3,3],tool=-1,cut=null;
try{
 const saved=JSON.parse(localStorage.getItem('jtools'));
 if(saved?.length===2&&saved.every(x=>Number.isSafeInteger(x)&&x>=0))stock=saved
}catch{}
function saveStock(){try{localStorage.setItem('jtools',JSON.stringify(stock))}catch{}}
function reward(){
 const i=Math.random()<.5?0:1;stock[i]++;saveStock();
 $('prize').textContent='+1 '+['нож','молот'][i]
}
function buttons(){
 for(let i=0;i<2;i++){
  const x=47+i*51,y=94;
  C.save();C.translate(x,y);
  if(!stock[i])C.globalAlpha=.5;
  dot(0,0,21,grad(-21,42,'#ceffffa8','#2468adbe','#57f7efbb'));
  C.strokeStyle=tool===i?'#ffde72':'#d7ffffbb';C.lineWidth=tool===i?3:1.5;C.stroke();
  C.rotate(.68);
  box(-3,-1,6,16,2,'#de7545','#6a3546');
  if(i)box(-12,-12,24,12,3,grad(-12,12,'white','#8fbad1','#44659a'),'#254567');
  else{C.fillStyle='white';C.fill(new Path2D('M-4 0L-4 -17Q6 -12 5 0Z'));box(-6,-2,12,3,1,'#ffd961')}
  C.restore();dot(x+15,y+14,9,'#152c65');label(stock[i],x+15,y+15,11,'#fff')
 }
 if(cut&&tool===0){
  C.save();C.setLineDash([6,5]);C.strokeStyle='#fff9ae';C.lineWidth=3;C.beginPath();C.moveTo(cut.x,cut.y);C.lineTo(cut.u,cut.v);C.stroke();C.restore()
 }
}
function beginTool(e,x,y){
 for(let i=0;i<2;i++)if(Math.hypot(x-47-51*i,y-94)<24){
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
  if(tool===1)return inside(j,u,v);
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
 if(tool===1)hits.splice(0,hits.length-1);
 for(const j of hits){
  Composite.remove(eng.world,[...new Set([...j.parts,j.hub,...j.cons])]);j.gone=true;
  fx.push({k:2,x:j.x,y:j.y,r:j.r,c:'#afffff',l:1});
  if(tool===0)for(const sign of [-1,1]){
   const r=rad(j.v/2),nx=-dy*sign/len,ny=dx*sign/len;
   const child=J(cl(j.x+nx*r,L+r,W-L-r),cl(j.y+ny*r,TOP,ground(j.x)-r),j.v/2,true);
   child.gray=j.gray;child.hard=j.hard;child.splitFrom=j.id;
   addBody(child,nx*4,ny*4-3)
  }
 }
 items=items.filter(j=>!j.gone);wakePile();fxSound(tool?'smack_2':'release_hard');
 stock[tool]--;saveStock();tool=-1
}
