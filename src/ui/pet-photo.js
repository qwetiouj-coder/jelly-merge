import { $ } from '../core/viewport.js';
import { getPet, reduced } from '../core/storage.js';
import { roomDraft, furniture } from '../core/room.js';
import { portrait } from '../render/pet.js';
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
  const list=Object.entries(pieces).map(([id,pt])=>({
    id,x:(pt.x+100-pan)*width/100,y:pt.y/100,w:furniture[id].width*width/100
  })).filter(a=>a.x+a.w/2>0 && a.x-a.w/2<width)
    .sort((a,b)=>(a.id==='rug'?0:a.y)-(b.id==='rug'?0:b.y));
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
  list.forEach(({id,x,y,w},i)=>{
    const image=objects[i];
    if (id==='rug') w=Math.min(w,y*floorH*1.75);
    const h=id==='rug'?w/1.75:w*image.height/image.width;
    ctx.drawImage(image,x-w/2,seam+y*floorH-h,w,h);
    balance+=(x-width/2)*w*h;
  });
  // Lean in from the emptier corner to leave more of the decor in view.
  const left=balance>=0;
  fg.translate(width*(left ? .325 : .61),height*.805);
  fg.rotate(left ? .15 : -.15);
  fg.scale(2.98,2.98);
  fg.shadowColor='#52205247';
  fg.shadowBlur=25;
  fg.shadowOffsetY=16;
  fg.drawImage(pose,-130,-163,280,245);
  return {scene,actor};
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
      const {scene,actor}=await compose(p,+$('roomScroll').value);
      if (token!==generation || !dialog.open) return;
      surface($('photoScene')).drawImage(scene,0,0);
      surface($('photoPose')).drawImage(actor,0,0);
      scene.getContext('2d').drawImage(actor,0,0);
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
