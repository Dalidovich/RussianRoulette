import { randInt, shuffle } from '../core/rng.js';

export class Cylinder {
  constructor(size) {
    this.size = size;
    this.chambers = [];
    this.pos = 0;
    this.reset(0);
  }

  reset(bullets, rollKind = () => 'normal') {
    this.chambers = Array.from({ length: this.size }, () => ({
      live: false,
      kind: 'normal',
      fired: false,
      known: { player: false, enemy: false },
    }));
    const slots = shuffle([...Array(this.size).keys()]).slice(0, Math.min(bullets, this.size));
    for (const i of slots) {
      this.chambers[i].live = true;
      this.chambers[i].kind = rollKind();
    }
    this.pos = randInt(this.size);
  }

  clone() {
    const c = Object.create(Cylinder.prototype);
    c.size = this.size;
    c.pos = this.pos;
    c.chambers = this.chambers.map((ch) => ({ ...ch, known: { ...ch.known } }));
    return c;
  }

  get current() {
    return this.chambers[this.pos];
  }

  index(offset) {
    return (((this.pos + offset) % this.size) + this.size) % this.size;
  }

  liveCount() {
    return this.chambers.filter((c) => !c.fired && c.live).length;
  }

  unfiredIndices() {
    return this.chambers.map((c, i) => (c.fired ? -1 : i)).filter((i) => i >= 0);
  }

  unknownIndices(side) {
    return this.chambers.map((c, i) => (!c.fired && !c.known[side] ? i : -1)).filter((i) => i >= 0);
  }

  knowledge(side, i = this.pos) {
    const c = this.chambers[i];
    if (c.fired) return 'fired';
    if (c.known[side]) return c.live ? 'live' : 'empty';
    return 'unknown';
  }

  kindFor(side, i = this.pos) {
    const c = this.chambers[i];
    return !c.fired && c.live && c.known[side] ? c.kind : null;
  }

  probFor(side, i = this.pos) {
    const c = this.chambers[i];
    if (c.fired) return 0;
    if (c.known[side]) return c.live ? 1 : 0;
    const knownLive = this.chambers.filter((x) => !x.fired && x.known[side] && x.live).length;
    const unknown = this.unknownIndices(side).length;
    if (!unknown) return 0;
    return Math.max(0, Math.min(1, (this.liveCount() - knownLive) / unknown));
  }

  averageProb() {
    const unfired = this.unfiredIndices().length;
    return unfired ? this.liveCount() / unfired : 0;
  }

  nextUnfired(from, step = 1) {
    for (let k = 1; k <= this.size; k++) {
      const i = (((from + k * step) % this.size) + this.size) % this.size;
      if (!this.chambers[i].fired) return i;
    }
    return from;
  }

  settle() {
    if (this.chambers[this.pos].fired) this.pos = this.nextUnfired(this.pos);
  }

  advance(n = 1) {
    for (let k = 0; k < n; k++) this.pos = this.nextUnfired(this.pos);
  }

  peekIndex() {
    return this.nextUnfired(this.pos);
  }

  spin() {
    const unfired = this.unfiredIndices();
    const others = unfired.filter((i) => i !== this.pos);
    const options = others.length ? others : unfired;
    this.pos = options.length ? options[randInt(options.length)] : randInt(this.size);
  }

  canMove() {
    return this.unfiredIndices().length > 1;
  }

  forget(side, emptiesOnly) {
    let count = 0;
    for (const c of this.chambers) {
      if (c.fired || !c.known[side]) continue;
      if (emptiesOnly && c.live) continue;
      c.known[side] = false;
      count++;
    }
    return count;
  }

  reveal(side, i = this.pos) {
    this.chambers[i].known[side] = true;
  }

  revealAll(i) {
    this.chambers[i].known.player = true;
    this.chambers[i].known.enemy = true;
  }
}
