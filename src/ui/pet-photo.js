import { $ } from '../core/viewport.js';
import { getPet, reduced } from '../core/storage.js';
import { visiblePieces, roomDraft, furniture } from '../core/room.js';
import { portrait, colors, selfieShoulder } from '../render/pet.js';
import { petSound } from '../sound/effects.js';
import { artPath } from './pet-room.js';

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

function surface(canvas) {
  canvas.width=width;
  canvas.height=height;
  return canvas.getContext('2d');
}

async function compose(p,pan) {
  const {wall,floor,pieces}=roomDraft(p);
  const list=visiblePieces(pieces).map(([id,pt])=>({
    id,flip:pt.flip,x:(pt.x+100-pan)*width/100,y:pt.y/100,w:furniture[id].width*width/100
  })).filter(a=>a.x+a.w/2>0 && a.x-a.w/2<width)
    .sort((a,b)=>(furniture[a.id].rug?0:a.y)-(furniture[b.id].rug?0:b.y));
  const [pose,paper,wood,...objects]=await Promise.all([
    poseImage(p),loadImage(artPath(wall===1?'peach':'sky')),loadImage(artPath('oak')),
    ...list.map(a=>loadImage(artPath(a.id)))
  ]);
  const scene=document.createElement('canvas'),actor=document.createElement('canvas');
  const ctx=surface(scene),fg=surface(actor);
  const seam=height*.64, floorH=height-seam, trim=width*.057;
  // A continuous crop across the two windows follows the room slider.
  const shift=Math.round(pan*width/100);
  if (wall===2) ctx.filter='hue-rotate(60deg) saturate(1.25)';
  const ph=width*paper.height/paper.width;
  for(const x of [-shift,width-shift]) {
    ctx.drawImage(paper,x,(seam-ph)*.44,width,ph);
    ctx.drawImage(paper,0,paper.height-trim*paper.width/width,paper.width,trim*paper.width/width,
      x,seam-trim,width,trim);
  }
  ctx.filter=['none','brightness(.63) saturate(.78) hue-rotate(-12deg)','saturate(.28) brightness(1.22)'][floor];
  for(const x of [-shift,width-shift]) ctx.drawImage(wood,x,seam,width,width*wood.height/wood.width);
  ctx.filter='none';
  ctx.shadowColor='#77331440';
  ctx.shadowBlur=10;
  ctx.shadowOffsetY=10;
  let balance=0;
  list.forEach(({id,x,y,w,flip},i)=>{
    const image=objects[i];
    if (furniture[id].rug) w=Math.min(w,y*floorH*1.75);
    const h=furniture[id].rug?w/1.75:w*image.height/image.width;
    ctx.save();
    ctx.translate(x,seam+y*floorH);
    if (flip) ctx.scale(-1,1);
    ctx.drawImage(image,-w/2,-h,w,h);
    ctx.restore();
    balance+=(x-width/2)*w*h;
  });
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
  function paint(front,angle) {
    front.clearRect(0,0,width,height);
    front.drawImage(actor,0,0);
    front.save();
    front.setTransform(transform);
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
  return {scene,paint};
}

export function bindPhoto() {
  const dialog=$('petPhoto'), frame=$('selfie'), title=$('photoTitle');
  const yes=$('photoYes'), no=$('photoCancel');
  let generation=0, snapshot;
  dialog.onpointerdown=e=>e.stopPropagation();
  dialog.onclick=e=>{
    e.stopPropagation();
    if (e.target===dialog) dialog.close();
  };
  dialog.onclose=()=>{
    generation++;
    snapshot=null;
    for(const canvas of [$('photoScene'),$('photoPose')]) canvas.width=0;
  };
  $('petCamera').onclick=()=>{
    if (!getPet() || $('petRoom').dataset.panel || dialog.open) return;
    generation++;
    snapshot=null;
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
      const {scene,paint}=await compose(p,+$('roomScroll').value);
      if (token!==generation || !dialog.open) return;
      surface($('photoScene')).drawImage(scene,0,0);
      const front=surface($('photoPose'));
      paint(front,-.73);
      scene.getContext('2d').drawImage(front.canvas,0,0);
      snapshot=scene.toDataURL('image/png');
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
        }
        requestAnimationFrame(wave);
      }
    } catch {
      if (token!==generation) return;
      title.textContent='Не удалось сделать фото';
      yes.textContent='Повторить';
      no.textContent='Закрыть';
    } finally {
      if (token===generation) yes.disabled=false;
    }
  };
}
