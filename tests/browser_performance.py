"""Run from the repo root with Python Playwright and a local Chromium.
python tests/browser_performance.py [base URL] [repeats]
Serve the game separately, e.g. python -m http.server 8172.
"""
import os
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8172/'
repeats = int(sys.argv[2]) if len(sys.argv)>2 else 3
init = """async () => {
  const {session:s, time, screen}=await import('./src/core/state.js');
  const {reset,tick}=await import('./src/play/session.js');
  const {updateGuide}=await import('./src/play/shots.js');
  const {createBlob,addBody,pruneRemoved}=await import('./src/physics/blobs.js');
  const {render}=await import('./src/render/scene.js');
  const {ctx,cv}=await import('./src/core/viewport.js');
  const {prepareArt}=await import('./src/render/art.js');
  ['palace','galaxy','winter','reef'].forEach(prepareArt);
  screen.page='';
  window.runCase=([skin, mode, count, large])=>{
    let seed=127;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    time.now=0;
    s.mode=mode;
    reset();
    for(const j of s.items) j.gone=true;
    pruneRemoved();
    if (!mode) {
      Object.assign(s,{outfit:skin,faces:skin==='kittens',endlessForest:false,
        score:110000,fieldScale:.8,zoomTicks:45,nextClear:135000,clearStep:40000});
    }
    if(mode===66)s.vortex=132;
    function put(x,y,v){
      const j=createBlob(x,y,v,false);
      // The game's split cooldown prevents mergers during these 90 ticks.
      j.splitFrom=1;
      addBody(j,Math.random()*.4-.2,0);
    }
    if(large){put(95,568,16384);put(265,568,4096);}
    const cols=count===100?10:count>40?9:7;
    for(let i=0;s.items.length<count;i++){
      const row=Math.floor(i/cols);
      put(180+(i%cols-(cols-1)/2)*(count===100?34:39),
          (large?460:638)-row*(count===100?36:40),count===100?2:[2,4,2,8][(i+row)%4]);
    }
    const samples=[];
    for(let frame=0;frame<90;frame++){
      const t=performance.now();
      tick();
      updateGuide();
      const p=performance.now();
      render();
      // Flush deferred Canvas work. This measures a synchronous frame, not display FPS.
      ctx.getImageData(0,0,1,1);
      const end=performance.now();
      if(frame>=25)samples.push([p-t,end-p,end-t]);
    }
    if(s.items.length!==count || s.finishing || s.resting) throw Error('Invalid load '+s.items.length);
    const sum=s.items.reduce((v,j)=>v+j.hub.position.y,0);
    if(!Number.isFinite(sum)) throw Error('Nonfinite position');
    return [sum.toFixed(7),samples];
  };
  window.runCase(['standard',0,20,false]);
  await document.fonts.ready;
  return [cv.width,cv.height];
}"""
cases = [['standard',0,20,False],['standard',0,40,False]]
cases += [[skin,0,60,True] for skin in ('standard','sakura','bakery','jewels','kittens')]
cases += [['cloud',55,35,False],['vortex',66,35,False],['toffee',70,35,False],
          ['kittens',0,100,False],['standard',0,100,False]]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),args=['--disable-gpu'])
    page = browser.new_page(viewport={'width':390,'height':800},device_scale_factor=2)
    page.route('**/src/game.js*',lambda route:route.fulfill(body='',content_type='text/javascript'))
    page.goto(url)
    print(browser.version,page.evaluate(init),flush=True)
    page.wait_for_load_state('networkidle')
    rows = {case[0]+str(case[2]): [] for case in cases}
    positions = {}
    for i in range(repeats):
        for case in cases:
            key,samples=page.evaluate('c=>runCase(c)',case)
            name = case[0]+str(case[2])
            if positions.setdefault(name, key) != key:
                raise RuntimeError(f'Inconsistent simulation for {name}')
            rows[name].extend(samples)
    print('case tick_ms render_ms total_ms total_p95_ms sumY')
    for name, samples in rows.items():
        tick, render, total = map(sorted, zip(*samples))
        mid = len(total)//2
        p95 = int(len(total)*.95)
        print(name, *(round(x, 2) for x in (tick[mid], render[mid], total[mid], total[p95])), positions[name])
    browser.close()
