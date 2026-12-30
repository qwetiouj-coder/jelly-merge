import { Mode } from '../modes.js';
import { session } from '../state.js';

export const tools = [
  { level: 5, name: 'нож', icon: 'knife' },
  { level: 7, name: 'молот', icon: 'hammer' },
  { level: 9, name: 'магнит', icon: 'magnet' },
];

// Both main maps use local level numbers. Unlocks only occur in Ocean.
export const levelTool = level => tools.find(t => level === t.level || level === t.level + 10);

export function createInventory({ readValue, saveValue, storageKey }, player) {
  const inventory = readValue('jtools', null);
  const savedTools = inventory?.stock ?? inventory;
  const receipts = inventory?.stock ? inventory : { day: 0, claims: 0, gifts: 0, medals: 0 };
  player.stock = savedTools ? [savedTools[0], savedTools[1], savedTools[2] ?? 3] : [3, 3, 3];

  function rewardHistory() {
    const { day, claims, gifts, medals } = receipts;
    return { day, claims, gifts, medals, dragon:{...receipts.dragon},
      lastDaily: receipts.lastDaily ?? 0, dailyStreak: receipts.dailyStreak ?? 0,
      bestStreak: receipts.bestStreak ?? 0, dailyWins: receipts.dailyWins ?? 0,
      dailyGems: receipts.dailyGems ?? 0, crystalDay: receipts.crystalDay ?? 0 };
  }

  let inventoryRevision = 0;
  const stockChanges = () => inventoryRevision;
  function saveStock() {
    inventoryRevision++;
    saveValue('jtools', receipts.stock ? { ...rewardHistory(), stock: player.stock } : player.stock);
  }

  // The receipt and the awarded tools must land in the same localStorage write.
  function collectReward(history, amounts) {
    const stock = player.stock.map((n, i) => n + amounts[i]);
    if (!saveValue('jtools', { ...history, stock })) return false;
    Object.assign(receipts, history, { stock });
    player.stock = stock;
    inventoryRevision++;
    return true;
  }

  function toolCount() {
    if (session.mode === Mode.ENDLESS || session.blitz || session.daily) return 0;
    // Only consecutive Ocean progress unlocks tools, even on the open test map.
    const level = player.completed + 1;
    return tools.filter(tool => tool.level <= level).length;
  }
  function grantTool(level) {
    const tool = levelTool(level);
    if (!tool) return;
    player.stock[tools.indexOf(tool)]++;
    saveStock();
    return tool;
  }

  // A second open tab can collect a gift while this one is in the game.
  function refreshStock(key) {
    if (key !== storageKey('jtools')) return;
    const updated = readValue('jtools', null);
    if (!updated?.stock) return;
    Object.assign(receipts, updated);
    player.stock = updated.stock;
    inventoryRevision++;
  }

  return { rewardHistory, stockChanges, saveStock, collectReward, toolCount, grantTool, refreshStock };
}
