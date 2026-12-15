import { Duel } from '../src/game/duel.js';
import { runAiTurn } from '../src/game/ai.js';
import { CARDS } from '../src/data/cards.js';
import { EVENTS } from '../src/data/events.js';
import * as R from '../src/game/run.js';

const N = Number(process.argv[2] || 2000);
const PRIORITY = ['aim', 'eject', 'peek', 'vest', 'bluff', 'count', 'load', 'heavy', 'bandage', 'swap', 'skip', 'intimidate', 'sweat', 'spin', 'stake', 'pass', 'double', 'lastchance'];
const rank = (id) => { const i = PRIORITY.indexOf(id); return i < 0 ? 99 : i; };

function fight(run, node) {
  const d = new Duel({ hp: run.hp, maxHp: run.maxHp, deck: run.deck, relics: run.relics, enemyId: node.enemyId });
  d.start();
  let g = 0;
  while (!d.over && g++ < 500) {
    if (d.turn === 'player') runAiTurn(d, 'player', 0.3, false);
    else runAiTurn(d, 'enemy', d.def.aggression, d.def.traits.includes('sloppy'));
    d.drain();
  }
  const tier = node.type === 'duel' ? 'normal' : node.type;
  const res = R.finishDuel(run, d, tier);
  if (!res.won) return false;
  const best = res.cards.sort((a, b) => rank(a.id) - rank(b.id))[0];
  if (run.deck.length < 16 && rank(best.id) < 9) run.deck.push(best);
  if (node.type === 'elite') { const r = R.randomRelic(run); if (r) R.addRelic(run, r); }
  if (node.type === 'boss') { const r = R.relicChoices(run)[0]; if (r) R.addRelic(run, r); }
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
  return nodes.slice().sort((a, b) => score(b) - score(a))[0];
}

function simRun() {
  const run = R.newRun();
  let duels = 0;
  while (true) {
    const node = chooseNode(run, R.genChoices(run));
    R.enterNode(run, node);
    if (node.enemyId) {
      duels++;
      if (!fight(run, node)) return { win: false, act: run.act, floor: run.floor, duels };
      if (node.type === 'boss') {
        const r = R.completeBoss(run);
        if (r.victory) return { win: true, act: 3, duels };
        continue;
      }
    } else if (node.type === 'rest') {
      if (run.hp <= run.maxHp - 2) R.heal(run, R.REST_HEAL);
      else { const c = bestUpgrade(run); if (c) c.up = true; }
    } else if (node.type === 'shop') {
      const s = R.shopStock(run);
      for (const r of s.relics) if (run.coins >= r.price) { run.coins -= r.price; R.addRelic(run, r.id); }
      if (run.hp < run.maxHp && run.coins >= s.healPrice) { run.coins -= s.healPrice; R.heal(run, 1); }
      for (const c of s.cards.sort((a, b) => rank(a.card.id) - rank(b.card.id))) {
        if (run.coins >= c.price && rank(c.card.id) < 6) { run.coins -= c.price; run.deck.push(c.card); }
      }
    } else if (node.type === 'event') {
      const id = R.pickEvent(run);
      const opt = EVENTS[id].options[0];
      const risky = (id === 'stranger' || id === 'flask' || id === 'mirror') && run.hp <= 2;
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

const deaths = {};
let wins = 0;
let duelsTotal = 0;
for (let i = 0; i < N; i++) {
  const r = simRun();
  duelsTotal += r.duels;
  if (r.win) wins++;
  else { const k = `act${r.act + 1}-f${r.floor}`; deaths[k] = (deaths[k] || 0) + 1; }
}
console.log(`win ${(wins / N * 100).toFixed(1)}%  avg duels ${(duelsTotal / N).toFixed(1)}`);
console.log(Object.entries(deaths).sort().map(([k, v]) => `${k}:${(v / N * 100).toFixed(1)}%`).join('  '));
