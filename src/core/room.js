// Floor coordinates are percentages of one screen. The left half spans -100 to 0. The y coordinate
// marks the foot of a piece so depth ordering survives changes in aspect ratio.
export const furniture = {
  // Rail slopes measured in each sprite, from the front post to its two neighbours.
  bed:      {name:'Лесная',  cost:8,  width:34, x:24, y:58, rails:[.58,.51]},
  daisyBed: {name:'Ромашка', cost:8,  width:34, x:72, y:36, rails:[.58,.48]},
  moonBed:  {name:'Лунная', cost:10, width:34, x:25, y:28, rails:[.55,.45]},
  berryBed: {name:'Ягодка', cost:10, width:34, x:71, y:74, rails:[.61,.47]},
};

// Old placements stay in saves while the corresponding art is retired.
const legacyWidths = {
  stand:24, rug:58, chair:34, shelf:32, plant:21, sofa:49, piano:39, clock:19,
  aquarium:24, lamp:21, roseSofa:50, cloudRug:58, kitten:26,
};
export const visiblePieces = pieces =>
  Object.entries(pieces).filter(([id])=>Object.hasOwn(furniture,id));

export const finishes = {
  wall:[['Мята',0],['Румянец',5],['Сирень',5]],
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
    const legacy=Object.hasOwn(legacyWidths,id);
    if ((!legacy && !Object.hasOwn(furniture,id)) || !ownsRoomItem(p,id) || !a) return false;
    const edge=(legacy?legacyWidths[id]:furniture[id].width)/2;
    const rug=legacy ? id==='rug' || id==='cloudRug' : furniture[id].rug;
    return (a.flip===undefined || typeof a.flip==='boolean') && Number.isFinite(a.x) && a.x>=edge-100 && a.x<=100-edge &&
      Number.isFinite(a.y) && a.y>=(rug?54:16) && a.y<=95;
  });
}
