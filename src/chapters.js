function setChapter(upper){
 const locked=!unlocked(jungleFirst);
 main.classList.add('browsing');
 main.classList.toggle('upper',upper);
 $('water').inert=upper;
 $('chapterUp').hidden=upper;
 $('jungle').inert=!upper;
 $('jungle').setAttribute('aria-hidden',String(!upper));
 $('jungle').classList.toggle('locked',locked);
 $('back').setAttribute('aria-label',upper?'К первой главе':'Назад в меню');
 $('jungleStart').hidden=$('jungleNode').hidden=locked;
 $('jungleNode').classList.toggle('done',jungleWon);
 $('chapterStatus').textContent=locked?'Пройди уровень с ключом':(jungleWon?'Пройдено · ':'Цель · ')+targetText(jungleFirst)
}
$('jungleStart').onclick=$('jungleNode').onclick=()=>play(jungleFirst);
$('chapterUp').onclick=()=>setChapter(true);
$('chapterDown').onclick=()=>setChapter(false);
let chapterDrag=null,suppressTap=false;
addEventListener('pointerdown',e=>{
 suppressTap=false;
 if(screenMode==='map'&&e.isPrimary&&e.button===0)chapterDrag={id:e.pointerId,x:e.clientX,y:e.clientY}
});
addEventListener('pointercancel',()=>chapterDrag=null);
addEventListener('pointerup',e=>{
 const d=chapterDrag;
 if(!d||d.id!==e.pointerId)return;
 chapterDrag=null;
 const dy=e.clientY-d.y;
 if(screenMode!=='map'||Math.abs(dy)<40*S||Math.abs(dy)<Math.abs(e.clientX-d.x))return;
 suppressTap=true;
 setChapter(!main.classList.contains('upper'))
},true);
addEventListener('click',e=>{
 if(suppressTap&&e.detail){suppressTap=false;e.preventDefault();e.stopImmediatePropagation()}
},true);
addEventListener('wheel',e=>{
 if(screenMode==='map'&&Math.abs(e.deltaY)>3)setChapter(e.deltaY<0)
});
addEventListener('keydown',e=>{
 if(screenMode!=='map')return;
 if(['ArrowUp','PageUp'].includes(e.key))setChapter(true);
 if(['ArrowDown','PageDown','Escape'].includes(e.key))setChapter(false)
});
