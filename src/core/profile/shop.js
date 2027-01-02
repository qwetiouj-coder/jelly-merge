import { petAction, migrateGarden, retireRooms, guideKey, withGifts } from '../pet.js';
import { products, isExtraSkin, isEffect, jewels, glitter } from '../catalog.js';
import { clouds, winter, lastLevel } from '../cloud.js';

export const levelGems = count => count > 0 ? 10 + (count - 1) * 5 : 0;

export function createShop(store, player, preferences, rewardHistory, stars) {
  const { readValue, saveValue, storageKey } = store;
  const { options, saveOptions } = preferences;
  let cosmicEarned = readValue('jelly.skin.cosmic', false) === true;
  const cosmicUnlocked = () => cosmicEarned;
  const candyUnlocked = () => player.winterCompleted === winter.levels.length;
  const skinUnlocked = () => player.cloudCompleted === clouds.length;

  // A purchase is a single write. Reconstruct the campaign portion from the
  // existing best results, so an upgrade credits old levels without a migration.
  const shopKey = 'jelly.shop.v1';
  function readOrders(fallback) {
    const raw = readValue(shopKey, fallback);
    const order = retireRooms(migrateGarden(raw));
    if (order!==raw) saveValue(shopKey,order);
    return order;
  }
  let orders = readOrders({owned: [], spent: 0});
  // The checkpoint may lag behind the wallet. Commit the total and the
  // highest paid milestone together so replaying a checkpoint cannot pay twice.
  const gemKey = 'jelly.endless.gems';
  let wallet = readValue(gemKey, { total: 0, run: '', paid: 0 });
  function creditEndless(run, before, after) {
    wallet = readValue(gemKey, wallet);
    const paid = wallet.run === run ? Math.max(before, wallet.paid) : before;
    const gain = Math.max(0, after - paid) * 2;
    if (gain) {
      wallet = { total: wallet.total + gain, run, paid: after };
      saveValue(gemKey, wallet);
    }
    return gain;
  }
  // The receipt is also the credit. Retrying a save cannot pay twice.
  const videoKey = 'jelly.video.gems';
  let receipts = readValue(videoKey, {});
  function videoBonus(mode, ultra) {
    if (!ultra?.firstWin || !Number.isInteger(mode) || mode < 1 || mode > lastLevel) return;
    const amount = levelGems(ultra.starsGained);
    if (!amount || amount !== ultra.diamonds || ultra.starsGained > stars(mode)) return;
    receipts = readValue(videoKey, receipts);
    if (receipts[mode]) return;
    return {
      amount,
      credit() {
        receipts = readValue(videoKey, receipts);
        if (receipts[mode]) return true;
        const next = {...receipts, [mode]: amount};
        if (!saveValue(videoKey, next)) return false;
        receipts = next;
        return true;
      },
    };
  }
  function diamonds() {
    let earned = rewardHistory().dailyGems + wallet.total;
    for (let mode = 1; mode <= lastLevel; mode++) {
      earned += levelGems(stars(mode)) + (receipts[mode] || 0);
    }
    return Math.max(0, earned - orders.spent);
  }
  function owns(id) {
    if (id === jewels.id || id === glitter.id) return !!rewardHistory().crystalDay;
    return orders.owned.includes(id);
  }
  // Only gameplay mood is buffered. Reapply pending timestamps to the latest
  // profile so a purchase or a change in another tab cannot be overwritten.
  const plays = [];
  let timer, pendingPet;
  function flushPlays() {
    if (!plays.length) return;
    clearTimeout(timer);
    timer = undefined;
    const latest = readOrders(orders);
    let pet = latest.pet;
    if (pet && pet.played === orders.pet.played && pet.mood === orders.pet.mood && pet.fed === orders.pet.fed) {
      pet = {...pet, mood:pendingPet.mood, played:pendingPet.played};
    } else for (const now of plays) {
      if (!pet || now < (pet.played ?? pet.fed)) continue;
      pet = petAction(pet,{type:'play'},now).pet;
    }
    const next = {...latest,pet};
    if (pet !== latest.pet && !saveValue(shopKey,next)) {
      // Keep the pending gain for the next action or lifecycle flush.
      // Do not spin a retry timer when storage is disabled.
      return false;
    }
    orders = next;
    pendingPet = undefined;
    plays.length = 0;
  }
  function recordPlay() {
    if (!orders.pet || !stars(1)) return;
    const now = Date.now();
    const change = petAction(pendingPet ?? orders.pet,{type:'play'},now);
    if (!change) return;
    pendingPet = change.pet;
    plays.push(now);
    // Only prolonged storage failure can reach this bound.
    if (plays.length > 128) plays.shift();
    timer ??= setTimeout(flushPlays,3000);
  }
  function purchase(id) {
    if (flushPlays() === false) return false;
    const product = products.find(item => item.id === id);
    orders = readOrders(orders);
    if (!product || owns(id) || diamonds() < product.price) return false;
    const next = {...orders, spent: orders.spent + product.price, owned: [...orders.owned, id]};
    if (!saveValue(shopKey, next)) return false;
    orders = next;
    return true;
  }
  function getPet() { return withGifts(pendingPet ?? orders.pet,rewardHistory().dragon); }
  function updatePet(action) {
    if (!stars(1) || flushPlays() === false) return false;
    orders = readOrders(orders);
    const phase=action.expectedCost===0 ? readValue(guideKey,'done') : 'done';
    const change = petAction(getPet(), action, Date.now(), phase);
    if (action.expectedCost!==undefined && action.expectedCost!==change?.cost) return false;
    if (!change || (change.cost && change.cost > diamonds())) return false;
    const next = {...orders, spent:orders.spent + change.cost, pet:change.pet};
    if (!saveValue(shopKey, next)) return false;
    orders = next;
    return true;
  }
  function selectedEffects() {
    const ids = options.effectIds.filter(id => id === 'standard' || (isEffect(id) && owns(id)));
    return ids.length ? [...new Set(ids)] : ['standard'];
  }
  function equip(id) {
    if (isEffect(id) || id === 'standard') {
      if (id !== 'standard' && !owns(id)) return false;
      const ids = selectedEffects();
      // The automatic default gives way to the first pack. It can be added back explicitly.
      if (ids.includes(id)) options.effectIds = ids.filter(key => key !== id);
      else if (ids[0] === 'standard' && !options.effectIds.includes('standard')) options.effectIds = [id];
      else options.effectIds = [...ids,id];
    } else {
      if (!(id === 'classic' || (id === 'candy' && candyUnlocked()) ||
          (id === 'live' && skinUnlocked()) || (id === 'cosmic' && cosmicUnlocked()) ||
          (isExtraSkin(id) && owns(id)))) return false;
      options.faces = id === 'live';
      options.cosmic = id === 'cosmic';
      options.candy = id === 'candy';
      if (isExtraSkin(id)) options.skin = id;
      else delete options.skin;
    }
    saveOptions();
    return true;
  }
  function selectedSkin() {
    if (owns(options.skin)) return options.skin;
    if (options.candy && candyUnlocked()) return 'candy';
    if (options.faces && skinUnlocked()) return 'live';
    return options.cosmic && cosmicUnlocked() ? 'cosmic' : 'classic';
  }
  function unlockCosmic() {
    if (cosmicUnlocked()) return false;
    cosmicEarned = true;
    saveValue('jelly.skin.cosmic', true);
    return true;
  }

  function refreshOrders(key) {
    if (key === storageKey(videoKey)) receipts = readValue(videoKey, receipts);
    if (key === storageKey(gemKey)) wallet = readValue(gemKey, wallet);
    if (key === storageKey(shopKey) && flushPlays() !== false) orders = readOrders(orders);
  }

  return { recordPlay, flushPlays, getPet, updatePet, diamonds, videoBonus, creditEndless, owns, purchase, selectedEffects, equip, selectedSkin, unlockCosmic,
    skinUnlocked, cosmicUnlocked, candyUnlocked, refreshOrders };
}
