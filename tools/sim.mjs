import { Duel } from '../src/game/duel.js';
import { runAiTurn } from '../src/game/ai.js';
import { ENEMIES } from '../src/data/enemies.js';
import { makeCard, rewardPool } from '../src/data/cards.js';
import {
  CHARACTERS, starterCards, characterNerve, characterHoard, characterVengeance,
} from '../src/data/characters.js';

const N = Number(process.argv[2] || 3000);
const character = process.argv[3] || 'regular';
const extra = (process.argv[4] || '').split(',').filter(Boolean);
const relics = (process.argv[5] || '').split(',').filter(Boolean);
const def = CHARACTERS[character];
if (!def) throw new Error(`Unknown character: ${character}`);
const HP = def.hp;

function simulate(enemyId) {
  let wins = 0;
  let lost = 0;
  let turns = 0;
  for (let k = 0; k < N; k++) {
    const deck = [...starterCards(character), ...extra].map((id) => makeCard(id));
    const d = new Duel({
      hp: HP, maxHp: HP, deck, relics, enemyId, chaos: !!def.chaos, blind: !!def.blind, cardPool: rewardPool([], character),
      nerve: characterNerve(character), hoard: characterHoard(character), vengeance: characterVengeance(character),
    });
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

console.log(`character ${character} hp ${HP}`);
for (const id of Object.keys(ENEMIES)) {
  const r = simulate(id);
  console.log(`${id.padEnd(12)} act${ENEMIES[id].act} ${ENEMIES[id].tier.padEnd(6)} win ${r.win}%  hpLost ${r.hpLost}  turns ${r.turns}`);
}
