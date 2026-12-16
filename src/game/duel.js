import {
  CARDS, RARITY_WEIGHT, makeCard, cardCost, cardValue, BLOODLETTING_NERVE,
} from '../data/cards.js';
import { ENEMIES } from '../data/enemies.js';
import { RELIC_VALUES, QUIET_RELICS } from '../data/relics.js';
import { BASE_NERVE, VENGEANCE_HEAL_CHANCE } from '../data/characters.js';
import { heatHas } from '../data/heat.js';
import { chance, shuffle, pick, weightedPick, randInt } from '../core/rng.js';
import { Cylinder } from './cylinder.js';

export const other = (side) => (side === 'player' ? 'enemy' : 'player');

const MAX_HAND = 8;
const MAX_PULLS = 3;
const SPECIAL_CHANCE = [0.12, 0.2, 0.28];
const DEFAULT_AMMO = { silver: 1, blank: 2, poison: 1.5, cursed: 1.5 };
const RARITY_ORDER = ['common', 'uncommon', 'rare'];
const CHAOS_UPGRADE = 0.3;
export const LOW_SANITY = 20;
export const SANITY_LOSS = { hit: 10, riskyClick: 5, woundEnemy: 3, killEnemy: 6 };
export const SANITY_WIN = 2;
export const SANITY_CALM = 1;
const PATIENCE_CAP = 2;
const STAREDOWN_CAP = 3;
const POT_CAP = 2;
const TELL_CARDS = ['spin', 'skip', 'pass'];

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
    idle: 0,
    stash: 0,
    charge: 0,
    flags: { aim: false, pulls: 1, heavy: 0, staked: 0, played: 0 },
  };
}

export class Duel {
  constructor({
    hp, maxHp, deck, relics, enemyId, sanity = 100, photo = false, chaos = false, blind = false, cardPool = [],
    nerve = BASE_NERVE, hoard = 0, vengeance = false, heat = 0,
  }) {
    this.heat = heat;
    this.silent = false;
    this.tells = { player: new Set(), enemy: new Set() };
    this.relics = new Set(relics);
    this.vengeance = vengeance;
    this.hoard = hoard + (this.has('piggy') ? RELIC_VALUES.piggy : 0);
    this.chaos = chaos;
    this.blind = blind;
    this.weighed = false;
    this.cardPool = cardPool;
    this.enemyId = enemyId;
    this.def = ENEMIES[enemyId];
    this.sanity = sanity;
    this.photoAvailable = photo;
    this.photoUsed = false;
    this.watchUsed = false;
    this.undoSnap = null;
    const size = (this.def.chambers || 6) + (this.has('heavydrum') ? 1 : 0);
    const boss = this.def.tier === 'boss';
    this.bullets = this.def.bullets + (this.has('cat') ? 1 : 0) + (boss && heatHas(heat, 'arsenal') ? 1 : 0);
    this.specialChance = this.def.special ?? SPECIAL_CHANCE[this.def.act];
    this.ammo = this.def.ammo || DEFAULT_AMMO;
    this.cyl = new Cylinder(size);
    const playerDeck = deck.map((c) => ({ ...c }));
    this.player = makeActor(
      'player', hp, maxHp,
      nerve + (this.has('glove') ? 1 : 0),
      4 + (this.has('sleeve') ? 1 : 0),
      playerDeck,
    );
    const enemyHp = this.def.hp + (this.def.tier !== 'normal' && heatHas(heat, 'tough') ? 1 : 0);
    const sharp = heatHas(heat, 'sharp') && this.def.deck.length ? 1 : 0;
    this.enemy = makeActor('enemy', enemyHp, enemyHp, this.def.nerve, this.def.draw + sharp, this.def.deck.map((id) => makeCard(id)));
    this.pot = this.def.coins * (this.has('cat') ? 2 : 1);
    this.potCap = this.pot * POT_CAP;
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
    if (this.silent) return;
    this.events.push({ type, ...data, snap: this.snapshot() });
  }

  clone() {
    const d = Object.assign(Object.create(Duel.prototype), this);
    d.relics = new Set(this.relics);
    d.cyl = this.cyl.clone();
    d.player = structuredClone(this.player);
    d.enemy = structuredClone(this.enemy);
    d.tells = { player: new Set(this.tells.player), enemy: new Set(this.tells.enemy) };
    d.events = [];
    d.undoSnap = null;
    d.silent = true;
    return d;
  }

  clearTells(...sides) {
    for (const side of sides) this.tells[side].clear();
  }

  snapshot() {
    const cyl = this.cyl;
    const actorSnap = (a) => ({
      hp: a.hp, maxHp: a.maxHp, nerve: a.nerve, nerveMax: a.nerveMax,
      vest: a.vest, bluff: a.bluff, aim: a.flags.aim, heavy: a.flags.heavy, pulls: a.flags.pulls, malus: a.malus,
      hand: a.hand.length, draw: a.drawPile.length, discard: a.discard.length, poison: a.poison, bonus: a.bonus,
      empathy: !!a.flags.empathy, idle: a.idle, charge: a.charge, stigmata: !!a.flags.stigmata,
    });
    const hidden = this.countHidden();
    return {
      cyl: {
        pos: cyl.pos,
        size: cyl.size,
        live: hidden ? null : cyl.liveCount(),
        p: hidden ? null : cyl.probFor('player'),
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

  countHidden() {
    return this.blind && !this.weighed;
  }

  randomCardOf(rarity) {
    const pool = this.cardPool.filter((id) => !rarity || CARDS[id].rarity === rarity);
    return pool.length ? pick(pool) : null;
  }

  addTempCard(a, id, up = false) {
    if (!id || a.hand.length >= MAX_HAND) return null;
    const card = makeCard(id, up);
    card.temp = true;
    a.hand.push(card);
    this.emit('draw', { side: a.side, card });
    return card;
  }

  discardCard(a, card) {
    if (card.temp) a.exhausted.push(card);
    else a.discard.push(card);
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
    let bullets = this.bullets;
    const wheel = this.has('wheel') ? randInt(3) - 1 : 0;
    bullets = Math.max(1, Math.min(bullets + wheel, this.cyl.size - 1));
    this.cyl.reset(bullets, () => this.rollKind());
    this.clearTells('player', 'enemy');
    this.weighed = false;
    this.emit('reload', { bullets: this.countHidden() ? null : bullets, size: this.cyl.size, pos: this.cyl.pos });
    if (wheel) this.emit('relicFired', { relic: 'wheel' });
    if (this.countHidden()) this.emit('heftHint', { weight: this.weightOf(bullets) });
  }

  weightOf(bullets) {
    const ratio = bullets / this.cyl.size;
    if (ratio <= 1 / 3) return 'light';
    if (ratio >= 1 / 2) return 'heavy';
    return 'normal';
  }

  chaosRarity(base) {
    const rolled = weightedPick(Object.entries(RARITY_WEIGHT).map(([value, weight]) => ({ value, weight })));
    return RARITY_ORDER.indexOf(rolled) > RARITY_ORDER.indexOf(base) ? rolled : base;
  }

  chaosSwap(card) {
    const def = CARDS[card.id];
    if (card.temp || def.owner || def.rarity === 'curse') return card;
    const id = this.randomCardOf(this.chaosRarity(def.rarity));
    if (!id) return card;
    const sub = makeCard(id, card.up || chance(CHAOS_UPGRADE));
    sub.temp = true;
    sub.chaos = true;
    this.player.discard.push(card);
    return sub;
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
      let card = a.drawPile.pop();
      if (this.chaos && a.side === 'player') card = this.chaosSwap(card);
      a.hand.push(card);
      this.emit('draw', { side: a.side, card });
    }
  }

  startTurn(side) {
    this.turn = side;
    this.turnNo++;
    const a = this.actor(side);
    a.flags = {
      aim: false, pulls: 1, heavy: 0, staked: 0, stringUsed: false, smoked: false, empathy: false, played: 0, stigmata: false,
    };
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
      this.applyDamage(side, dmg, false);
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
    if (a.idle) {
      a.nerve += a.idle;
      if (side === 'player') this.emit('relicFired', { relic: 'hourglass' });
      this.emit('patience', { side, amount: a.idle });
    }
    if (a.stash) {
      a.nerve += a.stash;
      if (side === 'player' && this.has('piggy')) this.emit('relicFired', { relic: 'piggy' });
      this.emit('hoard', { side, amount: a.stash });
      a.stash = 0;
    }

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
        if (this.has('tarot') && this.addTempCard(a, this.randomCardOf('rare'))) this.emit('relicFired', { relic: 'tarot' });
      }
      if (this.has('twoface')) {
        const delta = chance(0.5) ? 1 : -1;
        a.nerve = Math.max(0, a.nerve + delta);
        this.emit('relicFired', { relic: 'twoface' });
        this.emit('coinToss', { side, delta });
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

  insertBullet(side, kind = 'normal') {
    const empties = this.cyl.chambers.map((c, i) => (!c.fired && !c.live ? i : -1)).filter((i) => i >= 0);
    if (!empties.length) return false;
    const i = pick(empties);
    const c = this.cyl.chambers[i];
    c.live = true;
    c.kind = kind;
    c.known[side] = true;
    const forgot = this.cyl.forget(other(side), true) + (c.known[other(side)] ? 1 : 0);
    c.known[other(side)] = false;
    this.clearTells(other(side));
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
    if (card.id === 'empathy' && (a.flags.empathy || a.flags.aim)) return false;
    if (card.id === 'laundry' && !this.recyclable(a).length) return false;
    if (card.id === 'bloodletting' && a.hp <= 1) return false;
    if (card.id === 'rig' && this.rigTarget(side) < 0) return false;
    if (card.id === 'bravado' && a.hp >= a.maxHp) return false;
    if (card.id === 'hipshot' && a.flags.aim) return false;
    if (card.id === 'heft' && !this.countHidden()) return false;
    if (card.id === 'verdict' && a.flags.aim) return false;
    if (card.id === 'contemplation' && !this.cyl.unknownIndices(side).length) return false;
    if (card.id === 'stigmata' && a.flags.stigmata) return false;
    if (card.id === 'retribution' && (a.flags.aim || a.charge <= 0)) return false;
    return true;
  }

  quietPays(side) {
    if (side === 'enemy') return this.hasTrait('patient');
    return QUIET_RELICS.some((id) => this.has(id));
  }

  hoardCap(side) {
    return side === 'player' ? this.hoard : 0;
  }

  resists(side) {
    return side === 'player' && this.hasTrait('steady');
  }

  recyclable(a) {
    return a.exhausted.filter((c) => !c.temp);
  }

  rigTarget(side) {
    const cyl = this.cyl;
    if (cyl.knowledge(side) !== 'live') return -1;
    const empties = cyl.chambers.map((c, i) => (i !== cyl.pos && !c.fired && !c.live && c.known[side] ? i : -1)).filter((i) => i >= 0);
    return empties.length ? empties[0] : -1;
  }

  knownEmpties(side) {
    return this.cyl.chambers.filter((c) => !c.fired && !c.live && c.known[side]).length;
  }

  captureState() {
    return structuredClone({
      chambers: this.cyl.chambers, pos: this.cyl.pos, player: this.player, enemy: this.enemy,
      pot: this.pot, bullets: this.bullets, phase2: this.phase2, sanity: this.sanity,
      rabbitUsed: this.rabbitUsed, mirrorUsed: this.mirrorUsed, photoUsed: this.photoUsed, weighed: this.weighed,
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
    this.weighed = s.weighed;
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
    a.flags.played += 1;
    this.emit('cardPlayed', { side, card });
    const tell = this.tellIndex(side, card);
    this.applyCard(side, card);
    if (tell >= 0) this.tells[other(side)].add(tell);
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

  tellIndex(side, card) {
    const c = this.cyl.current;
    const visible = !c.fired && c.known[side] && !c.known[other(side)];
    return visible && TELL_CARDS.includes(card.id) ? this.cyl.pos : -1;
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
        this.clearTells('player', 'enemy');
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
        if (this.resists(side)) {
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
        this.heal(side, 1);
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
      case 'redeal': {
        const n = a.hand.length;
        for (const c of a.hand) this.discardCard(a, c);
        a.hand = [];
        this.emit('redeal', { side, n });
        this.drawCards(a, n);
        break;
      }
      case 'sip':
        this.sanity = clampSanity(this.sanity + val);
        this.emit('sip', { side, amount: val });
        this.drawCards(a, 1);
        break;
      case 'empathy':
        a.flags.empathy = true;
        this.emit('empathyReady', { side });
        if (card.up) this.drawCards(a, 1);
        break;
      case 'laundry': {
        const picked = shuffle(this.recyclable(a)).slice(0, val);
        for (const c of picked) {
          a.exhausted.splice(a.exhausted.indexOf(c), 1);
          if (a.hand.length < MAX_HAND) a.hand.push(c);
          else a.discard.push(c);
        }
        this.emit('laundry', { side, cards: picked });
        break;
      }
      case 'bloodletting':
        this.applyDamage(side, 1);
        a.nerve += BLOODLETTING_NERVE;
        this.emit('bloodletting', { side, hp: a.hp, nerve: BLOODLETTING_NERVE });
        this.drawCards(a, val);
        break;
      case 'rig': {
        const j = this.rigTarget(side);
        if (j < 0) {
          this.emit('fizzle', { side });
          break;
        }
        const ci = cyl.chambers[cyl.pos];
        const cj = cyl.chambers[j];
        [ci.live, cj.live] = [cj.live, ci.live];
        [ci.kind, cj.kind] = [cj.kind, ci.kind];
        ci.known[other(side)] = false;
        cj.known[other(side)] = false;
        this.clearTells('player', 'enemy');
        this.emit('rig', { side, a: cyl.pos, b: j });
        break;
      }
      case 'plant':
        for (let k = 0; k < val; k++) o.drawPile.splice(randInt(o.drawPile.length + 1), 0, makeCard('shiver'));
        this.emit('plant', { side, n: val });
        break;
      case 'bravado': {
        const gain = Math.min(a.maxHp - a.hp, val);
        a.nerve += gain;
        this.emit('nerve', { side, amount: gain });
        break;
      }
      case 'hipshot':
        for (const c of a.hand) this.discardCard(a, c);
        a.hand = [];
        a.flags.aim = true;
        if (card.up) a.flags.heavy += 1;
        this.emit('aim', { side });
        break;
      case 'handload':
        if (!this.insertBullet(side, 'silver')) this.emit('fizzle', { side });
        break;
      case 'oil': {
        const next = cyl.peekIndex();
        cyl.reveal(side);
        this.peekEvent(side, cyl.pos);
        if (next !== cyl.pos) {
          cyl.reveal(side, next);
          this.peekEvent(side, next);
        }
        break;
      }
      case 'heft':
        this.weighed = true;
        this.emit('heft', { side, live: cyl.liveCount() });
        break;
      case 'coinflip':
        if (chance(0.5)) {
          if (a.flags.aim) a.flags.heavy += 1;
          a.flags.aim = true;
          this.emit('coinflip', { side, heads: true });
          this.emit('aim', { side });
        } else {
          a.nerve += val;
          this.emit('coinflip', { side, heads: false });
          this.emit('nerve', { side, amount: val });
        }
        break;
      case 'joker':
        for (let k = 0; k < val; k++) this.addTempCard(a, this.randomCardOf(null));
        break;
      case 'verdict':
        a.flags.aim = true;
        a.flags.heavy += 1;
        this.emit('aim', { side });
        break;
      case 'contemplation': {
        const seen = cyl.unknownIndices(side);
        for (const i of seen) cyl.reveal(side, i);
        this.emit('contemplation', { side, lives: seen.filter((i) => cyl.chambers[i].live).length });
        break;
      }
      case 'staredown':
        if (this.resists(side)) {
          this.emit('resist', { side: other(side) });
        } else {
          o.malus = Math.min(o.malus + 2, STAREDOWN_CAP);
          this.emit('intimidate', { side });
        }
        break;
      case 'stigmata':
        a.flags.stigmata = true;
        this.emit('stigmata', { side });
        this.drawCards(a, val);
        break;
      case 'retribution':
        a.flags.aim = true;
        a.flags.heavy += 1;
        this.emit('aim', { side });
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
      if (shooter === 'player' && target === 'player' && !s.flags.played && this.has('pokerface')) this.pokerface();
      if (shooter === 'player' && target === 'player' && this.has('stray') && chance(RELIC_VALUES.stray)) {
        this.emit('relicFired', { relic: 'stray' });
        this.applyDamage('enemy', 1);
        this.emit('stray', { hp: this.enemy.hp });
      }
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

    const avenging = this.vengeance && shooter === 'player' && victimSide === 'enemy';
    const charge = avenging ? s.charge : 0;
    const hollow = avenging && charge <= 0;
    let dmg = kind === 'silver' ? 2 : 1;
    if (avenging) dmg = hollow ? 0 : dmg - 1 + charge;
    const mirrored = victimSide === shooter && target === shooter && s.flags.empathy ? dmg : 0;
    if (s.flags.aim && !hollow) {
      dmg += s.flags.heavy;
      if (shooter === 'player' && victimSide === 'enemy' && this.has('silver')) {
        dmg += 1;
        this.emit('relicFired', { relic: 'silver' });
      }
    }
    if (avenging && !hollow) {
      s.charge = 0;
      this.emit('vengeance', { side: shooter, amount: charge });
    }
    if (victim.vest > 0 && dmg > 0) {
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
    const echo = mirrored ? this.applyEmpathy(victimSide, kind, mirrored) : null;
    if (this.over && this.winner === victimSide) victim.hp = Math.max(1, victim.hp - dmg);
    else this.applyDamage(victimSide, dmg);
    if (kind === 'cursed' && !this.over) {
      for (let k = 0; k < 2; k++) {
        const shiver = makeCard('shiver');
        victim.drawPile.splice(Math.floor(Math.random() * (victim.drawPile.length + 1)), 0, shiver);
      }
    }
    if (victimSide === 'player' && dmg > 0) this.loseSanity(SANITY_LOSS.hit);
    if (victimSide === 'enemy' && shooter === 'player' && dmg > 0) this.loseSanity(victim.hp <= 0 ? SANITY_LOSS.killEnemy : SANITY_LOSS.woundEnemy);
    this.emit('shot', { shooter, target: victimSide, aimed: target, index, dmg, hp: victim.hp, kind, poisoned, hollow });
    if (echo) this.emit('empathy', { side: other(victimSide), ...echo });

    if (this.over) return;

    if (victimSide === 'enemy' && this.hasTrait('house') && !this.phase2 && victim.hp <= 3) {
      this.phase2 = true;
      this.bullets += 1;
      this.emit('trait', { trait: 'house' });
      this.insertBullet('enemy');
    }
    this.afterShot();
  }

  pokerface() {
    this.emit('relicFired', { relic: 'pokerface' });
    if (this.resists('player')) {
      this.emit('resist', { side: 'enemy' });
      return;
    }
    this.enemy.malus = Math.min(this.enemy.malus + 1, 2);
    this.emit('pokerface', { side: 'player' });
  }

  applyEmpathy(fromSide, kind, amount) {
    const toSide = other(fromSide);
    const o = this.actor(toSide);
    o.hurt = true;
    if (kind === 'poison') {
      o.poison += amount;
      return { dmg: 0, poisoned: amount, hp: o.hp };
    }
    this.applyDamage(toSide, amount);
    if (toSide === 'enemy') this.loseSanity(o.hp <= 0 ? SANITY_LOSS.killEnemy : SANITY_LOSS.woundEnemy);
    return { dmg: amount, poisoned: 0, hp: o.hp };
  }

  applyDamage(side, dmg, charges = true) {
    if (dmg <= 0) return;
    const a = this.actor(side);
    const before = a.hp;
    if (side === 'player' && a.hp - dmg <= 0 && this.photoAvailable && !this.photoUsed) {
      this.photoUsed = true;
      a.hp = 1;
      this.emit('relicFired', { relic: 'photo' });
    } else {
      a.hp = Math.max(0, a.hp - dmg);
    }
    if (side === 'player' && this.has('scar')) a.bonus += 1;
    const lost = before - a.hp;
    if (side === 'player' && this.vengeance && charges && lost > 0) a.charge += lost + (a.flags.stigmata ? 1 : 0);
    if (a.hp <= 0) this.finish(other(side));
  }

  heal(side, amount) {
    const a = this.actor(side);
    if (side === 'player' && this.vengeance && !chance(VENGEANCE_HEAL_CHANCE)) {
      this.emit('healFail', { side });
      return;
    }
    a.hp = Math.min(a.maxHp, a.hp + amount);
    this.emit('heal', { side, amount, hp: a.hp });
    if (side === 'player' && this.vengeance && a.charge > 0) {
      const burned = a.charge;
      a.charge = 0;
      this.emit('chargeBurn', { side, amount: burned });
    }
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
    const raise = Math.min(a.flags.staked, Math.max(0, this.potCap - this.pot));
    if (!this.over && raise > 0 && !a.hurt) {
      this.pot += raise;
      this.emit('potUp', { side, amount: raise, pot: this.pot });
    }
    const quiet = !a.flags.played;
    if (!this.over) this.settleQuietTurn(side, quiet);
    if (!this.over && quiet && side === 'player' && this.has('pockets') && a.hand.length) {
      this.emit('relicFired', { relic: 'pockets' });
      this.emit('pockets', { side, n: a.hand.length });
    } else {
      for (const card of a.hand) this.discardCard(a, card);
      a.hand = [];
    }
    this.emit('turnEnd', { side });
    if (this.over) return;
    if (!this.over && this.cyl.liveCount() === 0) this.reload();
    this.startTurn(other(side));
  }

  settleQuietTurn(side, quiet) {
    const a = this.actor(side);
    const patient = side === 'player' ? this.has('hourglass') : this.hasTrait('patient');
    a.idle = patient && quiet ? Math.min(a.idle + 1, PATIENCE_CAP) : 0;
    a.stash = Math.min(a.nerve, this.hoardCap(side));
    if (quiet && side === 'player' && this.has('pipe')) {
      this.sanity = clampSanity(this.sanity + RELIC_VALUES.pipe);
      this.emit('relicFired', { relic: 'pipe' });
      this.emit('pipe', { side, amount: RELIC_VALUES.pipe });
    }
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
