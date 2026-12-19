// Run the real game scripts and Matter.js without a browser or audio device.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const stub=new Proxy(()=>stub,{get:(t,p)=>['width','height','actualBoundingBoxAscent','actualBoundingBoxDescent'].includes(p)?42:stub});
const storage=new Map([['jdone','[16,19]'],['jbest','10482'],['jtools','[0,2]']]);
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const nodes={children:[],append(b){this.children.push(b)}};
const advance={};
const jungle={classList:{toggle:(key,state)=>jungle[key]=state},setAttribute:stub};
const document={getElementById:id=>id==='nodes'?nodes:id==='jungle'?jungle:id==='advance'?advance:stub,createElement:()=>({style:{},setAttribute:stub}),documentElement:stub,body:stub,addEventListener:stub,querySelector:stub};
const env=vm.createContext({
 assert,console,devicePixelRatio:2,innerWidth:390,innerHeight:740,
 getComputedStyle:()=>({paddingTop:'0',paddingBottom:'0'}),
 addEventListener:stub,document,localStorage,requestAnimationFrame:stub,
 Path2D:function(){},Audio:function(){},window:{},navigator:{},setTimeout:stub,clearTimeout:stub,performance
});
for(const [,file] of fs.readFileSync('index.html','utf8').matchAll(/script src="([^"?]+)/g))
 vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
vm.runInContext(`
page('map');
const available=()=>$('nodes').children.filter(b=>!b.disabled).length;
assert.equal(available(),1);
setChapter(true);assert.equal($('jungle').locked,true);setChapter(false);
assert.equal(best,10482);assert.equal(stock.join(','),'0,2');
choose(19);play(19);assert.equal(selected,1);assert.equal(screenMode,'map');
for(const level of [1,1,2]){
 play(level);score=goal(level);tick();assert.ok(won);
 page('map');assert.equal(available(),level+1);
 assert.equal(selected,level+1);assert.equal(localStorage.getItem(progressKey),String(level))
}
for(let n=3;n<=27;n++){
 play(n);score=goal(n);tick();assert.ok(won);
 if(n===26){page('map');setChapter(true);assert.ok($('jungle').locked)}
}
$('advance').onclick();
assert.equal(screenMode,'map');assert.equal($('jungle').locked,false);
assert.equal(localStorage.getItem(progressKey),'27');
play(28);assert.equal(screenMode,'map');
mode=0;screenMode='';
const random=Math.random;
Math.random=()=>.8;reset();
Math.random=()=>.1;
spawn();
assert.ok([...items,pj,nj].every(j=>j.shape==='circle'));
reset();
assert.ok([...items,pj,nj].every(j=>j.shape==='triangle'));
Math.random=random;
reset();
assert.ok(Math.abs((innerWidth-(W-2*(L-2))*S)/2-4)<.001);
const total=()=>stock[0]+stock[1],before=total();
score=9999;tick();assert.equal(total(),before);
score=10000;tick();tick();
assert.equal(score,10010);assert.equal(total(),before+1);
assert.deepEqual(items.map(j=>j.v),[8,16]);
score=30000;tick();assert.equal(nextClear,40000);assert.equal(total(),before+3);
reset();assert.equal(nextClear,10000);
for(const shape of ['circle','triangle','star','square']){
 nj.shape=shape;spawn();assert.equal(pj.shape,shape);
 assert.equal(launch(build().world,pj).shape,shape);
 items=[];eng=build();wakePile();
 const a=J(180,530,4096,false,shape),b=J(180,530,2);
 addBody(a);addBody(b);
 for(let i=0;i<150;i++)tick();
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>a.r*.8,shape)
}
reset();
for(let i=0;i<24;i++){
 pj.x=45+(i*83)%270;launch(eng.world,pj);wakePile();spawn();
 for(let k=0;k<36;k++)tick();
 assert.ok(items.every(j=>Number.isFinite(j.x+j.y)));
}
for(mode=1;mode<=27;mode++){
 reset();launch(eng.world,pj);
 for(let i=0;i<10;i++)tick();
 render();
 for(const j of [...items,nj,pj]){
  assert.equal(j.shape,'circle');assert.ok(Number.isFinite(j.x))
 }
 score=10000;clearSmall();assert.equal(nextClear,10000)
}
`,env);
console.log('Passed: margins, milestones, previews, containment and 27 level starts');
