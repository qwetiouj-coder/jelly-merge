import { $ } from '../core/viewport.js';
import { getPet, reduced } from '../core/storage.js';
import { visiblePieces, furniture } from '../core/room.js';
import { portrait, colors, selfieShoulder } from '../render/pet.js';
import { petSound } from '../sound/effects.js';
import { artPath, floorY, alignedRoom, drawRoomPlanes, roomArt, roomCamera, projection } from './pet-room.js';

const width=1080, height=1350;
function loadImage(src) {
  const img=new Image();
  return new Promise((resolve,reject)=>{
    img.onload=()=>resolve(img);
    img.onerror=reject;
    img.src=src;
  });
}

// An SVG used as an image cannot load external resources. Embed the equipped
// pieces so the live portrait and the exported PNG use the very same artwork.
async function poseImage(p) {
  const host=document.createElement('div');
  host.innerHTML=portrait(p,false,true);
  const svg=host.firstElementChild;
  svg.setAttribute('viewBox','-50 -83 280 245');
  svg.setAttribute('width',1120);
  svg.setAttribute('height',980);
  svg.querySelectorAll('.petJoy,.petMouth').forEach(el=>el.remove());
  await Promise.all([...svg.querySelectorAll('image')].map(async el=>{
    const response=await fetch(el.getAttribute('href'));
    if (!response.ok) throw Error('Missing costume');
    const blob=await response.blob();
    const data=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=reject;
      reader.readAsDataURL(blob);
    });
    el.setAttribute('href',data);
  }));
  const xml=new XMLSerializer().serializeToString(svg);
  return loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml));
}

function surface(canvas,scale=1) {
  canvas.width=width*scale;
  canvas.height=height*scale;
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);
  return ctx;
}

async function compose(p) {
  const {wall,floor,pieces}=alignedRoom(p);
  const camera=roomCamera(), unit=width/100;
  const list=visiblePieces(pieces).map(([id,pt])=>({
    id,flip:pt.flip,x:width/2+(pt.x-camera.x)*unit,
    y:height/2+(floorY(id,pt)-camera.y)*unit,w:furniture[id].width*unit,
    ...projection(id,pt)
  })).filter(a=>a.x+a.w/2>0 && a.x-a.w/2<width)
    .sort((a,b)=>Number(!!b.shear)-Number(!!a.shear)||a.y-b.y);
  const [pose,room,...objects]=await Promise.all([
    poseImage(p),loadImage(roomArt(wall)),
    ...list.map(a=>loadImage(artPath(a.id,a.flip)))
  ]);
  const scene=document.createElement('canvas'),actor=document.createElement('canvas');
  const ctx=surface(scene),fg=surface(actor);
  ctx.fillStyle='#82c9ca';
  ctx.fillRect(0,0,width,height);
  ctx.save();
  ctx.translate(width/2-camera.x*unit,height/2-camera.y*unit);
  ctx.scale(unit,unit);
  drawRoomPlanes(ctx,room,floor);
  ctx.restore();
  ctx.shadowColor='#77331440';
  ctx.shadowBlur=10;
  ctx.shadowOffsetY=10;
  let balance=0;
  list.forEach(({x,y,w,mirror,shear},i)=>{
    const image=objects[i],h=w*image.height/image.width;
    ctx.save();
    if (shear) {ctx.shadowOffsetY=16;ctx.shadowColor="#58210860";}
    ctx.translate(x,y);
    ctx.transform(1,shear,0,1,0,0);
    if (mirror) ctx.scale(-1,1);
    ctx.drawImage(image,-w/2,shear?-h/2:-h,w,h);
    ctx.restore();
    balance+=(x-width/2)*w*h;
  });
  ctx.shadowColor='transparent';
  // Lean in from the emptier corner to leave more of the decor in view.
  const left=balance>=0;
  const zoom=p.hand ? 4.2 : 4.75;
  fg.translate(width*(p.hand ? .43 : left ? .445 : .55),height*.747);
  fg.rotate(left ? .13 : -.13);
  fg.scale(zoom,zoom);
  fg.shadowColor='#52205247';
  fg.shadowBlur=25;
  fg.shadowOffsetY=16;
  fg.drawImage(pose,-130,-163,280,245);
  const transform=fg.getTransform();
  const [light,dark]=colors[p.color];
  function paint(front,angle,clear=true) {
    if (clear) front.clearRect(0,0,width,height);
    front.drawImage(actor,0,0);
    front.save();
    front.transform(transform.a,transform.b,transform.c,transform.d,transform.e,transform.f);
    front.translate(selfieShoulder(p.shape),8);
    front.rotate(angle);
    front.scale(11,23);
    const fill=front.createRadialGradient(-.2,-1,0,0,-.8,1.15);
    fill.addColorStop(0,light);
    fill.addColorStop(.52,light);
    fill.addColorStop(1,dark);
    front.fillStyle=fill;
    front.beginPath();
    front.arc(0,-.78,1,0,2*Math.PI);
    front.fill();
    front.restore();
  }
  return {scene,actor,paint};
}

export function bindPhoto() {
  const dialog=$('petPhoto'), frame=$('selfie'), title=$('photoTitle');
  const yes=$('photoYes'), no=$('photoCancel');
  let generation=0, snapshot, activeActor;
  function release() {
    if (snapshot) URL.revokeObjectURL(snapshot);
    snapshot=null;
    if (activeActor) activeActor.width=0;
    activeActor=null;
  }
  dialog.onpointerdown=e=>e.stopPropagation();
  dialog.onclick=e=>{
    e.stopPropagation();
    if (e.target===dialog) dialog.close();
  };
  dialog.onclose=()=>{
    generation++;
    release();
    for(const canvas of [$('photoScene'),$('photoPose')]) canvas.width=0;
  };
  $('petCamera').onclick=()=>{
    if (!getPet() || $('petRoom').dataset.panel || dialog.open) return;
    generation++;
    release();
    frame.hidden=true;
    yes.disabled=false;
    yes.textContent='Да';
    no.textContent='Нет';
    title.textContent='Сделать фото?';
    dialog.showModal();
  };
  no.onclick=()=>dialog.close();
  yes.onclick=async()=>{
    if (snapshot) {
      const link=document.createElement('a');
      link.download='Jelly-Merge-'+Date.now()+'.png';
      link.href=snapshot;
      link.click();
      return;
    }
    const token=++generation;
    yes.disabled=true;
    title.textContent='Улыбаемся!';
    try {
      const p=getPet();
      const {scene,actor,paint}=await compose(p);
      if (token!==generation || !dialog.open) {
        scene.width=actor.width=0;
        return;
      }
      activeActor=actor;
      // Only the two export layers need full resolution.
      surface($('photoScene'),.5).drawImage(scene,0,0);
      paint(scene.getContext('2d'),-.73,false);
      const blob=await new Promise(resolve=>scene.toBlob(resolve,'image/png'));
      scene.width=0;
      if (token!==generation || !dialog.open) return;
      if (!blob) throw new Error('PNG encoding failed');
      snapshot=URL.createObjectURL(blob);
      const front=surface($('photoPose'),.5);
      paint(front,-.73);
      frame.hidden=false;
      title.textContent=p.name;
      no.textContent='Закрыть';
      yes.textContent='Сохранить';
      petSound('hello');
      if (!reduced.matches) {
        $('photoFlash').animate([{opacity:1},{opacity:0}],360);
        $('photoPose').animate([
          {transform:'translateY(56%) scale(.75)',opacity:0},
          {transform:'translateY(-2%) scale(1.03)',opacity:1,offset:.75},
          {transform:'none'}
        ],520);
        const start=performance.now();
        function wave(now) {
          if (token!==generation || !dialog.open) return;
          const t=Math.max(0,Math.min(1,(now-start-290)/1800));
          paint(front,-.73+.43*Math.sin(6*Math.PI*t)*Math.sin(Math.PI*t));
          if (t<1) requestAnimationFrame(wave);
          else actor.width=0;
        }
        requestAnimationFrame(wave);
      } else actor.width=0;
    } catch {
      if (token!==generation) return;
      release();
      title.textContent='Не удалось сделать фото';
      yes.textContent='Повторить';
      no.textContent='Закрыть';
    } finally {
      if (token===generation) yes.disabled=false;
    }
  };
}
