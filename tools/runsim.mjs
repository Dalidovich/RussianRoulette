import { Duel } from '../src/game/duel.js';
import { runAiTurn, enemyOpts } from '../src/game/ai.js';
import { EVENTS } from '../src/data/events.js';
import * as R from '../src/game/run.js';

const N = Number(process.argv[2] || 2000);
const CHARACTER = process.argv[3] || 'regular';
const UNLOCKED = (process.env.UNLOCKED || '').split(',').filter(Boolean);
const MASTERY = Number(process.env.MASTERY || 0);
const ENEMY_AI = process.env.AI || 'normal';
const PLAYER_AI = process.env.PLAYER_AI || 'novice';
const HEAT = Number(process.env.HEAT || 0);
const shopCoins = [[], [], []];
const PRIORITY = ['aim', 'verdict', 'retribution', 'hipshot', 'eject', 'contemplation', 'empathy', 'peek', 'oil', 'rig', 'vest', 'bluff', 'count', 'handload', 'load', 'heavy', 'bandage', 'laundry', 'swap', 'heft', 'joker', 'coinflip', 'skip', 'bravado', 'bloodletting', 'stigmata', 'intimidate', 'staredown', 'plant', 'sweat', 'sip', 'redeal', 'spin', 'stake', 'pass', 'double', 'lastchance', 'reload', 'tally', 'smoke'];
const rank = (id) => { const i = PRIORITY.indexOf(id); return i < 0 ? 99 : i; };

function fight(run, node) {
  const d = new Duel(R.duelOptions(run, node.enemyId));
  d.start();
  let g = 0;
  while (!d.over && g++ < 500) {
    if (d.turn === 'player') runAiTurn(d, 'player', PLAYER_AI, { aggression: 0.3 });
    else runAiTurn(d, 'enemy', run.ai, enemyOpts(d));
    d.drain();
  }
  const tier = node.type === 'duel' ? 'normal' : node.type;
  const res = R.finishDuel(run, d, tier);
  if (!res.won) return false;
  const best = res.cards.sort((a, b) => rank(a.id) - rank(b.id))[0];
  if (run.deck.length < 16 && rank(best.id) < 9) run.deck.push(best);
  if (node.type === 'elite') { const r = R.randomRelic(run); if (r) R.addRelic(run, r); }
  if (node.type === 'boss') { const r = botRelic(R.relicChoices(run)); if (r) R.addRelic(run, r); }
  return true;
}

function bestUpgrade(run) {
  return R.upgradableCards(run).sort((a, b) => rank(a.id) - rank(b.id))[0];
}

function chooseNode(run, nodes) {
  const score = (n) => {
    if (n.type === 'rest') return run.hp <= run.maxHp - 2 ? 10 : 2;
    if (n.type === 'shop') return run.coins >= 90 ? 7 : 1;
    if (n.type === 'elite') return run.hp >= run.maxHp - 1 ? 6 : 0;
    if (n.type === 'event') return 4;
    if (n.type === 'boss') return 100;
    return run.hp >= 3 ? 5 : 3;
  };
  const look = (n, depth) => {
    if (depth === 0 || !run.map.edges[n.id] || !run.map.edges[n.id].length) return score(n);
    return score(n) + 0.8 * Math.max(...run.map.edges[n.id].map((id) => look(R.findNode(run, id), depth - 1)));
  };
  return nodes.slice().sort((a, b) => look(b, 2) - look(a, 2))[0];
}

const BOT_SKIP_RELICS = ['cat', 'watch'];
function botRelic(ids) {
  return ids.find((id) => !BOT_SKIP_RELICS.includes(id));
}

function simRun() {
  const run = R.newRun({ character: CHARACTER, unlocked: UNLOCKED, mastery: MASTERY, heat: HEAT, ai: ENEMY_AI, locked: { cards: (process.env.LOCKC || '').split(',').filter(Boolean), relics: (process.env.LOCKR || '').split(',').filter(Boolean) } });
  let duels = 0;
  while (true) {
    const node = chooseNode(run, R.genChoices(run));
    R.enterNode(run, node);
    visits[node.type] = (visits[node.type] || 0) + 1;
    if (node.enemyId) {
      duels++;
      if (!fight(run, node)) return { win: false, act: run.act, floor: run.floor, duels };
      if (node.type === 'boss') {
        const r = R.completeBoss(run);
        if (r.victory) return { win: true, act: 3, duels, sanity: run.sanity };
        sanityAtBoss[run.act - 1].push(run.sanity - r.calmed);
        continue;
      }
    } else if (node.type === 'rest') {
      if (run.hp <= run.maxHp - 2 || run.sanity < 40) { R.heal(run, R.restHeal(run)); R.restoreSanity(run, R.REST_SANITY); }
      else { const c = bestUpgrade(run); if (c) c.up = true; }
    } else if (node.type === 'shop') {
      const s = R.shopStock(run);
      shopCoins[run.act].push(run.coins);
      for (const r of s.relics) if (run.coins >= r.price && !BOT_SKIP_RELICS.includes(r.id)) { run.coins -= r.price; R.addRelic(run, r.id); }
      if (run.hp < run.maxHp && run.coins >= s.healPrice) { run.coins -= s.healPrice; R.heal(run, 1); }
      for (const c of s.cards.sort((a, b) => rank(a.card.id) - rank(b.card.id))) {
        if (run.coins >= c.price && rank(c.card.id) < 6) { run.coins -= c.price; run.deck.push(c.card); }
      }
    } else if (node.type === 'event') {
      const id = R.pickEvent(run);
      const opt = EVENTS[id].options[0];
      const risky = ((id === 'stranger' || id === 'flask' || id === 'mirror') && run.hp <= 2) || (id === 'lifebet' && run.maxHp <= 5);
      if (!risky && R.eventOptionAvailable(run, id, opt)) {
        const out = R.resolveEvent(run, id, opt);
        if (out.dead) return { win: false, act: run.act, floor: run.floor, duels };
        if (out.pick === 'upgrade') { const c = bestUpgrade(run); if (c) c.up = true; }
        if (out.pick === 'remove') { const c = run.deck.find((x) => x.id === 'tremor') || run.deck.find((x) => x.id === 'stake') || run.deck.find((x) => x.id === 'spin'); if (c) R.removeCard(run, c.uid); }
        if (out.pick === 'duplicate') { const c = run.deck.slice().sort((a, b) => rank(a.id) - rank(b.id))[0]; R.applyPick(run, 'duplicate', c.uid); }
      }
    }
    R.advanceFloor(run);
  }
}

const visits = {};
const winSanity = [];
const sanityAtBoss = [[], [], []];
const deaths = {};
let wins = 0;
let duelsTotal = 0;
for (let i = 0; i < N; i++) {
  const r = simRun();
  duelsTotal += r.duels;
  if (r.win) { wins++; winSanity.push(r.sanity); }
  else { const k = `act${r.act + 1}-f${r.floor}`; deaths[k] = (deaths[k] || 0) + 1; }
}
console.log(`enemy ai ${ENEMY_AI}  player ai ${PLAYER_AI}  heat ${HEAT}`);
console.log(`win ${(wins / N * 100).toFixed(1)}%  avg duels ${(duelsTotal / N).toFixed(1)}`);
console.log('coins entering shop per act:', shopCoins.map((a) => (a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)).toFixed(0)).join(' / '));
console.log('final sanity of winners:', (winSanity.reduce((a, b) => a + b, 0) / Math.max(1, winSanity.length)).toFixed(0), 'below 20:', winSanity.filter((x) => x < 20).length);
console.log('visits/run:', Object.entries(visits).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(', '));
console.log('sanity after boss per act:', sanityAtBoss.map((a) => (a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)).toFixed(0)).join(' / '));
console.log(Object.entries(deaths).sort().map(([k, v]) => `${k}:${(v / N * 100).toFixed(1)}%`).join('  '));
