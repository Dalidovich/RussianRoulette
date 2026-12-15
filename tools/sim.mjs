import { Duel } from '../src/game/duel.js';
import { runAiTurn } from '../src/game/ai.js';
import { ENEMIES } from '../src/data/enemies.js';
import { STARTER_DECK, makeCard } from '../src/data/cards.js';

const N = Number(process.argv[2] || 3000);
const HP = Number(process.argv[3] || 6);
const extra = (process.argv[4] || '').split(',').filter(Boolean);
const relics = (process.argv[5] || '').split(',').filter(Boolean);

function simulate(enemyId) {
  let wins = 0;
  let lost = 0;
  let turns = 0;
  for (let k = 0; k < N; k++) {
    const deck = [...STARTER_DECK, ...extra].map((id) => makeCard(id));
    const d = new Duel({ hp: HP, maxHp: HP, deck, relics, enemyId });
    d.start();
    let guard = 0;
    while (!d.over && guard++ < 400) {
      if (d.turn === 'player') runAiTurn(d, 'player', 0.3, false);
      else runAiTurn(d, 'enemy', d.def.aggression, d.def.traits.includes('sloppy'));
      d.drain();
    }
    if (d.winner === 'player') wins++;
    lost += HP - d.player.hp;
    turns += d.turnNo;
  }
  return { win: (wins / N * 100).toFixed(1), hpLost: (lost / N).toFixed(2), turns: (turns / N).toFixed(1) };
}

for (const id of Object.keys(ENEMIES)) {
  const r = simulate(id);
  console.log(`${id.padEnd(12)} act${ENEMIES[id].act} ${ENEMIES[id].tier.padEnd(6)} win ${r.win}%  hpLost ${r.hpLost}  turns ${r.turns}`);
}
