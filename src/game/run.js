import { CARDS, STARTER_DECK, RARITY_WEIGHT, RARITY_PRICE, makeCard, rewardPool } from '../data/cards.js';
import { ENEMIES, enemiesFor } from '../data/enemies.js';
import { RELICS, RELIC_VALUES } from '../data/relics.js';
import { EVENTS } from '../data/events.js';
import { chance, pick, sample, weightedPick, randInt } from '../core/rng.js';

export const ACTS = 3;
export const BOSS_FLOOR = 5;
export const START_HP = 6;
export const REST_HEAL = 3;

export function newRun() {
  return {
    hp: START_HP,
    maxHp: START_HP,
    coins: 25,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [],
    act: 0,
    floor: 0,
    removals: 0,
    recentEnemies: [],
    seenEvents: [],
    stats: { duels: 0, coins: 0, shotsTaken: 0, shotsDealt: 0, startedAt: Date.now() },
  };
}

function pickEnemy(run, tier) {
  const pool = enemiesFor(run.act, tier);
  const fresh = pool.filter((id) => !run.recentEnemies.includes(id));
  return pick(fresh.length ? fresh : pool);
}

const NODE_WEIGHTS = [
  { value: 'duel', weight: 46 },
  { value: 'event', weight: 22 },
  { value: 'shop', weight: 12 },
  { value: 'rest', weight: 9 },
  { value: 'elite', weight: 14 },
];

export function genChoices(run) {
  const f = run.floor;
  if (f === BOSS_FLOOR) return [{ type: 'boss', enemyId: enemiesFor(run.act, 'boss')[0] }];
  if (f === BOSS_FLOOR - 1) return [{ type: 'rest' }, { type: 'shop' }];
  if (f === 0) {
    const pool = enemiesFor(run.act, 'normal');
    return sample(pool, 2).map((enemyId) => ({ type: 'duel', enemyId }));
  }
  const nodes = [];
  const used = new Set();
  let guard = 0;
  while (nodes.length < 3 && guard++ < 50) {
    const type = weightedPick(NODE_WEIGHTS.filter((w) => w.value !== 'elite' || f >= 2));
    if (type !== 'duel' && used.has(type)) continue;
    if (type === 'duel') {
      const enemyId = pickEnemy(run, 'normal');
      if (nodes.some((n) => n.enemyId === enemyId)) continue;
      nodes.push({ type, enemyId });
    } else if (type === 'elite') {
      nodes.push({ type, enemyId: pickEnemy(run, 'elite') });
    } else {
      nodes.push({ type });
    }
    used.add(type);
  }
  if (!nodes.some((n) => n.type === 'duel' || n.type === 'elite')) {
    nodes[randInt(nodes.length)] = { type: 'duel', enemyId: pickEnemy(run, 'normal') };
  }
  return nodes;
}

export function enterNode(run, node) {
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

export function randomCardId(rarity) {
  const pool = rewardPool().filter((id) => CARDS[id].rarity === rarity);
  return pick(pool);
}

export function rewardCards(run, tier) {
  const boost = tier === 'boss' ? 20 : tier === 'elite' ? 10 : run.act * 4;
  const ids = new Set();
  let guard = 0;
  while (ids.size < 3 && guard++ < 50) ids.add(randomCardId(rollRarity(boost)));
  return [...ids].map((id) => makeCard(id, run.act >= 2 && chance(0.15)));
}

export function availableRelics(run) {
  return Object.keys(RELICS).filter((id) => !run.relics.includes(id));
}

export function randomRelic(run, preferRare = false) {
  const pool = availableRelics(run);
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

export function damage(run, amount) {
  run.hp = Math.max(0, run.hp - amount);
  return run.hp <= 0;
}

export function finishDuel(run, duel, tier) {
  run.hp = duel.player.hp;
  run.stats.duels++;
  if (duel.winner !== 'player') return { won: false };
  let coins = duel.pot;
  if (run.relics.includes('goldtooth')) coins = Math.round(coins * (1 + RELIC_VALUES.goldtooth));
  run.coins += coins;
  run.stats.coins += coins;
  let healed = 0;
  if (run.relics.includes('flask')) healed = heal(run, 1);
  return { won: true, coins, healed, cards: rewardCards(run, tier) };
}

export function completeBoss(run) {
  if (run.act >= ACTS - 1) return { victory: true };
  run.act++;
  run.floor = 0;
  run.recentEnemies = [];
  const healed = heal(run, run.maxHp);
  return { victory: false, healed };
}

export function shopStock(run) {
  const cards = [];
  const ids = new Set();
  let guard = 0;
  while (cards.length < 4 && guard++ < 50) {
    const rarity = rollRarity(run.act * 5);
    const id = randomCardId(rarity);
    if (ids.has(id)) continue;
    ids.add(id);
    cards.push({ card: makeCard(id), price: RARITY_PRICE[rarity] + randInt(11) - 5, sold: false });
  }
  const relics = [];
  const pool = availableRelics(run);
  for (const id of sample(pool, Math.min(2, pool.length))) relics.push({ id, price: RELICS[id].price, sold: false });
  return { cards, relics, removePrice: 50 + 25 * run.removals, healPrice: 30, healUsed: false, removeUsed: false };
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
      const card = makeCard(randomCardId(chance(0.35) ? 'rare' : 'uncommon'));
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
