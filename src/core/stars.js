import { specialLevel } from './cloud.js';
// One gesture counts as one throw, including the double launcher.
// Maximum throws for two / three stars. Winning always earns the first.
const limits = [
  [48,36],[65,50],[80,55],[75,50],[80,55],[105,80],[90,65],[95,70],[120,90],
  [105,80],[95,70],[115,80],[110,80],[100,70],[90,65],[75,55],[95,65],[115,85],
  [115,85],[120,85],[115,85],[110,90],[135,100],[125,95],[115,85],[90,60],[120,90],
  [95,65],[90,65],[125,95],[110,80],[19,17],[105,75],[160,125],[95,75],[100,80],
  [110,80],[110,80],[100,80],[125,95],[145,120],[110,85],[130,100],[145,110],[115,85],
  [120,90],[130,100],[105,75],[160,115],[120,90],[155,120],[145,120],[200,140],[125,95],
];
export const starLimits = mode => specialLevel(mode)?.limits ?? limits[mode - 1];
export function rating(mode, shots) {
  const [two, three] = starLimits(mode);
  return shots <= three ? 3 : shots <= two ? 2 : 1;
}
