import { CARDS, makeCard, cardCost, cardValue } from '../data/cards.js';
import { ENEMIES } from '../data/enemies.js';
import { RELIC_VALUES } from '../data/relics.js';
import { chance, shuffle, pick, weightedPick } from '../core/rng.js';
import { Cylinder } from './cylinder.js';

export const other = (side) => (side === 'player' ? 'enemy' : 'player');

const MAX_HAND = 8;
const MAX_PULLS = 3;
const SPECIAL_CHANCE = [0.12, 0.2, 0.28];
const DEFAULT_AMMO = { silver: 1, blank: 2, poison: 1.5, cursed: 1.5 };
export const LOW_SANITY = 20;
export const SANITY_LOSS = { hit: 10, riskyClick: 5, woundEnemy: 3, killEnemy: 6 };
export const SANITY_WIN = 2;
export const SANITY_CALM = 1;

const clampSanity = (v) => Math.max(0, Math.min(100, v));

function makeActor(side, hp, maxHp, nerveMax, drawCount, deck) {
  return {
    side,
    hp,
    maxHp,
    nerve: 0,
    nerveMax,
    drawCount,
    drawPile: shuffle(deck.slice()),
    discard: [],
    exhausted: [],
    hand: [],
    malus: 0,
    vest: 0,
    bluff: false,
    hurt: false,
    poison: 0,
    bonus: 0,
    flags: { aim: false, pulls: 1, heavy: 0, staked: 0 },
  };
}

export class Duel {
  constructor({ hp, maxHp, deck, relics, enemyId, sanity = 100, photo = false }) {
    this.relics = new Set(relics);
    this.enemyId = enemyId;
    this.def = ENEMIES[enemyId];
    this.sanity = sanity;
    this.photoAvailable = photo;
    this.photoUsed = false;
    this.watchUsed = false;
    this.undoSnap = null;
    const size = (this.def.chambers || 6) + (this.has('heavydrum') ? 1 : 0);
    this.bullets = this.def.bullets + (this.has('cat') ? 1 : 0);
    this.specialChance = this.def.special ?? SPECIAL_CHANCE[this.def.act];
    this.ammo = this.def.ammo || DEFAULT_AMMO;
    this.cyl = new Cylinder(size);
    const playerDeck = deck.map((c) => ({ ...c }));
    this.player = makeActor(
      'player', hp, maxHp,
      3 + (this.has('glove') ? 1 : 0),
      4 + (this.has('sleeve') ? 1 : 0),
      playerDeck,
    );
    this.enemy = makeActor('enemy', this.def.hp, this.def.hp, this.def.nerve, this.def.draw, this.def.deck.map((id) => makeCard(id)));
    this.pot = this.def.coins * (this.has('cat') ? 2 : 1);
    this.events = [];
    this.turn = 'player';
    this.turnNo = 0;
    this.playerTurns = 0;
    this.enemyTurns = 0;
    this.over = false;
    this.winner = null;
    this.rabbitUsed = false;
    this.mirrorUsed = false;
    this.phase2 = false;
  }

  has(relic) {
    return this.relics.has(relic);
  }

  actor(side) {
    return side === 'player' ? this.player : this.enemy;
  }

  hasTrait(trait) {
    return this.def.traits.includes(trait);
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data, snap: this.snapshot() });
  }

  snapshot() {
    const cyl = this.cyl;
    const actorSnap = (a) => ({
      hp: a.hp, maxHp: a.maxHp, nerve: a.nerve, nerveMax: a.nerveMax,
      vest: a.vest, bluff: a.bluff, aim: a.flags.aim, heavy: a.flags.heavy, pulls: a.flags.pulls, malus: a.malus,
      hand: a.hand.length, draw: a.drawPile.length, discard: a.discard.length, poison: a.poison, bonus: a.bonus,
    });
    return {
      cyl: {
        pos: cyl.pos,
        size: cyl.size,
        live: cyl.liveCount(),
        p: cyl.probFor('player'),
        chambers: cyl.chambers.map((c, i) => cyl.knowledge('player', i)),
        kinds: cyl.chambers.map((c, i) => cyl.kindFor('player', i)),
      },
      sanity: this.sanity,
      canUndo: this.canUndo(),
      player: actorSnap(this.player),
      enemy: actorSnap(this.enemy),
      pot: this.pot,
      turn: this.turn,
    };
  }

  drain() {
    const out = this.events;
    this.events = [];
    return out;
  }

  start() {
    this.emit('duelStart', { enemyId: this.enemyId });
    this.reload();
    this.startTurn('player');
  }

  rollKind() {
    if (!chance(this.specialChance)) return 'normal';
    return weightedPick(Object.entries(this.ammo).map(([value, weight]) => ({ value, weight })));
  }

  loseSanity(amount) {
    if (amount <= 0) return;
    this.sanity = clampSanity(this.sanity - amount);
  }

  peekEvent(side, index) {
    const c = this.cyl.chambers[index];
    const live = c.live && !c.fired;
    this.emit('peek', { side, index, live, kind: live ? c.kind : null });
  }

  reload() {
    const bullets = Math.min(this.bullets, this.cyl.size - 1);
    this.cyl.reset(bullets, () => this.rollKind());
    this.emit('reload', { bullets, size: this.cyl.size, pos: this.cyl.pos });
  }

  drawCards(a, n) {
    for (let i = 0; i < n; i++) {
      if (a.hand.length >= MAX_HAND) return;
      if (!a.drawPile.length) {
        if (!a.discard.length) return;
        a.drawPile = shuffle(a.discard);
        a.discard = [];
        this.emit('reshuffle', { side: a.side });
      }
      const card = a.drawPile.pop();
      a.hand.push(card);
      this.emit('draw', { side: a.side, card });
    }
  }

  startTurn(side) {
    this.turn = side;
    this.turnNo++;
    const a = this.actor(side);
    a.flags = { aim: false, pulls: 1, heavy: 0, staked: 0, stringUsed: false, smoked: false };
    a.vest = 0;
    a.bluff = false;
    a.hurt = false;
    if (side === 'player') {
      this.undoSnap = null;
      this.sanity = clampSanity(this.sanity + SANITY_CALM);
    }
    if (a.poison > 0) {
      const dmg = a.poison;
      a.poison = 0;
      this.applyDamage(side, dmg);
      this.emit('poisonTick', { side, dmg, hp: a.hp });
      if (this.over) return;
    }
    const unsteady = side === 'player' && this.sanity < LOW_SANITY ? 1 : 0;
    a.nerve = Math.max(0, a.nerveMax - a.malus + a.bonus - unsteady);
    if (a.malus) this.emit('shaken', { side, amount: a.malus });
    if (a.bonus && side === 'player') this.emit('relicFired', { relic: 'scar' });
    if (unsteady) this.emit('unsteady', { side });
    a.malus = 0;
    a.bonus = 0;

    let draw = a.drawCount;
    if (side === 'player') {
      this.playerTurns++;
      if (this.playerTurns === 1) {
        if (this.has('dice')) {
          a.nerve += 2;
          this.emit('relicFired', { relic: 'dice' });
        }
        if (this.has('shell')) {
          const temp = makeCard('peek', true);
          temp.temp = true;
          a.hand.push(temp);
          this.emit('relicFired', { relic: 'shell' });
        }
      }
      if (this.has('rosary') && a.hp <= 2) {
        draw++;
        this.emit('relicFired', { relic: 'rosary' });
      }
    } else {
      this.enemyTurns++;
    }

    this.emit('turnStart', { side, turnNo: this.turnNo });
    this.drawCards(a, draw);

    if (side === 'player') {
      if (this.has('ear') && this.cyl.knowledge('player') === 'unknown' && chance(RELIC_VALUES.ear)) {
        this.cyl.reveal('player');
        this.emit('relicFired', { relic: 'ear' });
        this.peekEvent(side, this.cyl.pos);
      }
    } else {
      this.enemyTraitsOnTurnStart();
    }
  }

  enemyTraitsOnTurnStart() {
    if (this.hasTrait('clockwork')) {
      this.cyl.advance(1);
      this.emit('trait', { trait: 'clockwork' });
      this.emit('skip', { side: 'enemy', pos: this.cyl.pos });
    }
    if (this.hasTrait('reloader') && this.enemyTurns % 4 === 0) {
      if (this.insertBullet('enemy')) this.emit('trait', { trait: 'reloader' });
    }
    if (this.hasTrait('beast') && this.enemyTurns % 3 === 0) {
      this.enemy.flags.aim = true;
      this.emit('trait', { trait: 'beast' });
      this.emit('aim', { side: 'enemy' });
    }
    const insight = this.hasTrait('marked') ? 0.35 : this.hasTrait('house') ? 0.4 : this.hasTrait('seer') ? 0.25 : 0;
    if (insight && chance(insight)) this.cyl.reveal('enemy');
  }

  insertBullet(side) {
    const empties = this.cyl.chambers.map((c, i) => (!c.fired && !c.live ? i : -1)).filter((i) => i >= 0);
    if (!empties.length) return false;
    const i = pick(empties);
    const c = this.cyl.chambers[i];
    c.live = true;
    c.kind = 'normal';
    c.known[side] = true;
    const forgot = this.cyl.forget(other(side), true) + (c.known[other(side)] ? 1 : 0);
    c.known[other(side)] = false;
    this.emit('load', { side, index: i, forgot });
    return true;
  }

  canPlay(side, index) {
    if (this.over || this.turn !== side) return false;
    const a = this.actor(side);
    const card = a.hand[index];
    if (!card) return false;
    const cost = cardCost(card);
    if (cost === null || cost > a.nerve) return false;
    if (card.id === 'lastchance' && a.hp !== 1) return false;
    if (card.id === 'aim' && a.flags.aim) return false;
    if (card.id === 'pass' && a.flags.pulls === 0) return false;
    if (card.id === 'double' && (a.flags.pulls === 0 || a.flags.pulls >= MAX_PULLS)) return false;
    if (card.id === 'bandage' && a.hp >= a.maxHp) return false;
    if ((card.id === 'spin' || card.id === 'skip' || card.id === 'swap') && !this.cyl.canMove()) return false;
    if (card.id === 'tally' && this.knownEmpties(side) === 0 && !card.up) return false;
    return true;
  }

  knownEmpties(side) {
    return this.cyl.chambers.filter((c) => !c.fired && !c.live && c.known[side]).length;
  }

  captureState() {
    return structuredClone({
      chambers: this.cyl.chambers, pos: this.cyl.pos, player: this.player, enemy: this.enemy,
      pot: this.pot, bullets: this.bullets, phase2: this.phase2, sanity: this.sanity,
      rabbitUsed: this.rabbitUsed, mirrorUsed: this.mirrorUsed, photoUsed: this.photoUsed,
    });
  }

  canUndo() {
    return !!this.undoSnap && !this.watchUsed && this.turn === 'player' && !this.over;
  }

  undo() {
    if (!this.canUndo()) return false;
    const s = this.undoSnap;
    this.cyl.chambers = s.chambers;
    this.cyl.pos = s.pos;
    this.player = s.player;
    this.enemy = s.enemy;
    this.pot = s.pot;
    this.bullets = s.bullets;
    this.phase2 = s.phase2;
    this.sanity = s.sanity;
    this.rabbitUsed = s.rabbitUsed;
    this.mirrorUsed = s.mirrorUsed;
    this.photoUsed = s.photoUsed;
    this.watchUsed = true;
    this.undoSnap = null;
    this.emit('undo', { side: 'player' });
    return true;
  }

  playCard(side, index) {
    if (!this.canPlay(side, index)) return false;
    if (side === 'player' && this.has('watch') && !this.watchUsed) this.undoSnap = this.captureState();
    const a = this.actor(side);
    const [card] = a.hand.splice(index, 1);
    a.nerve -= cardCost(card);
    this.emit('cardPlayed', { side, card });
    this.applyCard(side, card);
    const actor = this.actor(side);
    const returns = side === 'player' && this.has('string') && !actor.flags.stringUsed && !card.temp && !CARDS[card.id].exhaust;
    if (returns) {
      actor.flags.stringUsed = true;
      actor.hand.push(card);
      this.emit('relicFired', { relic: 'string' });
    } else if (card.temp || CARDS[card.id].exhaust) actor.exhausted.push(card);
    else actor.discard.push(card);
    return true;
  }

  applyCard(side, card) {
    const a = this.actor(side);
    const o = this.actor(other(side));
    const cyl = this.cyl;
    const val = cardValue(card);
    switch (card.id) {
      case 'peek':
        cyl.reveal(side);
        this.peekEvent(side, cyl.pos);
        break;
      case 'spin':
        cyl.spin();
        this.emit('spin', { side, pos: cyl.pos });
        if (side === 'player' && this.has('lighter')) {
          cyl.reveal('player');
          this.emit('relicFired', { relic: 'lighter' });
          this.peekEvent(side, cyl.pos);
        }
        break;
      case 'skip':
        cyl.advance(1);
        this.emit('skip', { side, pos: cyl.pos });
        if (card.up) {
          cyl.reveal(side);
          this.peekEvent(side, cyl.pos);
        }
        break;
      case 'stake':
        a.flags.staked += val;
        this.emit('stake', { side, value: val });
        break;
      case 'count': {
        const pool = shuffle(cyl.unknownIndices(side)).slice(0, val);
        for (const i of pool) cyl.reveal(side, i);
        this.emit('count', { side, indices: pool, lives: pool.filter((i) => cyl.chambers[i].live).length });
        break;
      }
      case 'swap': {
        const others = cyl.unfiredIndices().filter((i) => i !== cyl.pos);
        if (!others.length || cyl.current.fired) {
          this.emit('fizzle', { side });
          break;
        }
        const j = pick(others);
        const ci = cyl.chambers[cyl.pos];
        const cj = cyl.chambers[j];
        [ci.live, cj.live] = [cj.live, ci.live];
        [ci.kind, cj.kind] = [cj.kind, ci.kind];
        [ci.known[side], cj.known[side]] = [cj.known[side], ci.known[side]];
        const forgot = cyl.forget(other(side), false);
        this.emit('swap', { side, a: cyl.pos, b: j, forgot });
        break;
      }
      case 'sweat':
        this.drawCards(a, val);
        break;
      case 'aim':
        a.flags.aim = true;
        this.emit('aim', { side });
        break;
      case 'load':
        if (!this.insertBullet(side)) this.emit('fizzle', { side });
        break;
      case 'intimidate':
        if (side === 'player' && this.hasTrait('steady')) {
          this.emit('resist', { side: other(side) });
        } else {
          o.malus = Math.min(o.malus + 1, 2);
          this.emit('intimidate', { side });
        }
        break;
      case 'bluff':
        a.bluff = true;
        this.emit('bluff', { side });
        break;
      case 'vest':
        a.vest = 1;
        this.emit('vest', { side });
        break;
      case 'heavy':
        a.flags.heavy += 1;
        this.emit('heavy', { side });
        break;
      case 'double':
        a.flags.pulls = Math.min(MAX_PULLS, a.flags.pulls + 1);
        this.emit('double', { side, pulls: a.flags.pulls });
        break;
      case 'eject': {
        const c = cyl.current;
        const removed = !c.fired && c.live;
        if (removed) c.live = false;
        cyl.revealAll(cyl.pos);
        this.emit('eject', { side, index: cyl.pos, removed });
        if (removed && cyl.liveCount() === 0) this.reload();
        break;
      }
      case 'bandage':
        a.hp = Math.min(a.maxHp, a.hp + 1);
        this.emit('heal', { side, amount: 1, hp: a.hp });
        break;
      case 'pass':
        a.flags.pulls = 0;
        this.emit('pass', { side });
        break;
      case 'lastchance':
        a.nerve += val;
        this.emit('nerve', { side, amount: val });
        this.drawCards(a, 2);
        break;
      case 'reload':
        this.emit('unload', { side });
        this.reload();
        break;
      case 'tally': {
        const gain = this.knownEmpties(side) + val;
        a.nerve += gain;
        this.emit('nerve', { side, amount: gain });
        break;
      }
      case 'smoke':
        this.drawCards(a, val);
        a.flags.smoked = true;
        break;
      default:
        break;
    }
  }

  pull(side) {
    if (this.over || this.turn !== side) return false;
    const a = this.actor(side);
    const target = a.flags.aim ? other(side) : side;
    if (a.flags.pulls === 0) this.emit('passed', { side });
    for (let n = 0; n < a.flags.pulls && !this.over; n++) this.fireOnce(side, target);
    this.endTurn(side);
    return true;
  }

  fireOnce(shooter, target) {
    const cyl = this.cyl;
    const index = cyl.pos;
    const c = cyl.current;
    const s = this.actor(shooter);
    const risk = cyl.probFor(shooter, index);
    this.emit('trigger', { shooter, target, index, risk });

    if (c.fired || !c.live) {
      c.fired = true;
      c.live = false;
      cyl.revealAll(index);
      if (shooter === 'player' && target === 'player' && risk >= 0.4) this.loseSanity(SANITY_LOSS.riskyClick);
      this.emit('click', { shooter, target, index });
      cyl.advance(1);
      return;
    }

    c.fired = true;
    c.live = false;
    cyl.revealAll(index);

    if (this.has('rustypin') && chance(RELIC_VALUES.rustypin)) {
      this.emit('misfire', { shooter, target, index, reason: 'rustypin' });
      this.afterShot();
      return;
    }

    let victimSide = target;
    if (target !== shooter) {
      const t = this.actor(target);
      if (t.bluff) {
        victimSide = shooter;
        t.bluff = false;
        this.emit('reflect', { shooter, target, reason: 'bluff' });
      } else if (target === 'player' && this.has('mirror') && !this.mirrorUsed && chance(RELIC_VALUES.mirror)) {
        this.mirrorUsed = true;
        victimSide = shooter;
        this.emit('reflect', { shooter, target, reason: 'mirror' });
      }
    }

    const kind = c.kind;
    const victim = this.actor(victimSide);
    if (kind === 'blank') {
      victim.malus = Math.min(3, victim.malus + 2);
      this.emit('shot', { shooter, target: victimSide, aimed: target, index, dmg: 0, hp: victim.hp, kind });
      this.afterShot();
      return;
    }

    let dmg = kind === 'silver' ? 2 : 1;
    if (s.flags.aim) {
      dmg += s.flags.heavy;
      if (shooter === 'player' && victimSide === 'enemy' && this.has('silver')) {
        dmg += 1;
        this.emit('relicFired', { relic: 'silver' });
      }
    }
    if (victim.vest > 0) {
      const blocked = Math.min(victim.vest, dmg);
      dmg -= blocked;
      victim.vest = 0;
      this.emit('vestBlock', { side: victimSide, blocked });
    }
    if (dmg > 0 && victimSide === 'player' && this.has('rabbitfoot') && !this.rabbitUsed) {
      this.rabbitUsed = true;
      this.emit('misfire', { shooter, target: victimSide, index, reason: 'rabbitfoot' });
      this.afterShot();
      return;
    }
    let poisoned = 0;
    if (kind === 'poison') {
      poisoned = dmg;
      victim.poison += dmg;
      dmg = 0;
    }
    if (dmg > 0 || poisoned > 0) victim.hurt = true;
    this.applyDamage(victimSide, dmg);
    if (kind === 'cursed' && !this.over) {
      for (let k = 0; k < 2; k++) {
        const shiver = makeCard('shiver');
        victim.drawPile.splice(Math.floor(Math.random() * (victim.drawPile.length + 1)), 0, shiver);
      }
    }
    if (victimSide === 'player' && dmg > 0) this.loseSanity(SANITY_LOSS.hit);
    if (victimSide === 'enemy' && shooter === 'player' && dmg > 0) this.loseSanity(victim.hp <= 0 ? SANITY_LOSS.killEnemy : SANITY_LOSS.woundEnemy);
    this.emit('shot', { shooter, target: victimSide, aimed: target, index, dmg, hp: victim.hp, kind, poisoned });

    if (this.over) return;

    if (victimSide === 'enemy' && this.hasTrait('house') && !this.phase2 && victim.hp <= 3) {
      this.phase2 = true;
      this.bullets += 1;
      this.emit('trait', { trait: 'house' });
      this.insertBullet('enemy');
    }
    this.afterShot();
  }

  applyDamage(side, dmg) {
    if (dmg <= 0) return;
    const a = this.actor(side);
    if (side === 'player' && a.hp - dmg <= 0 && this.photoAvailable && !this.photoUsed) {
      this.photoUsed = true;
      a.hp = 1;
      this.emit('relicFired', { relic: 'photo' });
    } else {
      a.hp = Math.max(0, a.hp - dmg);
    }
    if (side === 'player' && this.has('scar')) a.bonus += 1;
    if (a.hp <= 0) this.finish(other(side));
  }

  afterShot() {
    this.cyl.advance(1);
    if (!this.over && this.cyl.liveCount() === 0) this.reload();
  }

  endTurn(side) {
    const a = this.actor(side);
    if (a.flags.smoked && !this.over) {
      a.discard.push(makeCard('shiver'));
      this.emit('smoked', { side });
    }
    if (!this.over && a.flags.staked && !a.hurt) {
      this.pot += a.flags.staked;
      this.emit('potUp', { side, amount: a.flags.staked, pot: this.pot });
    }
    for (const card of a.hand) {
      if (card.temp) a.exhausted.push(card);
      else a.discard.push(card);
    }
    a.hand = [];
    this.emit('turnEnd', { side });
    if (this.over) return;
    if (!this.over && this.cyl.liveCount() === 0) this.reload();
    this.startTurn(other(side));
  }

  finish(winner) {
    this.over = true;
    this.winner = winner;
    if (winner === 'player') this.sanity = clampSanity(this.sanity + SANITY_WIN);
    this.emit('duelEnd', { winner });
  }

  playerDeckAfter() {
    const all = [...this.player.drawPile, ...this.player.discard, ...this.player.hand, ...this.player.exhausted];
    return all.filter((c) => !c.temp);
  }
}
