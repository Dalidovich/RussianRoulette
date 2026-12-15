import { cardCost } from '../data/cards.js';
import { chance, pick } from '../core/rng.js';

export function chooseAction(duel, side, aggression = 0.34, sloppy = false) {
  const a = duel.actor(side);
  const cyl = duel.cyl;
  const playable = a.hand.map((c, i) => ({ c, i })).filter((x) => duel.canPlay(side, x.i));
  const find = (id) => playable.find((x) => x.c.id === id);
  const play = (x) => ({ type: 'play', index: x.i });
  const first = (...ids) => {
    for (const id of ids) {
      const x = find(id);
      if (x) return play(x);
    }
    return null;
  };

  if (sloppy && playable.length && chance(0.3)) {
    return chance(0.5) ? play(pick(playable)) : { type: 'pull' };
  }

  if (a.hp <= Math.max(2, a.maxHp - 2) && a.hp < a.maxHp) {
    const r = first('bandage');
    if (r) return r;
  }
  if (a.hp === 1) {
    const r = first('lastchance');
    if (r) return r;
  }

  const knowledge = cyl.knowledge(side);
  const p = cyl.probFor(side);
  const aiming = a.flags.aim;
  const spare = (id) => {
    const x = find(id);
    return x && a.nerve - cardCost(x.c) >= 0 ? play(x) : null;
  };

  const escapable = cyl.unfiredIndices().some((i) => i !== cyl.pos && cyl.probFor(side, i) < 1);
  const nextSafer = cyl.probFor(side, cyl.peekIndex()) < 1 && cyl.peekIndex() !== cyl.pos;

  if (knowledge === 'live') {
    if (a.flags.pulls === 0) return { type: 'pull' };
    if (aiming) return first('heavy') || { type: 'pull' };
    const r = first('aim', 'eject');
    if (r) return r;
    if (escapable) {
      const e = first('swap', ...(nextSafer ? ['skip'] : []), 'spin', 'reload');
      if (e) return e;
    } else {
      const e = first('reload');
      if (e) return e;
    }
    return first('pass') || { type: 'pull' };
  }

  if (knowledge === 'empty' || knowledge === 'fired') {
    if (aiming) {
      const r = first('skip');
      if (r) return r;
    }
    return first('stake') || spare('vest') || spare('bluff') || spare('intimidate') || spare('sweat') || { type: 'pull' };
  }

  const tally = find('tally');
  if (tally && duel.knownEmpties(side) + (tally.c.up ? 1 : 0) >= 1 && a.hand.length > 1) return play(tally);
  const smoke = find('smoke');
  if (smoke && a.hand.length <= 3) return play(smoke);
  if (find('peek')) return play(find('peek'));
  if (find('count') && cyl.unknownIndices(side).length > 1) return play(find('count'));

  if (!aiming && a.flags.pulls > 0) {
    const aim = find('aim');
    const load = find('load');
    if (aim && load && a.nerve >= cardCost(aim.c) + cardCost(load.c)) return play(load);
    if (aim && p >= aggression) return play(aim);
    if (p >= 0.45) {
      const spin = find('spin');
      if (spin && escapable && cyl.averageProb() < p - 0.05) return play(spin);
      const skip = find('skip');
      if (skip && cyl.probFor(side, cyl.peekIndex()) < p - 0.05) return play(skip);
      const r = escapable ? first('swap', 'pass') : first('pass');
      if (r) return r;
    }
  } else if (aiming) {
    if (p >= 0.5) {
      const r = first('heavy', 'double');
      if (r) return r;
    }
  }

  if (aiming || p <= 0.4) {
    const r = first('stake');
    if (r) return r;
  }
  return spare('vest') || spare('bluff') || spare('intimidate') || spare('sweat') || { type: 'pull' };
}

export function runAiTurn(duel, side, aggression, sloppy, maxActions = 12) {
  for (let i = 0; i < maxActions; i++) {
    const act = chooseAction(duel, side, aggression, sloppy);
    if (act.type === 'pull') break;
    if (!duel.playCard(side, act.index)) break;
    if (duel.over || duel.turn !== side) return;
  }
  if (!duel.over && duel.turn === side) duel.pull(side);
}
