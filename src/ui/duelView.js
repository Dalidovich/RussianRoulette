import { t } from '../core/i18n.js';
import { Duel, LOW_SANITY } from '../game/duel.js';
import { duelOptions } from '../game/run.js';
import { markSeen } from '../core/profile.js';
import { pick } from '../core/rng.js';
import { chooseAction } from '../game/ai.js';
import { ENEMIES } from '../data/enemies.js';
import { sfx, setTension, stopTension } from '../audio/sfx.js';
import {
  el, clear, $, button, cardView, cardName, hearts, nervePips, wait, hideTooltip,
} from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const RING_R = 62;
const CH_R = 16;
const KIND_COLORS = { normal: '#d4a32c', silver: '#eef4ff', blank: '#8a8a96', poison: '#7ad04a', cursed: '#b060e0' };
const GLITCH_CHARS = '#%&@$!?¤§░▒▓█';

function garble(text, amount) {
  return [...text].map((ch) => (ch !== ' ' && Math.random() < amount ? GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)] : ch)).join('');
}

export function glitchLevel(sanity) {
  if (sanity >= 70) return 0;
  if (sanity >= 45) return 1;
  if (sanity >= LOW_SANITY) return 2;
  return 3;
}

function svg(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

export class DuelView {
  constructor(app) {
    this.app = app;
    this.stage = app.stage;
    this.busy = false;
    this.ringRotation = 0;
    this.ringPos = 0;
    this.ringSize = 0;
  }

  get enemyName() {
    return t(`enemy.${this.duel.enemyId}`);
  }

  async run(enemyId, tier) {
    const run = this.app.run;
    this.tier = tier;
    this.duel = new Duel(duelOptions(run, enemyId));
    const duel = this.duel;
    markSeen('enemies', enemyId);
    this.def = ENEMIES[enemyId];
    this.hasAbacus = run.relics.includes('abacus');
    clear($('log'));
    clear($('hand'));
    clear($('pull-wrap'));
    $('duel-ui').classList.remove('hidden');
    this.stage.setEnemy(this.def.look);
    this.stage.setChamberCount(duel.cyl.size);
    this.stage.setPot(duel.pot);
    this.stage.setBaseRed(run.hp <= 1 ? 0.18 : 0);
    this.buildRing(duel.cyl.size);
    this.applySnap(duel.snapshot());
    await Promise.all([this.stage.fadeIn(600), this.stage.enemyIntro()]);
    if (tier === 'boss') sfx.sting();
    await this.say(t(`enemy.${enemyId}.line`), 2200);

    duel.start();
    this.startGlitches();
    await this.play(duel.drain());
    while (!duel.over) {
      if (duel.turn === 'player') await this.playerTurn();
      else await this.enemyTurn();
    }
    clear($('hand'));
    clear($('pull-wrap'));
    this.stopGlitches();
    stopTension();
    this.stage.setTension(0);
    await wait(900);
    return duel;
  }

  startGlitches() {
    this.stopGlitches();
    const tick = () => {
      const level = glitchLevel(this.duel.sanity);
      this.stage.glitchBase = [0, 0.03, 0.08, 0.16][level];
      if (level > 0 && !this.duel.over) this.glitchOnce(level);
      const delay = level === 0 ? 2500 : [0, 5200, 3200, 1800][level] * (0.5 + Math.random());
      this.glitchTimer = setTimeout(tick, delay);
    };
    this.glitchTimer = setTimeout(tick, 2500);
  }

  stopGlitches() {
    clearTimeout(this.glitchTimer);
    this.glitchTimer = null;
    this.stage.glitchBase = 0;
    $('cylinder-panel').classList.remove('glitchy');
  }

  glitchOnce(level) {
    const roll = Math.random();
    this.stage.glitchSpike = 0.25 + level * 0.2;
    if (roll < 0.45) this.glitchRing(level);
    else if (roll < 0.7) this.glitchHand();
    else if (roll < 0.85 && level >= 2) this.glitchLog();
    else this.glitchRing(0);
  }

  glitchRing(level) {
    const panel = $('cylinder-panel');
    const snap = this.lastSnap;
    panel.classList.add('glitchy');
    if (level > 0 && snap) {
      const fake = structuredClone(snap.cyl);
      const victims = fake.chambers.map((k, i) => (k === 'fired' ? -1 : i)).filter((i) => i >= 0);
      const count = Math.min(victims.length, level);
      for (let n = 0; n < count; n++) {
        const i = pick(victims);
        fake.chambers[i] = pick(['unknown', 'empty', 'live']);
        fake.kinds[i] = fake.chambers[i] === 'live' ? pick(Object.keys(KIND_COLORS)) : null;
      }
      if (this.hasAbacus && fake.p !== null) fake.p = Math.random();
      this.renderRing(fake);
    }
    setTimeout(() => {
      panel.classList.remove('glitchy');
      if (this.lastSnap) this.renderRing(this.lastSnap.cyl);
    }, 180 + Math.random() * 320);
  }

  glitchHand() {
    const names = [...document.querySelectorAll('#hand .card-name')];
    if (!names.length) {
      this.glitchRing(0);
      return;
    }
    const node = pick(names);
    const original = node.textContent;
    node.textContent = garble(original, 0.6);
    node.classList.add('glitch-text');
    setTimeout(() => {
      node.textContent = original;
      node.classList.remove('glitch-text');
    }, 350);
  }

  glitchLog() {
    const box = $('log');
    const line = el('div', 'log-line bad glitch-text', garble(t(`log.glitch.${1 + Math.floor(Math.random() * 5)}`), 0.15));
    box.append(line);
    setTimeout(() => line.remove(), 900);
  }

  async say(text, ms) {
    const bubble = $('speech');
    bubble.textContent = `«${text}»`;
    bubble.classList.remove('hidden');
    await wait(ms);
    bubble.classList.add('hidden');
  }

  log(text, kind = '') {
    const box = $('log');
    for (const old of box.children) old.classList.add('old');
    box.append(el('div', `log-line ${kind}`, text));
    while (box.children.length > 7) box.removeChild(box.firstChild);
  }

  banner(text, bad = false) {
    const b = $('turn-banner');
    b.textContent = text;
    b.className = bad ? 'bad' : '';
    void b.offsetWidth;
    b.classList.remove('hidden');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.add('hidden'), 1150);
  }

  buildRing(size) {
    const panel = clear($('cylinder-panel'));
    panel.className = 'panel';
    const root = svg('svg', { viewBox: '0 0 180 180' });
    root.append(svg('circle', { cx: 90, cy: 90, r: RING_R + CH_R + 6, fill: '#1a1c22', stroke: '#000', 'stroke-width': 4 }));
    const rot = svg('g', { class: 'ring-rot' });
    this.chamberNodes = [];
    for (let i = 0; i < size; i++) {
      const a = (i / size) * Math.PI * 2 - Math.PI / 2;
      const cx = 90 + Math.cos(a) * RING_R;
      const cy = 90 + Math.sin(a) * RING_R;
      const g = svg('g');
      const outer = svg('circle', { cx, cy, r: CH_R, 'stroke-width': 3 });
      const inner = svg('circle', { cx, cy, r: CH_R * 0.5 });
      const x1 = svg('line', { x1: cx - 6, y1: cy - 6, x2: cx + 6, y2: cy + 6, stroke: '#555', 'stroke-width': 3 });
      const x2 = svg('line', { x1: cx + 6, y1: cy - 6, x2: cx - 6, y2: cy + 6, stroke: '#555', 'stroke-width': 3 });
      const title = svg('title');
      g.append(outer, inner, x1, x2, title);
      rot.append(g);
      this.chamberNodes.push({ outer, inner, x1, x2, title });
    }
    root.append(rot);
    root.append(svg('circle', { cx: 90, cy: 90, r: 20, fill: '#2a2c34', stroke: '#000', 'stroke-width': 3 }));
    this.centerText = svg('text', { x: 90, y: 97, 'text-anchor': 'middle', fill: '#e8b84a', 'font-size': 20, 'font-family': 'Lucida Console, monospace', 'font-weight': 'bold' });
    root.append(this.centerText);
    root.append(svg('polygon', { points: `80,${90 - RING_R - CH_R - 16} 100,${90 - RING_R - CH_R - 16} 90,${90 - RING_R - CH_R - 3}`, fill: '#d83a2e', stroke: '#000', 'stroke-width': 2 }));
    panel.append(root);
    this.ringRot = rot;
    this.cylInfo = el('div', 'cyl-info');
    this.cylChance = el('div', 'cyl-chance');
    panel.append(this.cylInfo, this.cylChance);
    this.ringSize = size;
    this.ringRotation = 0;
    this.ringPos = 0;
  }

  rotateRing(pos, extraTurns = 0) {
    const step = 360 / this.ringSize;
    let delta = (((pos - this.ringPos) % this.ringSize) + this.ringSize) % this.ringSize;
    this.ringRotation -= delta * step + extraTurns * 360;
    this.ringPos = pos;
    this.ringRot.classList.toggle('spin', extraTurns > 0);
    this.ringRot.style.transform = `rotate(${this.ringRotation}deg)`;
  }

  renderRing(cyl) {
    if (cyl.size !== this.ringSize) this.buildRing(cyl.size);
    cyl.chambers.forEach((k, i) => {
      const kind = cyl.kinds ? cyl.kinds[i] : null;
      const n = this.chamberNodes[i];
      const isCur = i === cyl.pos;
      const styles = {
        unknown: ['#3a3844', '#77708a', '#2a2832'],
        empty: ['#16261a', '#6ac46a', '#0c140e'],
        live: ['#5a1a10', '#ff5a3a', '#d4a32c'],
        fired: ['#0a0a0c', '#333', '#0a0a0c'],
      }[k];
      n.outer.setAttribute('fill', styles[0]);
      n.outer.setAttribute('stroke', isCur ? '#ffffff' : styles[1]);
      n.outer.setAttribute('stroke-width', isCur ? 4 : 3);
      n.inner.setAttribute('fill', k === 'live' && kind ? KIND_COLORS[kind] : styles[2]);
      n.inner.setAttribute('visibility', k === 'fired' ? 'hidden' : 'visible');
      n.x1.setAttribute('visibility', k === 'fired' ? 'visible' : 'hidden');
      n.x2.setAttribute('visibility', k === 'fired' ? 'visible' : 'hidden');
      n.title.textContent = (k === 'live' && kind ? t(`bullet.${kind}`) : t(`chamber.${k}`)) + (isCur ? ` · ${t('chamber.current')}` : '');
    });
    const hidden = cyl.live === null;
    const size = cyl.chambers.filter((k) => k !== 'fired').length;
    this.centerText.textContent = hidden ? '?' : String(cyl.live);
    this.cylInfo.textContent = hidden ? t('hud.bullets.hidden', { size }) : t('hud.bullets', { live: cyl.live, size });
    if (this.hasAbacus && hidden) {
      this.cylChance.textContent = t('hud.chance.hidden');
      this.cylChance.classList.remove('hot');
    } else if (this.hasAbacus) {
      const p = Math.round(cyl.p * 100);
      this.cylChance.textContent = t('hud.chance', { p });
      this.cylChance.classList.toggle('hot', p >= 50);
    } else {
      this.cylChance.textContent = '';
    }
  }

  renderEnemyPanel(snap) {
    const panel = clear($('enemy-panel'));
    panel.className = 'panel';
    if (this.tier !== 'normal') panel.append(el('div', 'enemy-tier', t(this.tier === 'boss' ? 'node.boss' : 'node.elite')));
    panel.append(el('div', 'enemy-name', this.enemyName));
    panel.append(hearts(snap.enemy.hp, snap.enemy.maxHp, 20));
    if (snap.turn === 'enemy') panel.append(nervePips(snap.enemy.nerve, snap.enemy.nerveMax, 12));
    panel.append(this.statusRow(snap.enemy, snap.turn === 'enemy'));
    for (const trait of this.def.traits) panel.append(el('div', 'enemy-trait', t(`trait.${trait}`)));
  }

  statusRow(a, active) {
    const row = el('div', 'statuses');
    if (active && a.aim) row.append(el('span', 'status aim', t('hud.aim')));
    if (active && a.heavy) row.append(el('span', 'status heavy', t('hud.heavy')));
    if (a.vest) row.append(el('span', 'status vest', t('hud.vest')));
    if (a.bluff) row.append(el('span', 'status bluff', t('hud.bluff')));
    if (a.malus) row.append(el('span', 'status shaken', t('hud.shaken')));
    if (a.poison) row.append(el('span', 'status poison', `${t('hud.poison')} ${a.poison}`));
    if (active && a.empathy) row.append(el('span', 'status empathy', t('hud.empathy')));
    if (a.idle) row.append(el('span', 'status patient', t('hud.patient', { n: a.idle })));
    if (a.charge) row.append(el('span', 'status charge', t('hud.charge', { n: a.charge })));
    if (a.stigmata) row.append(el('span', 'status stigmata', t('hud.stigmata')));
    return row;
  }

  renderPlayerPanel(snap) {
    const panel = clear($('player-panel'));
    panel.className = 'panel';
    const row = el('div', 'nerve-row', el('span', 'nerve-label', t('hud.nerve')));
    row.append(nervePips(snap.turn === 'player' ? snap.player.nerve : 0, snap.player.nerveMax, 22));
    panel.append(row);
    const status = this.statusRow(snap.player, snap.turn === 'player');
    if (snap.sanity < LOW_SANITY) status.append(el('span', 'status unsteady', t('hud.unsteady')));
    panel.append(status);
    if (snap.canUndo && !this.busy) panel.append(button(t('hud.undo'), () => this.onUndo(), 'small-btn undo-btn'));
    panel.append(el('div', 'piles',
      el('span', '', t('hud.drawPile', { n: snap.player.draw })),
      el('span', '', t('hud.discardPile', { n: snap.player.discard }))));
  }

  applySnap(snap) {
    this.lastSnap = snap;
    this.renderRing(snap.cyl);
    this.renderEnemyPanel(snap);
    this.renderPlayerPanel(snap);
    this.app.renderHud({ hp: snap.player.hp, maxHp: snap.player.maxHp, sanity: snap.sanity });
    this.stage.setPot(snap.pot);
  }

  renderHand() {
    const hand = clear($('hand'));
    const duel = this.duel;
    duel.player.hand.forEach((card, i) => {
      const playable = duel.canPlay('player', i);
      const node = cardView(card, {
        disabled: !playable,
        onClick: (n) => this.onCardClick(i, n),
      });
      node.style.animationDelay = `${i * 50}ms`;
      hand.append(node);
    });
  }

  renderPull() {
    const wrap = clear($('pull-wrap'));
    const f = this.duel.player.flags;
    const aimed = f.aim;
    let sub;
    if (f.pulls === 0) sub = t('hud.pull.pass');
    else sub = (aimed ? t('hud.pull.enemy') : t('hud.pull.self')) + (f.pulls > 1 ? ` ${t('hud.pull.times', { n: f.pulls })}` : '');
    const b = button('', () => this.onPull(), `pull-btn ${aimed ? 'aimed' : ''}`);
    b.append(el('span', '', t('hud.pull')), el('span', 'pull-sub', sub));
    b.disabled = this.busy;
    wrap.append(b);
  }

  async onCardClick(index, node) {
    if (this.busy || this.duel.turn !== 'player') return;
    if (!this.duel.canPlay('player', index)) {
      sfx.error();
      node.classList.remove('shake');
      void node.offsetWidth;
      return;
    }
    this.busy = true;
    hideTooltip();
    this.duel.playCard('player', index);
    this.renderHand();
    this.renderPull();
    await this.play(this.duel.drain());
    this.busy = false;
    if (this.duel.turn === 'player' && !this.duel.over) {
      this.renderHand();
      this.renderPull();
      this.renderPlayerPanel(this.duel.snapshot());
      this.updateTensionHint();
    }
  }

  async onUndo() {
    if (this.busy || !this.duel.canUndo()) return;
    this.busy = true;
    hideTooltip();
    this.duel.undo();
    await this.play(this.duel.drain());
    this.busy = false;
    this.renderHand();
    this.renderPull();
    this.renderPlayerPanel(this.duel.snapshot());
    this.updateTensionHint();
  }

  updateTensionHint() {
    const duel = this.duel;
    if (duel.turn !== 'player' || duel.player.flags.aim || duel.player.flags.pulls === 0) {
      setTension(0);
      return;
    }
    const k = duel.cyl.knowledge('player');
    if (k === 'live') setTension(1);
    else if (this.hasAbacus && !duel.countHidden()) setTension(duel.cyl.probFor('player'));
    else setTension(0);
  }

  playerTurn() {
    return new Promise((resolve) => {
      this.resolveTurn = resolve;
      this.busy = false;
      this.renderHand();
      this.renderPull();
      this.updateTensionHint();
    });
  }

  async onPull() {
    if (this.busy || this.duel.turn !== 'player') return;
    this.busy = true;
    hideTooltip();
    stopTension();
    clear($('hand'));
    clear($('pull-wrap'));
    this.duel.pull('player');
    await this.play(this.duel.drain());
    const r = this.resolveTurn;
    this.resolveTurn = null;
    if (r) r();
  }

  async enemyTurn() {
    const duel = this.duel;
    await wait(450);
    for (let i = 0; i < 12 && !duel.over && duel.turn === 'enemy'; i++) {
      const act = chooseAction(duel, 'enemy', this.def.aggression, this.def.traits.includes('sloppy'));
      if (act.type === 'pull') break;
      if (!duel.playCard('enemy', act.index)) break;
      await this.play(duel.drain());
      await wait(250);
    }
    if (!duel.over && duel.turn === 'enemy') {
      duel.pull('enemy');
      await this.play(duel.drain());
    }
  }

  async showEnemyCard(card) {
    const holder = clear($('enemy-card'));
    holder.append(cardView(card, { cls: 'static' }));
    holder.classList.remove('hidden');
    await wait(1000);
    holder.classList.add('hidden');
  }

  pulseRelic(id) {
    const node = document.querySelector(`#hud-top [data-relic="${id}"]`);
    if (!node) return;
    node.classList.remove('pulse');
    void node.offsetWidth;
    node.classList.add('pulse');
  }

  async play(events) {
    let drawn = 0;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      const who = e.side === 'player' ? 'player' : 'enemy';
      const vars = { enemy: this.enemyName };
      switch (e.type) {
        case 'duelStart':
          this.log(t('log.duelStart', vars));
          break;
        case 'reload':
          this.stage.setChamberCount(e.size);
          if (e.size !== this.ringSize) this.buildRing(e.size);
          this.applySnap(e.snap);
          this.rotateRing(e.pos, 2);
          sfx.spin(1.0);
          this.stage.spinDrum();
          if (e.bullets === null) this.log(t('log.reload.hidden', { size: e.size }), 'info');
          else this.log(t('log.reload', { bullets: e.bullets, size: e.size }), 'info');
          await wait(1000);
          break;
        case 'heftHint':
          this.log(t(`log.heftHint.${e.weight}`), 'info');
          break;
        case 'heft':
          sfx.ratchet();
          this.log(t('log.heft', { n: e.live }), 'info');
          await wait(300);
          break;
        case 'coinToss':
          sfx.coin();
          this.log(t(e.delta > 0 ? 'log.coinToss.up' : 'log.coinToss.down'), e.delta > 0 ? 'good' : 'bad');
          break;
        case 'coinflip':
          sfx.coin();
          this.log(t(e.heads ? 'log.coinflip.heads' : 'log.coinflip.tails'), 'info');
          await wait(300);
          break;
        case 'redeal':
          sfx.draw();
          this.log(t('log.redeal'));
          break;
        case 'sip':
          this.log(t('log.sip', { amount: e.amount }), 'good');
          break;
        case 'empathyReady':
          sfx.heartbeat();
          this.log(t('log.empathyReady', vars), 'good');
          break;
        case 'laundry':
          this.log(t(e.cards.length ? 'log.laundry' : 'log.fizzle', { cards: e.cards.map((c) => cardName(c)).join(', ') }), 'good');
          break;
        case 'bloodletting':
          sfx.misfire();
          this.stage.redPulse = 0.4;
          this.stage.setBaseRed(e.hp <= 1 ? 0.18 : 0);
          this.log(t('log.bloodletting', { nerve: e.nerve }), 'bad');
          await wait(300);
          break;
        case 'rig':
          sfx.ratchet();
          this.log(t('log.rig'), 'good');
          await wait(300);
          break;
        case 'plant':
          this.log(t('log.plant', { ...vars, n: e.n }), 'good');
          break;
        case 'empathy':
          this.log(e.poisoned ? t('log.empathy.poison', { ...vars, n: e.poisoned }) : t('log.empathy', { ...vars, dmg: e.dmg }), 'good');
          if (e.dmg > 0) {
            this.app.run.stats.shotsDealt++;
            await this.stage.enemyHit(e.hp <= 0);
          } else {
            this.stage.enemyFlinch();
          }
          await wait(400);
          break;
        case 'stray':
          sfx.shot();
          this.log(t('log.stray', vars), 'good');
          await this.stage.enemyHit(e.hp <= 0);
          await wait(300);
          break;
        case 'patience':
          this.log(t(`log.patience.${who}`, { ...vars, amount: e.amount }), who === 'player' ? 'good' : 'bad');
          break;
        case 'hoard':
          this.log(t('log.hoard', { amount: e.amount }), 'good');
          break;
        case 'pokerface':
          this.stage.enemyFlinch();
          this.log(t('log.pokerface', vars), 'good');
          break;
        case 'pockets':
          this.log(t('log.pockets', { n: e.n }), 'info');
          break;
        case 'pipe':
          this.log(t('log.pipe', { amount: e.amount }), 'good');
          break;
        case 'contemplation':
          sfx.ratchet();
          this.log(t('log.contemplation', { n: e.lives }), 'info');
          await wait(400);
          break;
        case 'turnStart':
          this.applySnap(e.snap);
          if (e.side === 'player') {
            this.banner(t('hud.yourTurn'));
            this.log(t('log.turnStart.player'));
          } else {
            this.log(t('log.turnStart.enemy', vars));
          }
          await wait(e.side === 'player' ? 350 : 250);
          break;
        case 'draw':
          if (e.side === 'player' && drawn++ < 6) setTimeout(() => sfx.draw(), drawn * 60);
          if (e.side === 'player' && e.card.id === 'shiver') markSeen('cards', 'shiver');
          break;
        case 'reshuffle':
          if (e.side === 'player') this.log(t('log.reshuffle'), 'info');
          break;
        case 'cardPlayed':
          sfx.card();
          this.log(t(`log.cardPlayed.${who}`, { ...vars, card: cardName(e.card) }));
          if (who === 'enemy') await this.showEnemyCard(e.card);
          break;
        case 'peek':
          if (who === 'player') {
            sfx.ratchet();
            const result = !e.live ? t('log.peek.empty') : e.kind && e.kind !== 'normal' ? t('log.peek.kind', { kind: t(`bullet.short.${e.kind}`) }) : t('log.peek.live');
            this.log(t('log.peek.player', { result }), e.live ? 'bad' : 'good');
            if (e.live) {
              sfx.heartbeat();
              markSeen('bullets', e.kind);
            }
          } else {
            this.log(t('log.peek.enemy', vars));
          }
          await wait(300);
          break;
        case 'spin':
          sfx.spin(0.9);
          this.stage.spinDrum();
          this.applySnap(e.snap);
          this.rotateRing(e.pos, 2);
          this.log(t('log.spin'));
          await wait(950);
          break;
        case 'skip':
          sfx.ratchet();
          this.stage.stepDrum();
          this.applySnap(e.snap);
          this.rotateRing(e.pos, 0);
          this.log(t('log.skip'));
          await wait(450);
          break;
        case 'count':
          this.log(t(`log.count.${who}`, vars), 'info');
          await wait(300);
          break;
        case 'swap':
          sfx.ratchet();
          this.log(t('log.swap'));
          if (who === 'enemy' && e.forgot > 0) this.log(t('log.forgot.swap'), 'bad');
          await wait(300);
          break;
        case 'aim':
          sfx.cock();
          this.log(t(`log.aim.${who}`, vars), who === 'enemy' ? 'bad' : 'good');
          if (who === 'enemy') this.banner(t('log.aim.enemy', vars), true);
          await wait(300);
          break;
        case 'load':
          sfx.click();
          this.log(t(`log.load.${who}`, vars), who === 'enemy' ? 'bad' : '');
          if (who === 'enemy' && e.forgot > 0) this.log(t('log.forgot.load'), 'bad');
          await wait(300);
          break;
        case 'intimidate':
          this.log(t(`log.intimidate.${who}`, vars), who === 'enemy' ? 'bad' : 'good');
          break;
        case 'resist':
          this.log(t('log.resist', vars));
          break;
        case 'bluff':
          this.log(t(`log.bluff.${who}`, vars));
          break;
        case 'vest':
          this.log(t(`log.vest.${who}`, vars));
          break;
        case 'heavy':
          this.log(t('log.heavy'));
          break;
        case 'double':
          this.log(t('log.double', { pulls: e.pulls }));
          break;
        case 'eject':
          sfx.ratchet();
          if (e.removed) sfx.coin();
          this.log(t(e.removed ? 'log.eject.removed' : 'log.eject.empty'), e.removed ? 'good' : '');
          await wait(400);
          break;
        case 'heal':
          sfx.heal();
          this.log(t(`log.heal.${who}`, vars), who === 'player' ? 'good' : '');
          if (who === 'player') this.stage.setBaseRed(e.hp <= 1 ? 0.18 : 0);
          break;
        case 'healFail':
          sfx.misfire();
          this.log(t('log.healFail'), 'bad');
          await wait(300);
          break;
        case 'chargeBurn':
          this.log(t('log.chargeBurn', { n: e.amount }), 'bad');
          break;
        case 'stigmata':
          sfx.heartbeat();
          this.log(t('log.stigmata'), 'info');
          break;
        case 'pass':
          this.log(t('log.pass'));
          break;
        case 'passed':
          this.log(t('log.passed'));
          await wait(300);
          break;
        case 'nerve':
          this.log(t('log.nerve', { amount: e.amount }), 'good');
          break;
        case 'fizzle':
          this.log(t('log.fizzle'));
          break;
        case 'shaken':
          if (e.side === 'player') this.log(t('log.shaken', { amount: e.amount }), 'bad');
          break;
        case 'unload':
          sfx.ratchet();
          this.log(t('log.unload'), 'info');
          await wait(400);
          break;
        case 'smoked':
          if (who === 'player') this.log(t('log.smoked'), 'bad');
          break;
        case 'undo':
          sfx.spin(0.4);
          this.stage.glitchSpike = 0.5;
          this.pulseRelic('watch');
          this.log(t('log.undo'), 'info');
          this.rotateRing(e.snap.cyl.pos, 0);
          break;
        case 'unsteady':
          this.log(t('log.unsteady'), 'bad');
          this.stage.glitchSpike = 0.7;
          break;
        case 'poisonTick':
          sfx.misfire();
          this.log(t(`log.poisonTick.${who}`, { ...vars, dmg: e.dmg }), who === 'player' ? 'bad' : 'good');
          this.applySnap(e.snap);
          if (who === 'player') {
            this.stage.redPulse = 0.6;
            this.stage.shakeAmt = 0.08;
            this.stage.setBaseRed(e.hp <= 1 ? 0.18 : 0);
            if (e.hp <= 0) await this.stage.playerHit(true, false);
          } else if (e.hp <= 0) {
            await this.stage.enemyHit(true);
          } else {
            this.stage.enemyFlinch();
          }
          await wait(600);
          break;
        case 'trigger':
          i = await this.pullSequence(events, i);
          continue;
        case 'potUp':
          sfx.coin();
          this.log(t('log.potUp', { amount: e.amount }), 'good');
          break;
        case 'relicFired':
          this.pulseRelic(e.relic);
          this.log(t('log.relicFired', { relic: t(`relic.${e.relic}`) }), 'info');
          break;
        case 'trait':
          this.log(t(`log.trait.${e.trait}`), 'bad');
          if (e.trait === 'house') {
            sfx.sting();
            this.banner(t('phase2'), true);
            await wait(1200);
          } else {
            sfx.ratchet();
            await wait(400);
          }
          break;
        default:
          break;
      }
      this.applySnap(e.snap);
    }
  }

  async pullSequence(events, i) {
    const e = events[i];
    let j = i + 1;
    const pre = [];
    while (j < events.length && !['click', 'shot', 'misfire'].includes(events[j].type)) {
      pre.push(events[j]);
      j++;
    }
    const outcome = events[j];
    const playerAtRisk = e.target === 'player';
    const p = e.snap.cyl.p ?? 0.5;
    const tension = playerAtRisk ? (e.snap.cyl.chambers[e.snap.cyl.pos] === 'live' ? 1 : p) : 0;
    this.stage.setTension(tension);
    if (playerAtRisk && tension >= 0.3) setTension(tension);

    $('duel-ui').classList.toggle('focus-enemy', e.shooter === 'enemy');
    await this.stage.aimFor(e.shooter, e.target, e.risk);
    let hold = e.shooter === 'player' ? (e.target === 'player' ? 900 : 500) : (e.target === 'player' ? 1100 : 700);
    if (tension >= 0.99) hold += 500;
    await wait(hold);
    sfx.cock();
    await this.stage.hammerClick();
    this.stage.setTremble(0);
    this.stage.enemyFear = 0;
    $('duel-ui').classList.remove('focus-enemy');

    stopTension();
    this.stage.setTension(0);

    for (const pe of pre) {
      if (pe.type === 'reflect') this.log(t(`log.reflect.${pe.reason}`), pe.shooter === 'player' ? 'bad' : 'good');
      if (pe.type === 'reflect' && pe.reason === 'mirror') this.pulseRelic('mirror');
      if (pe.type === 'vengeance') this.log(t('log.vengeance', { n: pe.amount }), 'good');
      if (pe.type === 'relicFired') {
        this.pulseRelic(pe.relic);
        this.log(t('log.relicFired', { relic: t(`relic.${pe.relic}`) }), 'info');
      }
    }

    if (outcome.type === 'click') {
      sfx.click();
      if (e.target === 'enemy') this.stage.enemyFlinch();
      this.log(t('log.click'), e.target === 'player' ? 'good' : '');
      this.applySnap(outcome.snap);
      await wait(450);
    } else if (outcome.type === 'misfire') {
      sfx.misfire();
      this.stage.shakeAmt = 0.03;
      for (const pe of pre) if (pe.type === 'vestBlock') this.log(t('log.vestBlock', { blocked: pe.blocked }), 'good');
      this.log(t(`log.misfire.${outcome.reason}`), 'good');
      this.pulseRelic(outcome.reason);
      this.applySnap(outcome.snap);
      await wait(700);
    } else if (outcome.type === 'shot') {
      const kind = outcome.kind || 'normal';
      markSeen('bullets', kind);
      if (kind === 'blank') {
        sfx.shot();
        this.stage.muzzleFlash();
        this.stage.recoil();
        this.stage.white = 0.8;
        this.stage.shakeAmt = 0.1;
        this.log(t(`log.shot.blank.${outcome.target === 'player' ? 'player' : 'enemy'}`, { enemy: this.enemyName }), outcome.target === 'player' ? 'bad' : 'good');
        if (outcome.target === 'enemy') this.stage.enemyFlinch();
        this.applySnap(outcome.snap);
        await wait(900);
        const nb = events[j + 1];
        if (!(nb && nb.type === 'trigger')) await this.stage.returnGun();
        return j;
      }
      sfx.shot();
      this.stage.muzzleFlash();
      const selfHit = outcome.target === 'player' && e.shooter === 'player';
      if (!selfHit) this.stage.recoil();
      for (const pe of pre) if (pe.type === 'vestBlock') this.log(t('log.vestBlock', { blocked: pe.blocked }), pe.side === 'player' ? 'good' : 'bad');
      const dead = outcome.hp <= 0;
      const side = outcome.target === 'player' ? 'player' : 'enemy';
      if (kind === 'silver' && outcome.dmg > 0) this.log(t('log.shot.silver'), 'info');
      if (kind === 'cursed') this.log(t(`log.shot.cursed.${side}`, { enemy: this.enemyName }), side === 'player' ? 'bad' : 'good');
      if (kind === 'poison' && outcome.poisoned > 0) this.log(t(`log.shot.poison.${side}`, { enemy: this.enemyName, n: outcome.poisoned }), side === 'player' ? 'bad' : 'good');
      else if (outcome.hollow) this.log(t('log.shot.hollow', { enemy: this.enemyName }), 'info');
      else if (outcome.dmg <= 0) this.log(t('log.shot.zero'), 'info');
      else if (outcome.target === 'player') this.log(t('log.shot.player', { dmg: outcome.dmg }), 'bad');
      else this.log(t('log.shot.enemy', { enemy: this.enemyName, dmg: outcome.dmg }), 'good');
      this.applySnap(outcome.snap);
      if (outcome.target === 'player') {
        if (outcome.dmg > 0) {
          sfx.ringing();
          this.app.run.stats.shotsTaken++;
          this.stage.setBaseRed(outcome.hp <= 1 ? 0.18 : 0);
          await this.stage.playerHit(dead, selfHit);
        } else {
          this.stage.shakeAmt = 0.12;
          await wait(500);
        }
      } else if (outcome.dmg > 0) {
        this.app.run.stats.shotsDealt++;
        await this.stage.enemyHit(dead);
      } else {
        this.stage.enemyFlinch();
        await wait(500);
      }
      await wait(dead ? 600 : 300);
    }

    const next = events[j + 1];
    const nextIsTrigger = next && next.type === 'trigger';
    const playerDied = outcome.type === 'shot' && outcome.target === 'player' && outcome.hp <= 0;
    if (!nextIsTrigger && !playerDied) await this.stage.returnGun();
    return j;
  }
}
