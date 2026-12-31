import { collectionLength } from '../render/collections.js';
import { skins, effects, jewels, glitter, isEffect } from '../core/catalog.js';
import { diamonds, purchase, owns, equip, selectedSkin, selectedEffects, skinUnlocked,
  cosmicUnlocked, candyUnlocked, reduced } from '../core/storage.js';
import { $ } from '../core/viewport.js';
import { cloudFirst } from '../core/cloud.js';
import { createBlob } from '../physics/blobs.js';
import { draw } from '../render/blobs.js';
import { withContext } from '../render/drawing.js';
import { motif } from '../render/cosmetics.js';
import { prizeSound } from '../sound/effects.js';

const classic = {id:'classic', name:'Классика'};
const standard = {id:'standard', name:'Обычные'};
const bonusSkins = [
  ['live','Живые блобы',skinUnlocked,'Облачное королевство'],
  ['cosmic','Космос',cosmicUnlocked,'Звёздный архипелаг'],
  ['candy','Сладости',candyUnlocked,'Сладкая зима'],
];
let wardrobe = false, offer = null, frame;
function node(tag, name = '', text = '') {
  const el = document.createElement(tag);
  el.className = name;
  el.textContent = text;
  return el;
}
export function diamondIcon() {
  const img = node('img','diamond');
  img.src = 'assets/diamond.webp';
  img.alt = 'Алмазы';
  return img;
}
export function refreshBalance() {
  const value = diamonds().toLocaleString('ru-RU');
  $('balanceValue').textContent = $('shopBalance').textContent = value;
}
function blob(id, x, y, radius, value) {
  const j = createBlob(x,y,value);
  j.outfit = id;
  j.r = radius;
  j.hard = false;
  if (id === 'live') j.portraitMode = cloudFirst;
  if (id === 'kittens') { j.r *= .91; j.y += radius*.11; }
  draw(j);
}
export function drawSkin(canvas, id) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0,0,144,144);
  withContext(ctx, () => blob(id,72,72,65,id === 'live' ? 2 : id === 'cosmic' ? 32 : 4));
}
function thumbnail(id) {
  const canvas = node('canvas');
  canvas.width = 224;
  canvas.height = 180;
  canvas.setAttribute('aria-hidden','true');
  withContext(canvas.getContext('2d'), () => {
    if (isEffect(id) || id === 'standard') {
      const positions = [[51,52,29,-.45],[167,38,25,.26],[176,122,32,.46],[54,144,22,-.27],[102,88,54,.05]];
      positions.forEach(([x,y,r,a],i) => motif(id,x,y,r,[3,2,1,4,0][i],a));
    } else {
      blob(id,53,117,43,id === 'sport' ? 32 : id === 'harvest' ? 16 : 4);
      blob(id,168,122,45,id === 'sport' ? 256 : id === 'harvest' ? 128 : 8);
      blob(id,111,85,65,id === 'jewels' ? 16 : id === 'sport' ? 64 : 2);
    }
  });
  return canvas;
}
export function weeklyPreview() {
  const preview = node('span','crystalSet');
  preview.append(thumbnail(jewels.id), node('span','','Самоцветы + Сияние'), thumbnail(glitter.id));
  return preview;
}
function selected(id) {
  return isEffect(id) || id === 'standard' ? selectedEffects().includes(id) : selectedSkin() === id;
}
function effectNote() {
  const count = selectedEffects().length;
  return count > 1 ? 'Включено ' + count + ' · Выбор случайный' : 'Можно выбрать несколько эффектов';
}
function pick(item) {
  if (!equip(item.id)) return;
  showShelves(isEffect(item.id) || item.id === 'standard' ? effectNote() : 'Выбрано · ' + item.name);
}
function shelf(title, items) {
  const row = node('div','products');
  for (const item of items) {
    const {id, name, price} = item;
    const button = node('button','pack');
    button.dataset.pack = id;
    const tag = node('small');
    if (!price || owns(id)) {
      button.setAttribute('aria-pressed',String(selected(id)));
      const toggle = isEffect(id) || id === 'standard';
      tag.textContent = selected(id) ? (toggle ? '✓ Вкл.' : 'Выбрано') : (toggle ? 'Включить' : 'Выбрать');
    } else {
      tag.className = 'price';
      tag.append(diamondIcon(), String(price));
    }
    button.append(thumbnail(id), node('b','',name), tag);
    button.onclick = () => wardrobe || owns(id) ? pick(item) : showOffer(item);
    row.append(button);
  }
  $('shelves').append(node('h3','',title),row);
}
function hidePurchase() {
  $('purchaseReveal').hidden = true;
  $('purchaseArt').replaceChildren();
}

function showPurchase(item) {
  const message = isEffect(item.id) ? 'Эффект включён' : 'Скин выбран';
  showShelves((reduced.matches ? message : 'Куплено') + ' · ' + item.name);
  const pack = $('shelves').querySelector('[data-pack="' + item.id + '"]');
  pack.focus({preventScroll:true});
  if (reduced.matches) return;
  const art = $('purchaseArt');
  art.append(thumbnail(item.id));
  for (let i=0; i<10; i++) {
    const spark = node('i');
    spark.style.setProperty('--angle', (i*36+12)+'deg');
    spark.style.setProperty('--radius', (i%2 ? 31 : 37)+'cqw');
    art.append(spark);
  }
  $('purchaseName').textContent = item.name;
  $('purchaseStatus').textContent = '✓ ' + message;
  $('purchaseReveal').hidden = false;
  $('shopBalance').animate([{scale:'1'},{scale:'1.2',color:'#9b2eb8'},{scale:'1'}],{duration:480});
}

function showShelves(note = '') {
  hidePurchase();
  const scroll = $('stockroom').scrollTop;
  offer = null;
  if (frame) cancelAnimationFrame(frame);
  frame = undefined;
  refreshBalance();
  $('tryOn').hidden = true;
  $('stockroom').hidden = $('shopNote').hidden = $('shopTabs').hidden = false;
  $('shopTab').setAttribute('aria-pressed', String(!wardrobe));
  $('ownedTab').setAttribute('aria-pressed', String(wardrobe));
  $('shelves').replaceChildren();
  $('chapterShelf').hidden = !wardrobe;
  if (wardrobe) {
    const unlocked = items => items.filter(item => owns(item.id));
    shelf('Скины', [classic, ...unlocked([...skins, jewels])]);
    shelf('Эффекты', [standard, ...unlocked([...effects, glitter])]);
    for (const [id, name, available, area] of bonusSkins) {
      const button = $(id+'Skin');
      button.disabled = !available();
      button.setAttribute('aria-pressed', String(selected(id)));
      button.setAttribute('aria-label', name + (available() ? '' : ' · Пройди «' + area + '»'));
      $(id+'State').textContent = !available() ? 'Закрыто' : selected(id) ? 'Выбрано' : 'Выбрать';
      drawSkin($(id+'Preview'),id);
    }
  } else {
    shelf('Скины',skins);
    shelf('Эффекты',effects);
  }
  $('stockroom').scrollTop = scroll;
  $('shopNote').textContent = note || (wardrobe ? effectNote() : 'Нажми на набор для просмотра');
}
function demo(item) {
  const canvas = $('packDemo'), ctx = canvas.getContext('2d');
  const start = performance.now();
  let last = -Infinity;
  function paint(now) {
    if (!offer || !$('preferences').open) return;
    if (!reduced.matches) frame = requestAnimationFrame(paint);
    if (now - last < 33) return;
    last = now;
    const t = reduced.matches ? .92 : (now-start)/1000;
    ctx.clearRect(0,0,640,400);
    withContext(ctx, () => {
      if (!isEffect(item.id)) {
        const count = ['bakery','sakura'].includes(item.id) ? 8 : collectionLength(item.id);
        if (count) {
          for (let i=0;i<count;i++) {
            const row = Math.floor(i/4), columns = Math.min(4,count-row*4);
            const y = count === 8 ? 110+180*row : 68+132*row;
            blob(item.id,320+160*(i%4-(columns-1)/2),y,count === 8 ? 71 : 58,2**(i+1));
          }
          return;
        }
        for(let i=0;i<6;i++) {
          const y = 104 + 186 * Math.floor(i/3) + Math.sin(t*3+i)*6;
          blob(item.id, 121+199*(i%3),y,79,2**(i+1));
        }
      } else {
        const phase = t%1.6;
        if (phase < .36) {
          const d = 146-81*phase/.36;
          for (const side of [-1,1]) blob(selectedSkin(),320+side*d,200,64,4);
        } else {
          const age = (phase-.36)/1.24;
          blob(selectedSkin(),320,200,85+15*Math.exp(-age*8)*Math.sin(age*20),8);
          for (let n=0;n<16;n++) {
            const a=n*Math.PI/8, r=(1-Math.exp(-age*6))*(.84+.16*(n%2));
            const x=320+Math.cos(a)*(90+r*175), y=200+Math.sin(a)*(90+r*82);
            motif(item.id,x,y,(n%2?25:32)*Math.min(1,(1-age)*3),n,Math.sin(n+age*4)*.7);
          }
        }
      }
    });
  }
  paint(start);
}
function browseOffer(delta) {
  if (!offer) return;
  const list=isEffect(offer.id)?effects:skins;
  showOffer(list[(list.indexOf(offer)+delta+list.length)%list.length],true);
}
function showOffer(item,browsing=false) {
  if (frame) cancelAnimationFrame(frame);
  hidePurchase();
  offer = item;
  $('stockroom').hidden = $('shopNote').hidden = $('shopTabs').hidden = true;
  $('tryOn').hidden = false;
  $('packName').textContent = item.name;
  $('packInfo').textContent = item.description;
  const owned=owns(item.id);
  const missing = owned?0:item.price-diamonds();
  $('offerHint').hidden = missing <= 0;
  $('offerHint').replaceChildren();
  if (missing > 0) $('offerHint').append('Не хватает ' + missing.toLocaleString('ru-RU'), diamondIcon());
  if (owned) $('order').textContent=isEffect(item.id)?(selected(item.id)?'Выключить':'Включить'):'Выбрать';
  else $('order').replaceChildren('Купить за ', diamondIcon(), String(item.price));
  $('order').disabled = missing>0;
  demo(item);
  if (!browsing) $('shopBack').focus({preventScroll:true});
}
export function openShop(owned) {
  wardrobe = owned;
  showShelves();
  $('stockroom').scrollTop = 0;
}
export function refreshShop() {
  refreshBalance();
  if ($('preferences').open && !$('skinsPane').hidden) showShelves();
}
export function bindShop() {
  $('shopTab').onclick = () => openShop(false);
  $('ownedTab').onclick = () => openShop(true);
  $('shopClose').onclick = () => $('preferences').close();
  $('packPrev').onclick=()=>browseOffer(-1);
  $('packNext').onclick=()=>browseOffer(1);
  $('shopBack').onclick = () => showShelves();
  const reveal = $('purchaseReveal');
  reveal.onclick = hidePurchase;
  reveal.addEventListener('animationend', e => {
    if (e.animationName === 'packReveal') hidePurchase();
  });
  $('preferences').addEventListener('close', hidePurchase);
  $('order').onclick = () => {
    const item = offer;
    if (!item) return;
    if (owns(item.id)) return pick(item);
    if (!purchase(item.id)) {
      $('offerHint').hidden = false;
      $('offerHint').textContent = 'Покупка не выполнена. Проверь баланс и сохранение.';
      return;
    }
    equip(item.id);
    prizeSound();
    showPurchase(item);
  };
  for (const [id,name] of bonusSkins) $(id+'Skin').onclick = () => pick({id,name});
  $('preferences').addEventListener('cancel',e => {
    if (!$('skinsPane').hidden && offer) { e.preventDefault(); showShelves(); }
  });
}
