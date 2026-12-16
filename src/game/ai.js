import { cardCost } from '../data/cards.js';
import { chance, pick, shuffle } from '../core/rng.js';
import { other } from './duel.js';

export const AI_LEVELS = ['novice', 'normal', 'master'];
export const DEFAULT_AI = 'normal';

const TELL_BELIEF = 0.85;
const TELL_WEIGHT = 6;
const SURE_LIVE = 0.8;
const PLAYER_AGGRESSION = 0.3;
const MASTER_ROLLOUTS = 240;
const MASTER_MIN_PER_MOVE = 24;
const MASTER_HEURISTIC_EDGE = 0.02;
const HORIZON = 14;
const TURN_ACTIONS = 12;
const AIM_CARDS = ['retribution', 'aim', 'verdict', 'hipshot'];

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function beliefProb(duel, side, i = duel.cyl.pos) {
  const cyl = duel.cyl;
  const base = cyl.probFor(side, i);
  const c = cyl.chambers[i];
  if (c.fired || c.known[side]) return base;
  const unknown = cyl.unknownIndices(side);
  const suspects = unknown.filter((j) => duel.tells[side].has(j));
  if (!suspects.length) return base;
  const lives = base * unknown.length;
  const suspectLive = Math.min(TELL_BELIEF, lives / suspects.length);
  if (duel.tells[side].has(i)) return suspectLive;
  const rest = unknown.length - suspects.length;
  return rest > 0 ? clamp01((lives - suspectLive * suspects.length) / rest) : 0;
}

function fleeThreshold(hp) {
  if (hp <= 1) return 0.25;
  if (hp === 2) return 0.35;
  return 0.45;
}

export function chooseAction(duel, side, { aggression = 0.34, sloppy = false, smart = false } = {}) {
  const a = duel.actor(side);
  const o = duel.actor(other(side));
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

  const prob = (i) => (smart ? beliefProb(duel, side, i) : cyl.probFor(side, i));
  const p = prob(cyl.pos);
  const raw = cyl.knowledge(side);
  const knowledge = smart && raw === 'unknown' && p >= SURE_LIVE ? 'live' : raw;
  const aiming = a.flags.aim;
  const reflected = smart && o.bluff;
  const aimIds = reflected ? [] : AIM_CARDS;
  const findAim = () => aimIds.map(find).find(Boolean);
  const thrifty = (!a.flags.played && duel.quietPays(side)) || duel.hoardCap(side) > 0;
  const aimBar = smart && !thrifty ? 0.01 : aggression;
  const flee = smart ? fleeThreshold(a.hp) : 0.45;
  const stare = () => (duel.resists(side) ? null : first('staredown'));
  const spare = (id) => {
    if (thrifty) return null;
    const x = find(id);
    return x && a.nerve - cardCost(x.c) >= 0 ? play(x) : null;
  };

  const next = cyl.peekIndex();
  const escapable = cyl.unfiredIndices().some((i) => i !== cyl.pos && prob(i) < 1);
  const nextSafer = next !== cyl.pos && (smart ? prob(next) < p : prob(next) < 1);

  if (knowledge === 'live') {
    if (a.flags.pulls === 0) return { type: 'pull' };
    if (aiming) return first('heavy') || { type: 'pull' };
    if (a.flags.empathy) return { type: 'pull' };
    const r = first(...aimIds, 'rig', 'eject');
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
    return first('pass') || (smart ? first('vest') : null) || { type: 'pull' };
  }

  if (knowledge === 'empty' || knowledge === 'fired') {
    if (aiming) {
      const r = first('skip');
      if (r) return r;
    }
    return first('stake') || stare() || spare('plant') || spare('vest') || spare('bluff') || spare('intimidate') || spare('sweat') || { type: 'pull' };
  }

  if (a.flags.empathy) return { type: 'pull' };
  const ownAim = findAim();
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
    const aim = ownAim;
    const load = find('handload') || find('load');
    if (aim && load && a.nerve >= cardCost(aim.c) + cardCost(load.c)) return play(load);
    if (aim && p >= aimBar) return play(aim);
    const flip = reflected ? null : find('coinflip');
    if (flip && p >= aimBar) return play(flip);
    if (p >= flee) {
      const spin = find('spin');
      if (spin && escapable && cyl.averageProb() < p - 0.05) return play(spin);
      const skip = find('skip');
      if (skip && prob(next) < p - 0.05) return play(skip);
      const r = escapable ? first('swap', 'pass') : first('pass');
      if (r) return r;
      if (smart) {
        const v = spare('vest');
        if (v) return v;
      }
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

export function enemyOpts(duel) {
  return { aggression: duel.def.aggression, sloppy: duel.def.traits.includes('sloppy') };
}

function rolloutPolicy(d, side) {
  const aggression = side === 'enemy' ? d.def.aggression : PLAYER_AGGRESSION;
  return chooseAction(d, side, { aggression, smart: true });
}

function moveKey(duel, side, move) {
  if (move.type !== 'play') return move.type;
  const c = duel.actor(side).hand[move.index];
  return `${c.id}${c.up ? '+' : ''}`;
}

function candidateMoves(duel, side) {
  const seen = new Set();
  const out = [{ type: 'pull' }];
  duel.actor(side).hand.forEach((c, i) => {
    const move = { type: 'play', index: i };
    const key = moveKey(duel, side, move);
    if (seen.has(key) || !duel.canPlay(side, i)) return;
    seen.add(key);
    out.push(move);
  });
  return out;
}

function determinize(duel, side) {
  const d = duel.clone();
  const cyl = d.cyl;
  const hidden = cyl.unknownIndices(side);
  const lives = hidden.filter((i) => cyl.chambers[i].live).length;
  const order = hidden
    .map((i) => ({ i, key: Math.random() ** (1 / (d.tells[side].has(i) ? TELL_WEIGHT : 1)) }))
    .sort((x, y) => y.key - x.key);
  order.forEach(({ i }, n) => {
    const c = cyl.chambers[i];
    c.live = n < lives;
    c.kind = c.live ? d.rollKind() : 'normal';
  });
  const opp = d.actor(other(side));
  const pool = shuffle([...opp.hand, ...opp.drawPile]);
  opp.hand = pool.slice(0, opp.hand.length);
  opp.drawPile = pool.slice(opp.hand.length);
  shuffle(d.actor(side).drawPile);
  return d;
}

function perform(d, side, move) {
  if (move.type === 'play' && d.playCard(side, move.index)) return;
  d.pull(side);
}

function evaluate(d, side) {
  if (d.over) return d.winner === side ? 1 : 0;
  const me = d.actor(side);
  const op = d.actor(other(side));
  return clamp01(0.5 + 0.5 * (me.hp / me.maxHp - op.hp / op.maxHp));
}

function rollout(d, side, move) {
  perform(d, side, move);
  const limit = d.turnNo + HORIZON;
  let turn = d.turnNo;
  let actions = 0;
  while (!d.over && d.turnNo < limit) {
    if (d.turnNo !== turn) {
      turn = d.turnNo;
      actions = 0;
    }
    const who = d.turn;
    const m = actions++ < TURN_ACTIONS ? rolloutPolicy(d, who) : { type: 'pull' };
    perform(d, who, m);
  }
  return evaluate(d, side);
}

export function chooseMasterAction(duel, side, opts = {}) {
  const heuristic = chooseAction(duel, side, { ...opts, smart: true });
  if (opts.sloppy && chance(0.3)) return heuristic;
  const moves = candidateMoves(duel, side);
  if (moves.length === 1) return moves[0];
  const rounds = Math.max(MASTER_MIN_PER_MOVE, Math.ceil(MASTER_ROLLOUTS / moves.length));
  const hint = moveKey(duel, side, heuristic);
  const scores = moves.map((m) => (moveKey(duel, side, m) === hint ? MASTER_HEURISTIC_EDGE * rounds : 0));
  for (let r = 0; r < rounds; r++) {
    const world = determinize(duel, side);
    moves.forEach((m, k) => {
      scores[k] += rollout(world.clone(), side, m);
    });
  }
  let best = 0;
  for (let k = 1; k < moves.length; k++) if (scores[k] > scores[best]) best = k;
  return moves[best];
}

export function decide(duel, side, level = DEFAULT_AI, opts = {}) {
  if (level === 'master') return chooseMasterAction(duel, side, opts);
  return chooseAction(duel, side, { ...opts, smart: level !== 'novice' });
}

export function runAiTurn(duel, side, level = DEFAULT_AI, opts = {}, maxActions = TURN_ACTIONS) {
  for (let i = 0; i < maxActions; i++) {
    const act = decide(duel, side, level, opts);
    if (act.type === 'pull') break;
    if (!duel.playCard(side, act.index)) break;
    if (duel.over || duel.turn !== side) return;
  }
  if (!duel.over && duel.turn === side) duel.pull(side);
}
