import { $, main } from '../core/viewport.js';
import { session, screen, input } from '../core/state.js';
import { petSound } from '../sound/effects.js';
import { animate } from './pet-motion.js';

const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));

// This sibling of the canvas owns its pointer from press through release.
// Keep the original grab point, even when catching the pet in mid-flight.
export function bindCompanion() {
  const pet=$('petCompanion');
  let grab, joy;
  pet.onpointerdown=e=>{
    e.stopPropagation();
    e.preventDefault();
    if (grab || !e.isPrimary || e.button!==0 || session.paused || session.dead ||
        session.finishing || screen.page || input.drag || input.press || input.cut) return;
    pet.setPointerCapture(e.pointerId);
    pet.style.animationPlayState='paused';
    const b=pet.getBoundingClientRect();
    grab={id:e.pointerId,x:e.clientX,y:e.clientY,b,board:main.getBoundingClientRect()};
    pet.classList.remove('happy');
  };
  pet.onpointermove=e=>{
    if (grab?.id!==e.pointerId) return;
    const {x,y,b,board}=grab;
    const dx=e.clientX-x, dy=e.clientY-y;
    if (!grab.moved) {
      if (Math.hypot(dx,dy)<5) return;
      petSound('drag');
      pet.classList.add('caught');
      grab.moved=true;
    }
    const left=clamp(b.left-board.left+dx,4,board.width-b.width-4);
    const top=clamp(b.top-board.top+dy,board.height*.24,board.height*.92-b.height);
    pet.style.left=100*left/board.width+'%';
    pet.style.top=100*top/board.height+'%';
  };
  function release(e) {
    if (grab?.id!==e.pointerId) return;
    const moved=grab.moved;
    grab=null;
    pet.style.animationPlayState='';
    if (e.type!=='pointerup') return;
    petSound(moved?'release':'tap');
    clearTimeout(joy);
    pet.classList.add('happy');
    joy=setTimeout(()=>pet.classList.remove('happy'),650);
    animate(pet.firstElementChild,['scale(1)','scale(1.23,.77)','scale(.89,1.14)','scale(1)']
      .map(transform=>({transform})),420);
  }
  pet.onpointerup=pet.onpointercancel=pet.onlostpointercapture=release;
  pet.onclick=e=>{e.preventDefault();e.stopPropagation();};
}
