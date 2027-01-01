// Floor coordinates are percentages of one screen. The left half spans -100 to 0. The y coordinate
// marks the foot of a piece so depth ordering survives changes in aspect ratio.
export const furniture = {
  bed:   {name:'Кровать', cost:8, width:34, x:24, y:58},
  stand: {name:'Тумбочка', cost:5, width:24, x:78, y:37},
  rug:   {rug:true, name:'Коврик', cost:3, width:58, x:51, y:88},
  chair: {name:'Кресло', cost:9, width:34, x:76, y:74, tab:'cozy'},
  shelf: {name:'Стеллаж', cost:12, width:32, x:19, y:30, tab:'cozy'},
  plant: {name:'Фикус', cost:5, width:21, x:51, y:29, tab:'cozy'},
  sofa:     {name:'Диван', cost:14, width:49, x:47, y:54, tab:'lounge'},
  piano:    {name:'Пианино', cost:16, width:39, x:78, y:36, tab:'lounge'},
  clock:    {name:'Часы', cost:9, width:19, x:13, y:26, tab:'lounge'},
  aquarium: {name:'Аквариум', cost:12, width:24, x:82, y:64, tab:'decor'},
  lamp:     {name:'Торшер', cost:7, width:21, x:19, y:46, tab:'decor'},
  moonBed: {name:'Лунная кровать', cost:10, width:40, x:22, y:45, tab:'dream'},
  roseSofa: {name:'Диван «Роза»', cost:14, width:50, x:72, y:33, tab:'dream'},
  cloudRug: {name:'Ковёр «Облако»', cost:5, width:58, x:52, y:87, tab:'dream', rug:true},
  kitten:   {name:'Котёнок', cost:10, width:26, x:42, y:82, tab:'decor'},
};
export const finishes = {
  wall:[['Ромашки',0],['Сердечки',5],['Сирень',5]],
  floor:[['Медовый дуб',0],['Орех',4],['Светлый ясень',4]],
};
export function roomCost(id) {
  if (Object.hasOwn(furniture,id)) return furniture[id].cost;
  const match=/^(wall|floor)([0-2])$/.exec(id);
  return match && finishes[match[1]][+match[2]][1];
}
export const ownsRoomItem=(p,id)=>roomCost(id)===0 || p.owned.includes('room:'+id);
export function roomDraft(p) {
  const {wall=0,floor=0,pieces={}}=p.room || {};
  return {wall,floor,pieces:{...pieces}};
}
export function validRoom(room,p) {
  if (!room || !room.pieces || typeof room.pieces!=='object' || Array.isArray(room.pieces)) return false;
  for (const key of ['wall','floor']) {
    const n=room[key];
    if (!Number.isInteger(n) || !finishes[key][n] || !ownsRoomItem(p,key+n)) return false;
  }
  return Object.entries(room.pieces).every(([id,a])=>{
    if (!Object.hasOwn(furniture,id) || !ownsRoomItem(p,id) || !a) return false;
    const edge=furniture[id].width/2;
    return (a.flip===undefined || typeof a.flip==='boolean') && Number.isFinite(a.x) && a.x>=edge-100 && a.x<=100-edge &&
      Number.isFinite(a.y) && a.y>=(furniture[id].rug?54:16) && a.y<=95;
  });
}
