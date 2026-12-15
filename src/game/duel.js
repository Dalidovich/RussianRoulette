import { CARDS, makeCard, cardCost, cardValue } from '../data/cards.js';
import { ENEMIES } from '../data/enemies.js';
import { RELIC_VALUES } from '../data/relics.js';
import { chance, shuffle, pick } from '../core/rng.js';
import { Cylinder } from './cylinder.js';

export const other = (side) => (side === 'player' ? 'enemy' : 'player');

const MAX_HAND = 8;
const MAX_PULLS = 3;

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
    flags: { aim: false, pulls: 1, heavy: 0, staked: 0 },
  };
}

export class Duel {
  constructor({ hp, maxHp, deck, relics, enemyId }) {
    this.relics = new Set(relics);
    this.enemyId = enemyId;
    this.def = ENEMIES[enemyId];
    const size = (this.def.chambers || 6) + (this.has('heavydrum') ? 1 : 0);
    this.bullets = this.def.bullets;
    this.cyl = new Cylinder(size);
    const playerDeck = deck.map((c) => ({ ...c }));
    this.player = makeActor(
      'player', hp, maxHp,
      3 + (this.has('glove') ? 1 : 0),
      4 + (this.has('sleeve') ? 1 : 0),
      playerDeck,
    );
    this.enemy = makeActor('enemy', this.def.hp, this.def.hp, this.def.nerve, this.def.draw, this.def.deck.map((id) => makeCard(id)));
    this.pot = this.def.coins;
    this.events = [];
    this.turn = 'player';
    this.turnNo = 0;
    this.playerTurns = 0;
    this.enemyTurns = 0;
    this.over = false;
    this.winner = null;
    this.rabbitUsed = false;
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
      hand: a.hand.length, draw: a.drawPile.length, discard: a.discard.length,
    });
    return {
      cyl: {
        pos: cyl.pos,
        size: cyl.size,
        live: cyl.liveCount(),
        p: cyl.probFor('player'),
        chambers: cyl.chambers.map((c, i) => cyl.knowledge('player', i)),
      },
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

  reload() {
    const bullets = Math.min(this.bullets, this.cyl.size - 1);
    this.cyl.reset(bullets);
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
    a.flags = { aim: false, pulls: 1, heavy: 0, staked: 0 };
    a.vest = 0;
    a.bluff = false;
    a.hurt = false;
    a.nerve = Math.max(0, a.nerveMax - a.malus);
    if (a.malus) this.emit('shaken', { side, amount: a.malus });
    a.malus = 0;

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
        this.emit('peek', { side, index: this.cyl.pos, live: this.cyl.current.live });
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
    const insight = this.hasTrait('marked') ? 0.35 : this.hasTrait('house') ? 0.4 : this.hasTrait('seer') ? 0.25 : 0;
    if (insight && chance(insight)) this.cyl.reveal('enemy');
  }

  insertBullet(side) {
    const empties = this.cyl.chambers.map((c, i) => (!c.fired && !c.live ? i : -1)).filter((i) => i >= 0);
    if (!empties.length) return false;
    const i = pick(empties);
    const c = this.cyl.chambers[i];
    c.live = true;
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
    return true;
  }

  playCard(side, index) {
    if (!this.canPlay(side, index)) return false;
    const a = this.actor(side);
    const [card] = a.hand.splice(index, 1);
    a.nerve -= cardCost(card);
    this.emit('cardPlayed', { side, card });
    this.applyCard(side, card);
    if (card.temp || CARDS[card.id].exhaust) a.exhausted.push(card);
    else a.discard.push(card);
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
        this.emit('peek', { side, index: cyl.pos, live: cyl.current.live && !cyl.current.fired });
        break;
      case 'spin':
        cyl.spin();
        this.emit('spin', { side, pos: cyl.pos });
        if (side === 'player' && this.has('lighter')) {
          cyl.reveal('player');
          this.emit('relicFired', { relic: 'lighter' });
          this.emit('peek', { side, index: cyl.pos, live: cyl.current.live && !cyl.current.fired });
        }
        break;
      case 'skip':
        cyl.advance(1);
        this.emit('skip', { side, pos: cyl.pos });
        if (card.up) {
          cyl.reveal(side);
          this.emit('peek', { side, index: cyl.pos, live: cyl.current.live && !cyl.current.fired });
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
    this.emit('trigger', { shooter, target, index, risk: cyl.probFor(shooter, index) });

    if (c.fired || !c.live) {
      c.fired = true;
      c.live = false;
      cyl.revealAll(index);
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
      } else if (target === 'player' && this.has('mirror') && chance(RELIC_VALUES.mirror)) {
        victimSide = shooter;
        this.emit('reflect', { shooter, target, reason: 'mirror' });
      }
    }

    if (victimSide === 'player' && this.has('rabbitfoot') && !this.rabbitUsed) {
      this.rabbitUsed = true;
      this.emit('misfire', { shooter, target: victimSide, index, reason: 'rabbitfoot' });
      this.afterShot();
      return;
    }

    let dmg = 1;
    if (s.flags.aim) {
      dmg += s.flags.heavy;
      if (shooter === 'player' && this.has('silver')) dmg += 1;
    }
    const victim = this.actor(victimSide);
    if (victim.vest > 0) {
      const blocked = Math.min(victim.vest, dmg);
      dmg -= blocked;
      victim.vest = 0;
      this.emit('vestBlock', { side: victimSide, blocked });
    }
    victim.hp = Math.max(0, victim.hp - dmg);
    victim.hurt = true;
    this.emit('shot', { shooter, target: victimSide, aimed: target, index, dmg, hp: victim.hp });

    if (victim.hp <= 0) {
      this.finish(other(victimSide));
      return;
    }

    if (victimSide === 'enemy' && this.hasTrait('house') && !this.phase2 && victim.hp <= 3) {
      this.phase2 = true;
      this.bullets += 1;
      this.emit('trait', { trait: 'house' });
      this.insertBullet('enemy');
    }
    this.afterShot();
  }

  afterShot() {
    this.cyl.advance(1);
    if (!this.over && this.cyl.liveCount() === 0) this.reload();
  }

  endTurn(side) {
    const a = this.actor(side);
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
    this.emit('duelEnd', { winner });
  }

  playerDeckAfter() {
    const all = [...this.player.drawPile, ...this.player.discard, ...this.player.hand, ...this.player.exhausted];
    return all.filter((c) => !c.temp);
  }
}
