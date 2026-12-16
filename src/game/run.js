import { CARDS, RARITY_WEIGHT, RARITY_PRICE, makeCard, rewardPool } from '../data/cards.js';
import {
  CHARACTERS, starterCards, characterNerve, characterHoard, characterVengeance,
} from '../data/characters.js';
import { ENEMIES, enemiesFor } from '../data/enemies.js';
import { RELICS, RELIC_VALUES } from '../data/relics.js';
import { applyMastery } from '../data/mastery.js';
import { EVENTS } from '../data/events.js';
import { HEAT_VALUES, heatHas } from '../data/heat.js';
import { chance, pick, sample, weightedPick, randInt, shuffle } from '../core/rng.js';

export const ACTS = 3;
export const BOSS_FLOOR = 5;
export const START_HP = 6;
export const REST_HEAL = 4;
export const REST_SANITY = 15;
export const ACT_SANITY = 25;
export const ACT_PRICE_STEP = 0.3;
export const REROLL_PRICE = 20;
export const REROLL_STEP = 15;
export const UPGRADE_PRICE = 60;
export const HEAL_PRICE = 30;
export const REMOVE_PRICE = 50;
export const REMOVE_STEP = 25;

export function newRun({
  character = 'regular', unlocked = [], locked = { cards: [], relics: [] }, mastery = 0, heat = 0, ai = 'normal',
} = {}) {
  const id = CHARACTERS[character] ? character : 'regular';
  const starter = CHARACTERS[id];
  const run = {
    character: id,
    hp: starter.hp,
    maxHp: starter.hp,
    coins: starter.coins,
    sanity: 100,
    deck: starterCards(id, unlocked).map((cardId) => makeCard(cardId)),
    relics: [],
    locked,
    heat,
    ai,
    act: 0,
    floor: 0,
    removals: 0,
    recentEnemies: [],
    seenEvents: [],
    photoSpent: false,
    bossKills: 0,
    map: null,
    mapPos: null,
    path: [],
    stats: { duels: 0, coins: 0, shotsTaken: 0, shotsDealt: 0, startedAt: Date.now() },
  };
  applyMastery(run, mastery, addRelic);
  if (heatHas(heat, 'curse')) run.deck.push(makeCard('tremor'));
  run.map = genActMap(run);
  return run;
}

const NODE_WEIGHTS = [
  { value: 'duel', weight: 36 },
  { value: 'event', weight: 24 },
  { value: 'shop', weight: 15 },
  { value: 'rest', weight: 15 },
  { value: 'elite', weight: 14 },
];

function floorWidth(f) {
  if (f === BOSS_FLOOR) return 1;
  if (f === BOSS_FLOOR - 1) return 2;
  if (f === 0) return 3;
  return 3 + randInt(2);
}

function crosses(edgeList, i, j) {
  return edgeList.some(([k, l]) => (i < k && j > l) || (i > k && j < l));
}

function nearestIndex(row, x) {
  let best = 0;
  for (let i = 1; i < row.length; i++) if (Math.abs(row[i].x - x) < Math.abs(row[best].x - x)) best = i;
  return best;
}

function assignTypes(run, row, f) {
  if (f === BOSS_FLOOR) {
    row[0].type = 'boss';
    row[0].enemyId = enemiesFor(run.act, 'boss')[0];
    return;
  }
  if (f === BOSS_FLOOR - 1) {
    const types = shuffle(['rest', 'shop']);
    row.forEach((n, i) => { n.type = types[i]; });
    return;
  }
  const normals = shuffle(enemiesFor(run.act, 'normal').slice());
  const elites = shuffle(enemiesFor(run.act, 'elite').slice());
  let ni = 0;
  let ei = 0;
  const used = new Set();
  for (const n of row) {
    const allowed = NODE_WEIGHTS.filter((w) => (w.value !== 'elite' || f >= 2)
      && (w.value !== 'rest' || f !== BOSS_FLOOR - 2)
      && (w.value === 'duel' || w.value === 'event' || !used.has(w.value)));
    n.type = f === 0 ? 'duel' : weightedPick(allowed);
    used.add(n.type);
  }
  if (f === 2 && !row.some((n) => n.type === 'rest')) {
    const spot = row.find((n) => n.type === 'event') || row[randInt(row.length)];
    spot.type = 'rest';
  }
  if (!row.some((n) => n.type === 'duel' || n.type === 'elite')) row.find((n) => n.type !== 'rest').type = 'duel';
  for (const n of row) {
    if (n.type === 'duel') n.enemyId = normals[ni++ % normals.length];
    if (n.type === 'elite') n.enemyId = elites[ei++ % elites.length];
  }
}

export function genActMap(run) {
  const floors = [];
  let id = 0;
  for (let f = 0; f <= BOSS_FLOOR; f++) {
    const n = floorWidth(f);
    const row = [];
    for (let i = 0; i < n; i++) {
      const base = n === 1 ? 0.5 : 0.08 + (0.84 * i) / (n - 1);
      const jitter = n === 1 ? 0 : (Math.random() - 0.5) * 0.08;
      row.push({ id: `a${run.act}n${id++}`, floor: f, x: base + jitter, type: null, enemyId: null });
    }
    assignTypes(run, row, f);
    floors.push(row);
  }
  const edges = {};
  for (let f = 0; f < BOSS_FLOOR; f++) {
    const a = floors[f];
    const b = floors[f + 1];
    const list = [];
    const add = (i, j) => {
      if (list.some(([x, y]) => x === i && y === j)) return;
      list.push([i, j]);
    };
    if (f + 1 === BOSS_FLOOR - 1) a.forEach((u, i) => b.forEach((v, j) => add(i, j)));
    a.forEach((u, i) => add(i, nearestIndex(b, u.x)));
    b.forEach((v, j) => {
      if (!list.some(([, y]) => y === j)) add(nearestIndex(a, v.x), j);
    });
    a.forEach((u, i) => {
      if (!chance(0.75)) return;
      const j0 = nearestIndex(b, u.x);
      const j = j0 + (chance(0.5) ? 1 : -1);
      if (j < 0 || j >= b.length || crosses(list, i, j)) return;
      add(i, j);
    });
    for (const u of a) edges[u.id] = [];
    for (const [i, j] of list) edges[a[i].id].push(b[j].id);
  }
  return { floors, edges };
}

export function findNode(run, nodeId) {
  for (const row of run.map.floors) {
    const n = row.find((x) => x.id === nodeId);
    if (n) return n;
  }
  return null;
}

export function genChoices(run) {
  if (!run.mapPos) return run.map.floors[0];
  return (run.map.edges[run.mapPos] || []).map((id) => findNode(run, id));
}

export function enterNode(run, node) {
  run.mapPos = node.id;
  run.path.push(node.id);
  run.floor = node.floor;
  if (node.enemyId) {
    run.recentEnemies.push(node.enemyId);
    if (run.recentEnemies.length > 3) run.recentEnemies.shift();
  }
}

export function advanceFloor(run) {
  run.floor++;
}

export function rollRarity(boost = 0) {
  return weightedPick([
    { value: 'common', weight: RARITY_WEIGHT.common - boost * 2 },
    { value: 'uncommon', weight: RARITY_WEIGHT.uncommon + boost },
    { value: 'rare', weight: RARITY_WEIGHT.rare + boost },
  ]);
}

export function cardPool(run) {
  return rewardPool(run.locked.cards, run.character);
}

export function randomCardId(run, rarity) {
  const pool = cardPool(run).filter((id) => CARDS[id].rarity === rarity);
  return pick(pool);
}

export function rewardCards(run, tier) {
  const boost = tier === 'boss' ? 20 : tier === 'elite' ? 10 : run.act * 4;
  const ids = new Set();
  let guard = 0;
  while (ids.size < 3 && guard++ < 50) ids.add(randomCardId(run, rollRarity(boost)));
  return [...ids].map((id) => makeCard(id, run.act >= 2 && chance(0.15)));
}

export function availableRelics(run) {
  return Object.keys(RELICS).filter((id) => !run.relics.includes(id) && !run.locked.relics.includes(id));
}

export function randomRelic(run, preferRare = false, onlyRare = false) {
  let pool = availableRelics(run);
  if (onlyRare && pool.some((id) => RELICS[id].rarity === 'rare')) pool = pool.filter((id) => RELICS[id].rarity === 'rare');
  if (!pool.length) return null;
  return weightedPick(pool.map((id) => ({
    value: id,
    weight: RELICS[id].rarity === 'rare' ? (preferRare ? 30 : 8) : RELICS[id].rarity === 'uncommon' ? 25 : 35,
  })));
}

export function relicChoices(run, n = 3) {
  const out = new Set();
  let guard = 0;
  while (out.size < n && guard++ < 60) {
    const id = randomRelic(run, true);
    if (!id) break;
    out.add(id);
  }
  return [...out];
}

export function addRelic(run, id) {
  run.relics.push(id);
  if (id === 'cross') {
    run.maxHp += 1;
    run.hp += 1;
  }
}

export function heal(run, amount) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + amount);
  return run.hp - before;
}

export function restHeal(run) {
  return heatHas(run.heat, 'rest') ? HEAT_VALUES.restHeal : REST_HEAL;
}

export function priceScale(run) {
  return (1 + ACT_PRICE_STEP * run.act) * (heatHas(run.heat, 'prices') ? HEAT_VALUES.prices : 1);
}

export function scaledPrice(run, base) {
  return Math.round(base * priceScale(run));
}

export function restoreSanity(run, amount) {
  const before = run.sanity;
  run.sanity = Math.min(100, run.sanity + amount);
  return run.sanity - before;
}

export function photoAvailable(run) {
  return run.relics.includes('photo') && !run.photoSpent;
}

export function damage(run, amount) {
  if (run.hp - amount <= 0 && photoAvailable(run)) {
    run.photoSpent = true;
    run.hp = 1;
    return false;
  }
  run.hp = Math.max(0, run.hp - amount);
  return run.hp <= 0;
}

export function duelOptions(run, enemyId) {
  return {
    hp: run.hp,
    maxHp: run.maxHp,
    deck: run.deck,
    relics: run.relics,
    enemyId,
    sanity: run.sanity,
    photo: photoAvailable(run),
    chaos: !!CHARACTERS[run.character].chaos,
    blind: !!CHARACTERS[run.character].blind,
    nerve: characterNerve(run.character),
    hoard: characterHoard(run.character),
    vengeance: characterVengeance(run.character),
    cardPool: cardPool(run),
    heat: run.heat,
  };
}

export function finishDuel(run, duel, tier) {
  run.hp = duel.player.hp;
  run.sanity = duel.sanity;
  if (duel.photoUsed) run.photoSpent = true;
  run.stats.duels++;
  if (duel.winner !== 'player') return { won: false };
  if (tier === 'boss') run.bossKills++;
  let coins = duel.pot;
  if (heatHas(run.heat, 'pot')) coins = Math.round(coins * HEAT_VALUES.pot);
  if (run.relics.includes('goldtooth')) coins = Math.round(coins * (1 + RELIC_VALUES.goldtooth));
  let jackpot = null;
  if (run.relics.includes('jackpot')) {
    jackpot = chance(RELIC_VALUES.jackpot) ? 'win' : 'lose';
    coins = jackpot === 'win' ? coins * 2 : Math.floor(coins / 2);
  }
  run.coins += coins;
  run.stats.coins += coins;
  let healed = 0;
  if (run.relics.includes('flask')) healed = heal(run, 1);
  return { won: true, coins, healed, jackpot, cards: rewardCards(run, tier) };
}

export function completeBoss(run) {
  if (run.act >= ACTS - 1) return { victory: true };
  run.act++;
  run.floor = 0;
  run.recentEnemies = [];
  run.mapPos = null;
  run.path = [];
  run.map = genActMap(run);
  const healed = heal(run, heatHas(run.heat, 'rest') ? Math.ceil(run.maxHp * HEAT_VALUES.actHeal) : run.maxHp);
  const calmed = restoreSanity(run, ACT_SANITY);
  return { victory: false, healed, calmed };
}

function shopGoods(run) {
  const cards = [];
  const ids = new Set();
  let guard = 0;
  while (cards.length < 4 && guard++ < 50) {
    const rarity = rollRarity(run.act * 5);
    const id = randomCardId(run, rarity);
    if (!id || ids.has(id)) continue;
    ids.add(id);
    cards.push({ card: makeCard(id), price: scaledPrice(run, RARITY_PRICE[rarity] + randInt(11) - 5), sold: false });
  }
  const relics = [];
  const pool = availableRelics(run);
  for (const id of sample(pool, Math.min(2, pool.length))) relics.push({ id, price: scaledPrice(run, RELICS[id].price), sold: false });
  return { cards, relics };
}

export function shopStock(run) {
  return {
    ...shopGoods(run),
    removePrice: scaledPrice(run, REMOVE_PRICE + REMOVE_STEP * run.removals),
    healPrice: scaledPrice(run, HEAL_PRICE),
    upgradePrice: scaledPrice(run, UPGRADE_PRICE),
    rerollPrice: scaledPrice(run, REROLL_PRICE),
    healUsed: false,
    removeUsed: false,
    upgradeUsed: false,
  };
}

export function rerollShop(run, stock) {
  if (run.coins < stock.rerollPrice) return false;
  run.coins -= stock.rerollPrice;
  Object.assign(stock, shopGoods(run));
  stock.rerollPrice += scaledPrice(run, REROLL_STEP);
  return true;
}

export function removeCard(run, uid) {
  run.deck = run.deck.filter((c) => c.uid !== uid);
}

export function upgradableCards(run) {
  return run.deck.filter((c) => !c.up && CARDS[c.id].rarity !== 'curse');
}

export function pickEvent(run) {
  const pool = Object.keys(EVENTS).filter((id) => !run.seenEvents.includes(id));
  const id = pick(pool.length ? pool : Object.keys(EVENTS));
  run.seenEvents.push(id);
  return id;
}

export function eventOptionAvailable(run, eventId, option) {
  const cost = EVENTS[eventId].cost?.[option] || 0;
  if (run.coins < cost) return false;
  if (eventId === 'gunsmith' && option === 'upgrade' && !upgradableCards(run).length) return false;
  if (eventId === 'confession' && option === 'confess' && run.deck.length <= 5) return false;
  if (eventId === 'debt' && option === 'sign' && run.maxHp <= 3) return false;
  if (eventId === 'mirror' && option === 'look' && run.hp <= 1) return false;
  if (eventId === 'lifebet' && option === 'sell' && (run.maxHp <= 3 || !availableRelics(run).length)) return false;
  return true;
}

export function resolveEvent(run, eventId, option) {
  const cost = EVENTS[eventId].cost?.[option] || 0;
  run.coins -= cost;
  const key = `${eventId}.${option}`;
  switch (key) {
    case 'stranger.play':
      if (chance(1 / 6)) {
        const dead = damage(run, 2);
        return { text: 'stranger.lose', dead, shot: true };
      }
      run.coins += 55;
      return { text: 'stranger.win', coins: 55, click: true };
    case 'gunsmith.upgrade':
      return { text: 'gunsmith.done', pick: 'upgrade' };
    case 'cardtable.buy': {
      const card = makeCard(randomCardId(run, chance(0.35) ? 'rare' : 'uncommon'));
      run.deck.push(card);
      return { text: 'cardtable.done', card };
    }
    case 'flask.drink':
      if (chance(0.6)) return { text: 'flask.good', healed: heal(run, 2) };
      return { text: 'flask.bad', dead: damage(run, 1) };
    case 'body.search': {
      const relic = randomRelic(run);
      if (relic) addRelic(run, relic);
      run.deck.push(makeCard('tremor'));
      return { text: 'body.done', relic };
    }
    case 'confession.confess':
      restoreSanity(run, 25);
      return { text: 'confession.done', pick: 'remove' };
    case 'debt.sign':
      run.coins += 100;
      run.maxHp -= 1;
      run.hp = Math.min(run.hp, run.maxHp);
      return { text: 'debt.done' };
    case 'mirror.look':
      damage(run, 1);
      return { text: 'mirror.done', pick: 'duplicate' };
    case 'bet.bet':
      if (chance(0.5)) {
        run.coins += 60;
        return { text: 'bet.win' };
      }
      return { text: 'bet.lose' };
    case 'doctor.treat':
      return { text: 'doctor.done', healed: heal(run, 3) };
    case 'lifebet.sell': {
      run.maxHp -= 1;
      run.hp = Math.min(run.hp, run.maxHp);
      const relic = randomRelic(run, true, true);
      if (relic) addRelic(run, relic);
      return { text: 'lifebet.done', relic };
    }
    default:
      return { text: 'leave' };
  }
}

export function applyPick(run, kind, uid) {
  const card = run.deck.find((c) => c.uid === uid);
  if (!card) return;
  if (kind === 'upgrade') card.up = true;
  if (kind === 'remove') removeCard(run, uid);
  if (kind === 'duplicate') run.deck.push(makeCard(card.id, card.up));
}

export function enemyDef(id) {
  return ENEMIES[id];
}
