// Outer glass bounds in the same 360 × 710 coordinates as the launcher.
export const vessels = [
  { x:96,  y:244, w:108, h:92,  target:32 },
  { x:264, y:244, w:108, h:92,  target:32 },
  { x:180, y:365, w:122, h:104, target:64 },
  { x:102, y:509, w:128, h:130, target:128 },
  { x:258, y:509, w:128, h:130, target:128 },
];
export const glassWidth = 10;
export const createVessels = () => vessels.map(()=>null);
export const inside = (v,x,y) => Math.abs(x-v.x)<v.w/2-glassWidth &&
  y>=v.y && y<=v.y+v.h-glassWidth;
