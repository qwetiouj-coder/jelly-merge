
const {Engine,Bodies,Body,Composite,Events,Constraint}=Matter; // [физика] Constraint снова нужен: связи внутри мягкого тела

const W=360,H=710,TOP=163,LINE=215,FLOOR=663,DPR=Math.min(devicePixelRatio||1,3);
const $=id=>document.getElementById(id),cv=$('c'),ctx=cv.getContext('2d'),main=cv.parentElement;
// Keep square pixels and a centered HUD on shorter portrait screens.
// Freeze world bounds during a run so browser chrome cannot move the walls.
function availableHeight(){
 const css=getComputedStyle(document.body);
 return innerHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom)
}
const extra=Math.max(0,Math.min(60,((innerWidth-8)*H/availableHeight()-(W-8))/2));
const viewWidth=W+2*extra,L=6-extra;
let S;
function fit(){
 S=Math.min((innerWidth-8)/(viewWidth-8),availableHeight()/H);
 document.documentElement.style.setProperty('--game-width',W*S+'px');
 main.style.setProperty('--field-width',(viewWidth-8)*S+'px');
 main.style.width=W*S+'px';main.style.height=H*S+'px';
 cv.style.width=viewWidth*S+'px';cv.style.left=-extra*S+'px';
 cv.width=Math.round(viewWidth*S*DPR);cv.height=Math.round(H*S*DPR)
}
function beginFrame(){
 ctx.setTransform(cv.width/viewWidth,0,0,cv.height/H,extra*cv.width/viewWidth,0);
 ctx.clearRect(-extra,0,viewWidth,H)
}
fit();addEventListener('resize',fit);
const COL={red:"#ff495e",0:'#929cad',1:'#81efef',2:'#ff81ad',4:'#ffbd51',8:'#87a3ff',16:'#65efbc',32:'#cf8cff',64:'#8fd3ff',128:'#f4a272',256:'#9fe0a8',512:'#d1a8f5',1024:'#fbe08a',2048:'#6fd1b3',4096:'#ff9aa2',8192:'#9bd6ff',16384:'#ffffff'};
const jungleColors=['#FF6B35','#FFD23F','#06D6A0','#118AB2','#EF476F','#FF9F1C','#2EC4B6','#E71D36','#FFBF69','#3A86FF','#8AC926','#FF006E','#F7B801','#00BBF9','#9B5DE5','#F15BB5'];
const cache={};
function pal(v){const forest=inJungle()&&v>=2,key=forest?'j'+v:v;
  if(cache[key])return cache[key];
  const c=forest?jungleColors[(Math.log2(v)-1)%jungleColors.length]:COL[v]||'#ffffff',n=parseInt(c.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;
  const m=(k,t)=>`rgb(${r+(t-r)*k|0},${g+(t-g)*k|0},${b+(t-b)*k|0})`;
  return cache[key]={lo:m(.55,255),base:c,hi:m(.15,0),tx:forest?(r*.299+g*.587+b*.114<130?'#fffef1':'#172e21'):m(.6,0)}}
const rad=v=>(15+6.6*Math.log2(v))*(mode===8?.565:mode===16?.69:mode===25?.625:1);
const cl=(x,a,b)=>x<a?a:x>b?b:x;
let eng,items,mq,fx,cur,pj,nj,nextV,px=W/2,score=0,best=0,dead=false,aim=false,cool=0,over=0,t=0,uid=0,wv=0,wt=0,wnext=0;
try{best=+localStorage.getItem('jbest')||0}catch(e){}
function rv(){const r=Math.random();return r<.35?2:r<.65?4:r<.85?8:r<.95?16:32}
// ---- [звук] Web Audio без файлов: пентатоника, мягкие синусы, реверб, тихий ветер и пэд ----
let AC=null,out,mix,wg,muted=false,lastL=0,combo=0,lastM=-9,shake=0;
try{muted=localStorage.getItem('jmute')==='1'}catch(e){}

