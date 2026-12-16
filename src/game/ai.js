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
  if (a.hp < a.maxHp && a.exhausted.some((c) => c.id === 'bandage')) {
    const r = first('laundry');
    if (r) return r;
  }
  if (a.hp < a.maxHp) {
    const r = first('bravado');
    if (r) return r;
  }
  if (a.hp > Math.ceil(a.maxHp / 2) && a.nerve < 2) {
    const r = first('bloodletting');
    if (r) return r;
  }
  if (side === 'player' && duel.sanity < 60) {
    const r = first('sip');
    if (r) return r;
  }
  const chaosPlay = first('heft', 'joker');
  if (chaosPlay) return chaosPlay;
  if (!a.flags.aim) {
    const r = first('stigmata');
    if (r) return r;
  }

  const knowledge = cyl.knowledge(side);
  const p = cyl.probFor(side);
  const aiming = a.flags.aim;
  const thrifty = (!a.flags.played && duel.quietPays(side)) || duel.hoardCap(side) > 0;
  const stare = () => (duel.resists(side) ? null : first('staredown'));
  const spare = (id) => {
    if (thrifty) return null;
    const x = find(id);
    return x && a.nerve - cardCost(x.c) >= 0 ? play(x) : null;
  };

  const escapable = cyl.unfiredIndices().some((i) => i !== cyl.pos && cyl.probFor(side, i) < 1);
  const nextSafer = cyl.probFor(side, cyl.peekIndex()) < 1 && cyl.peekIndex() !== cyl.pos;

  if (knowledge === 'live') {
    if (a.flags.pulls === 0) return { type: 'pull' };
    if (aiming) return first('heavy') || { type: 'pull' };
    if (a.flags.empathy) return { type: 'pull' };
    const r = first('retribution', 'aim', 'verdict', 'hipshot', 'rig', 'eject');
    if (r) return r;
    if (a.hp >= 3) {
      const em = first('empathy');
      if (em) return em;
    }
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
    return first('stake') || stare() || spare('plant') || spare('vest') || spare('bluff') || spare('intimidate') || spare('sweat') || { type: 'pull' };
  }

  if (a.flags.empathy) return { type: 'pull' };
  const ownAim = find('aim') || find('hipshot') || find('verdict') || find('retribution');
  if (!ownAim && !aiming && a.flags.pulls > 0 && a.hp >= 2) {
    const em = find('empathy');
    if (em && a.nerve - cardCost(em.c) >= (find('peek') ? 1 : 0)) {
      if (find('peek')) return play(find('peek'));
      return play(em);
    }
  }
  const tally = find('tally');
  if (tally && duel.knownEmpties(side) + (tally.c.up ? 1 : 0) >= 1 && a.hand.length > 1) return play(tally);
  const smoke = find('smoke');
  if (smoke && a.hand.length <= 3) return play(smoke);
  if (find('contemplation') && cyl.unknownIndices(side).length > 2) return play(find('contemplation'));
  if (find('peek')) return play(find('peek'));
  if (find('oil')) return play(find('oil'));
  if (find('count') && cyl.unknownIndices(side).length > 1) return play(find('count'));

  if (!aiming && a.flags.pulls > 0) {
    const aim = find('retribution') || find('aim') || find('hipshot') || find('verdict');
    const load = find('handload') || find('load');
    if (aim && load && a.nerve >= cardCost(aim.c) + cardCost(load.c)) return play(load);
    if (aim && p >= aggression) return play(aim);
    const flip = find('coinflip');
    if (flip && p >= aggression) return play(flip);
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
  return stare() || spare('vest') || spare('plant') || spare('bluff') || spare('intimidate') || spare('sweat') || { type: 'pull' };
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
