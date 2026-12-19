let mode=0,screenMode='home',selected=1,completed=0,fanAt=1000,gust=0,nextHard=false,won=false;
const ledges=[[L,345,76,23],[W-L-76,464,76,23]],places=[[152, 265], [206, 265], [206, 317], [206, 369], [152, 369], [98, 369], [44, 369], [44, 317], [44, 265], [44, 213], [44, 161], [98, 161], [152, 161], [206, 161], [260, 161], [314, 161], [314, 213], [314, 265], [314, 317], [314, 369], [314, 421], [314, 473], [260, 473], [206, 473],[152,473],[98,473],[44,473]].map(([x,y])=>[x,174+(y-161)*50/52]);
const goal=n=>n===18?14000:10000;
const targetText=n=>n===18?'14 000':'10 000';
const jungleFirst=places.length+1;
const inJungle=()=>!screenMode&&mode>=jungleFirst;
const testMap=new URLSearchParams(location.search).get('unlock')==='all';
let jungleWon=false;
const progressKey='jelly.campaign.v1';
try{
 jungleWon=localStorage.getItem('jelly.jungle.1')==='1';
 const saved=Number(localStorage.getItem(progressKey));
 if(Number.isInteger(saved)&&saved>=0&&saved<=places.length)completed=saved;
 localStorage.removeItem('jdone')
}catch{}
const unlocked=n=>Number.isInteger(n)&&n>=1&&n<=jungleFirst&&(testMap||n<=completed+1);
function choose(n){
 if(!unlocked(n))return;
 selected=n;
 $('goal').textContent=targetText(n);
 $('goal').setAttribute('aria-label','Цель '+targetText(n)+' очков');
 $('start').textContent='Уровень '+n;
 $('progress').textContent='Пройдено '+completed+' из '+places.length;
 [...$('nodes').children].forEach((b,i)=>{
  b.disabled=!unlocked(i+1);
  b.className=i+1===n?'sel':i<completed?'done':'';
  b.setAttribute('aria-label','Уровень '+(i+1)+(b.disabled?', закрыт':i<completed?', пройден':''))
 })
}
places.forEach(([x,y],i)=>{
 const b=document.createElement('button');if(i===places.length-1)b.innerHTML='<img src="assets/key.webp" alt="">';
 else b.textContent=i+1;
 b.disabled=!unlocked(i+1);
 b.style.left=(x-21.6)/3.6+'%';b.style.top=(y-21.6)/7.1+'%';b.onclick=()=>choose(i+1);$('nodes').append(b);
 const node=b.cloneNode(true);
 node.disabled=i!==0;
 node.setAttribute('aria-label','Джунгли, уровень '+(i+1)+(i?', пока недоступен':''));
 if(i===0){node.id='jungleNode';node.onclick=()=>play(jungleFirst)}
 $('jungleNodes').append(node)
})
function page(name){
 screenMode=name;main.classList.toggle('forestGame',inJungle());cancel();$('over').style.display='none';$('menu').hidden=!name;
 $('home').hidden=name!=='home';$('map').hidden=name!=='map';$('pause').hidden=!!name;
 soundScene();
 if(name==='map'){choose(Math.min(completed+1,places.length));setChapter(mode>=jungleFirst)}
 else main.classList.remove('upper','browsing')
}
function play(n){
 if(n!==0&&!unlocked(n))return;
 audioInit();mode=n;page('');reset()
}
$('levels').onclick=()=>{audioInit();page('map')};$('infinite').onclick=()=>play(0);
$('start').onclick=()=>play(selected);$('back').onclick=()=>main.classList.contains('upper')?setChapter(false):page('home');
$('mainMenu').onclick=()=>page(mode?'map':'home');
$('advance').onclick=()=>{if(won&&mode){if(mode>=places.length){page('map');setChapter(true)}else play(mode+1)}};
function win(){
 won=true;hud();
 if(mode===jungleFirst){
  jungleWon=true;
  try{localStorage.setItem('jelly.jungle.1','1')}catch{}
 }else if(mode===completed+1&&unlocked(mode)){
  completed++;
  try{localStorage.setItem(progressKey,String(completed))}catch{}
 }
 show(true);reward();$('rb').before($('advance'));$('advance').hidden=false;$('advance').textContent=mode===jungleFirst?'К карте':mode===places.length?'Джунгли':'Дальше';document.querySelector('h2').textContent='Уровень пройден!'
}
function fan(){
 fanAt+=1000;gust=48;JellyAudio.fanSpeed(1);wakePile();fxSound('release_hard');
 for(const j of items){
 const vy=(mode===24?-.47:-1)*Math.min(14,Math.sqrt(Math.max(0,j.y-235)*.44)),vx=(180-j.x)*.052+(j.id%2?2:-2);
 for(const p of new Set([...j.parts,j.hub]))Body.setVelocity(p,{x:vx,y:vy});
 }
}
function scenery(){
 beginFrame();sea();
 if(screenMode==='map'){
 C.strokeStyle='#99e7ff99';C.lineWidth=4;C.setLineDash([3,7]);C.beginPath();for(const p of places)C.lineTo(...p);C.stroke();C.setLineDash([]);

 }else{
 for(const [x,y,v,k] of [[121,334,2,1.44],[238,331,4,1.23],[180,307,8,1.24],[54,554,16,.67],[295,584,32,.65]]){
 const a=J(x,y+5*Math.sin(t*2+x),v);draw(a,k)}
 label('Рекорд  '+best,180,591,16,'#fff')
 }
}
function decor(){
 if(mode===2||mode===23)for(const [x,y,w,h] of mode===23?platforms(elapsed):ledges){
 box(x,y,w,h,7,grad(y,h,'#b7ffff','#52accf','#4072ac'),'#a3ecff');
 for(let i=12;i<w;i+=17)dot(x+i,y+11,3,'#28629b')
 }
 if(mode===7){
 C.save();C.translate(180,420);C.rotate(eng.rotor[0].angle);
 for(let i=0;i<2;i++){
 box(-115,-12,230,24,9,grad(-12,24,'#c9ffff','#5edadf','#2378ab'),'#214580');
 for(let s of [-1,1]){box(s*99-6,-10,12,20,4,'#ffcb71');dot(s*81,0,3,'#236395')}
 C.rotate(Math.PI/2)
 }
 dot(0,0,23,'#234673');dot(0,0,19,grad(-20,40,'#dcffff','#59ccd8'));dot(0,0,11,'#31609a');goldStar(0,0,8);C.restore()
 }
 if(fanLevel()){
 C.save();C.translate(180,642);
 const oval=(y,w,h,c)=>{C.beginPath();C.ellipse(0,y,w,h,0,0,Math.PI*2);C.fillStyle=c;C.fill()};
 for(let i=10;i>=0;i--)oval(i,92,18,i>7?'#112857':i>3?'#29609a':'#478cbd');
 oval(0,92,18,grad(-18,36,'#91e5ff','#317daf','#bbffff'));oval(0,84,15,'#0e2451');
 C.save();C.scale(1,.18);C.rotate(spin);
 for(let i=0;i<8;i++){
 C.rotate(Math.PI/4);C.beginPath();C.moveTo(6,0);C.bezierCurveTo(34,-42,81,-25,80,2);C.quadraticCurveTo(80,34,10,9);C.closePath();
 C.fillStyle=grad(-24,47,'#ffffff','#67efe2','#2487b9');C.fill()
 }
 C.restore();
 for(let i=-6;i<=6;i++){let x=i*12,h=14*Math.sqrt(1-x*x/7056);box(x-1,-h,2,2*h,1,'#bdeeff77')}
 oval(0,20,6,'#216392');oval(-3,19,6,grad(-9,12,'#fff5b1','#ff9e38'));
 for(let i=-3;i<=3;i++)dot(i*14,22-i*i*.21,2.1,score%1000>=(i+3)*143||gust?'#72ffec':'#123466');
 C.restore();
 if(gust)for(let i=0;i<19;i++){const y=621-((48-gust)*8+i*41)%361,x=180+(i-9)*(8+(621-y)*.021);box(x,y,3,41,2,grad(y,41,'#cdffff00','#90ffffbc'))}
 }
}
function tutorial(){
 if(mode!==1||aim||shots>=3||!pj)return;
 const u=Math.min(1,(t%2.1)/1.35),x=shots?155+u*50:97,y=330+(shots?u*95:0);
 box(26,224,308,67,20,'#102b63de','#87dfff');
 label(['Коснись поля над двойкой','Потяни в сторону броска','Соединяй одинаковые числа'][shots],180,247,16);
 label(['Две двойки дадут четвёрку','Чем дальше, тем сильнее бросок','Набери 10 000 очков'][shots],180,271,12,'#adeeff');
 C.save();C.translate(x,y);C.globalAlpha=.85;
 dot(0,0,20+10*u,'#bbffff55');dot(0,0,14,'#dcffff99');C.rotate(-.43);
 C.shadowColor='#04428588';C.shadowBlur=8;C.shadowOffsetY=6;
 const hand=new Path2D('M-8 34 L-8 2 Q-8 -11 1 -10 Q9 -10 9 2 L9 20 Q17 14 23 23 Q32 19 36 29 Q47 26 47 41 Q47 60 32 68 L4 68 Q-4 58 -24 51 Q-35 45 -29 38 Q-24 32 -8 40Z');
 C.fillStyle=grad(-9,78,'white','#fff','#9fcff0');C.fill(hand);C.shadowBlur=0;C.shadowOffsetY=0;
 box(0,62,38,15,7,'#ebffff','#bfe6ff');box(6,68,26,6,3,'#9cc9e2');C.restore()
}
let spin=0;
function floorY(){return mode===11?644: fanLevel()?625:FLOOR}
function row(){
 const values=[2,4,8,16,32,64,128];
 let x=180-values.reduce((a,v)=>a+rad(v),0)-6;
 return values.map(v=>{const c=x+rad(v);x+=rad(v)*2+2;return [c,v]})
}
function rotateCross(e){if(e.rotor)for(const p of e.rotor)Body.setAngle(p,p.angle+.003,true)}

