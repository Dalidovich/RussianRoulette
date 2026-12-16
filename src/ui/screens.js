import { t, cycleLang } from '../core/i18n.js';
import { ENEMIES } from '../data/enemies.js';
import { EVENTS } from '../data/events.js';
import { RELICS } from '../data/relics.js';
import * as R from '../game/run.js';
import {
  sfx, isEnabled, currentOutputId, listOutputDevices, setOutputDevice, supportsOutputSelection,
} from '../audio/sfx.js';
import { iconImg, iconUrl, enemyPortrait, characterPortrait } from './icons.js';
import { glitchLevel } from './duelView.js';
import * as P from '../core/profile.js';
import { UNLOCKS, AMMO_KINDS } from '../data/meta.js';
import { CARDS, cardCost, makeCard } from '../data/cards.js';
import {
  CHARACTERS, CHARACTER_ORDER, starterCards, swapsFor,
} from '../data/characters.js';
import {
  MASTERY_MAX, characterLook, masteryProgress, applyMasteryCards, levelRewards, MASTERY_TRACKS,
} from '../data/mastery.js';
import { activeHeatRules, HEAT_VALUES } from '../data/heat.js';
import { AI_LEVELS } from '../game/ai.js';
import {
  el, html, clear, $, button, cardView, cardDesc, relicIcon, attachTooltip, hideTooltip,
} from './dom.js';

const NODE_ICON = { duel: 'aim', elite: 'intimidate', boss: 'crown', event: 'question', shop: 'coin', rest: 'glass' };

export function screen() {
  hideTooltip();
  return clear($('screen'));
}

export function closeModal() {
  hideTooltip();
  const m = $('modal');
  clear(m);
  m.classList.add('hidden');
}

export function modal() {
  hideTooltip();
  const m = clear($('modal'));
  m.classList.remove('hidden');
  return m;
}

export function showTitle(app, stats, soundOn) {
  const s = screen();
  const wrap = el('div', 'title-wrap');
  wrap.append(el('h1', 'title', t('title')));
  wrap.append(el('div', 'subtitle', t('subtitle')));
  const col = el('div', 'menu-col');
  col.append(button(t('menu.new'), () => app.startRun()));
  col.append(button(t('menu.codex'), () => showCodex()));
  col.append(button(t('menu.market', { n: P.chips() }), () => showMarket(() => showTitle(app, stats, isEnabled()))));
  col.append(button(t('menu.rules'), () => showRules()));
  const soundBtn = button(t('menu.sound', { state: t(soundOn ? 'menu.on' : 'menu.off') }), () => {
    const on = app.toggleSound();
    soundBtn.textContent = t('menu.sound', { state: t(on ? 'menu.on' : 'menu.off') });
  });
  col.append(soundBtn);
  col.append(button(t('menu.lang', { name: t('lang.name') }), async () => {
    await cycleLang();
    app.renderHud();
    showTitle(app, stats, isEnabled());
  }));
  const outputBtn = button(t('menu.output', { name: '…' }), () => showOutputPicker(() => showTitle(app, stats, isEnabled())));
  outputLabel().then((name) => { outputBtn.textContent = t('menu.output', { name }); });
  col.append(outputBtn);
  wrap.append(col);
  wrap.append(el('div', 'menu-foot', t('menu.stats', { runs: stats.runs, wins: stats.wins, best: stats.bestAct || '—' })));
  s.append(wrap);
}

async function outputLabel() {
  const id = currentOutputId();
  if (!id) return t('menu.output.default');
  const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  const found = devices.find((d) => d.kind === 'audiooutput' && d.deviceId === id);
  return found?.label || t('menu.output.default');
}

export async function showOutputPicker(onDone) {
  const m = modal();
  const p = el('div', 'panel event');
  p.append(el('h2', 'screen-title', t('output.title')));
  m.append(p);
  if (!supportsOutputSelection()) {
    p.append(el('div', 'event-text', t('output.unsupported')));
    p.append(button(t('rules.close'), () => { closeModal(); onDone(); }));
    return;
  }
  p.append(el('div', 'event-text', t('output.hint')));
  const opts = el('div', 'event-options');
  p.append(opts);
  const devices = await listOutputDevices().catch(() => []);
  const current = currentOutputId() || 'default';
  const entries = [{ deviceId: 'default', label: t('menu.output.default') }];
  devices.filter((d) => d.deviceId !== 'default' && d.deviceId !== 'communications').forEach((d, i) => {
    entries.push({ deviceId: d.deviceId, label: d.label || t('output.unnamed', { n: i + 1 }) });
  });
  for (const d of entries) {
    const label = d.deviceId === current ? `${d.label} ${t('output.current')}` : d.label;
    opts.append(button(label, async () => {
      await setOutputDevice(d.deviceId);
      closeModal();
      onDone();
    }));
  }
}

export function showRules() {
  const m = modal();
  const p = el('div', 'panel rules');
  p.append(el('h2', 'screen-title', t('rules.title')));
  p.append(html('div', '', t('rules.body')));
  const c = el('div', 'center mt');
  c.append(button(t('rules.close'), closeModal));
  p.append(c);
  m.append(p);
}

const MAP_PAD = 6;

function nodePos(node) {
  return {
    x: MAP_PAD + node.x * (100 - MAP_PAD * 2),
    y: 100 - MAP_PAD - (node.floor * (100 - MAP_PAD * 2)) / R.BOSS_FLOOR,
  };
}

function nodeTooltip(node) {
  const title = `<b>${t(`node.${node.type}`)}</b>`;
  if (!node.enemyId) return `${title}${t(`node.${node.type}.desc`)}`;
  const def = ENEMIES[node.enemyId];
  const traits = def.traits.map((tr) => t(`trait.${tr}`)).join('<br>');
  return `${title}${t(`enemy.${node.enemyId}`)} · ♥${def.hp}${traits ? `<br>${traits}` : ''}`;
}

export function showMap(app, reachable) {
  const run = app.run;
  const s = screen();
  const p = el('div', 'panel map-panel');
  p.append(el('h2', 'screen-title', t('act.label', { n: run.act + 1, name: t(`act.${run.act}`) })));
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  p.append(el('div', 'screen-sub', t(coarse ? 'map.hint.touch' : 'map.hint')));
  const area = el('div', 'tree-map');
  const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lines.setAttribute('viewBox', '0 0 100 100');
  lines.setAttribute('preserveAspectRatio', 'none');
  lines.classList.add('tree-lines');
  let armedNode = null;
  let lastPointer = 'mouse';
  area.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType; }, true);
  area.append(lines);
  const reachIds = new Set(reachable.map((n) => n.id));
  const pathSet = new Set(run.path);
  const onPath = (u, v) => {
    const i = run.path.indexOf(u);
    return i >= 0 && run.path[i + 1] === v;
  };
  for (const [from, tos] of Object.entries(run.map.edges)) {
    const u = R.findNode(run, from);
    for (const to of tos) {
      const v = R.findNode(run, to);
      const a1 = nodePos(u);
      const a2 = nodePos(v);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', a1.x);
      line.setAttribute('y1', a1.y);
      line.setAttribute('x2', a2.x);
      line.setAttribute('y2', a2.y);
      let cls = 'edge';
      if (onPath(from, to)) cls += ' walked';
      else if (from === run.mapPos && reachIds.has(to)) cls += ' open';
      line.setAttribute('class', cls);
      lines.append(line);
    }
  }
  for (const row of run.map.floors) {
    for (const node of row) {
      const pos = nodePos(node);
      const reach = reachIds.has(node.id);
      const cls = ['map-node', `node-${node.type}`];
      if (reach) cls.push('reachable');
      if (pathSet.has(node.id)) cls.push('visited');
      if (node.id === run.mapPos) cls.push('current');
      if (!reach && !pathSet.has(node.id) && node.floor <= run.floor && run.mapPos) cls.push('missed');
      const d = el('div', cls.join(' '));
      d.style.left = `${pos.x}%`;
      d.style.top = `${pos.y}%`;
      d.append(iconImg(NODE_ICON[node.type], node.type === 'boss' ? 40 : 28));
      attachTooltip(d, () => nodeTooltip(node));
      if (reach) {
        d.addEventListener('mouseenter', () => sfx.hover());
        d.addEventListener('click', () => {
          if (lastPointer !== 'mouse' && armedNode !== d) {
            armedNode?.classList.remove('armed');
            armedNode = d;
            d.classList.add('armed');
            sfx.hover();
            return;
          }
          sfx.select();
          app.enterNode(node);
        });
      }
      area.append(d);
    }
  }
  p.append(area);
  s.append(p);
}

export function showDuelResult(app, res, tier, onDone) {
  const s = screen();
  const p = el('div', 'panel');
  p.append(el('div', 'result-big win', t('result.win')));
  const gains = [t('result.coins', { n: res.coins })];
  if (res.healed) gains.push(t('result.healed', { n: res.healed }));
  p.append(el('div', 'center', gains.join(' · ')));
  if (res.jackpot) p.append(el('div', `center jackpot ${res.jackpot}`, t(`result.jackpot.${res.jackpot}`)));

  const afterCards = () => {
    if (tier === 'elite') {
      const relic = R.randomRelic(app.run);
      if (relic) {
        R.addRelic(app.run, relic);
        app.renderHud();
        showRelicGain(relic, onDone);
        return;
      }
    }
    if (tier === 'boss') {
      showRelicChoice(app, onDone);
      return;
    }
    onDone();
  };

  p.append(el('h2', 'screen-title mt', t('reward.title')));
  const row = el('div', 'reward-row');
  for (const card of res.cards) {
    row.append(cardView(card, {
      cls: 'pickable',
      onClick: () => {
        sfx.select();
        app.run.deck.push(card);
        app.renderHud();
        afterCards();
      },
    }));
  }
  p.append(row);
  const c = el('div', 'center');
  c.append(button(t('reward.skip'), afterCards));
  p.append(c);
  s.append(p);
}

function relicOffer(id, extra) {
  const node = el('div', 'relic-offer');
  node.append(iconImg(RELICS[id].icon, 40));
  const txt = el('div', '');
  txt.append(el('div', 'rname', t(`relic.${id}`)));
  txt.append(el('div', 'rdesc', t(`relic.${id}.desc`)));
  if (extra) txt.append(extra);
  node.append(txt);
  return node;
}

export function showRelicGain(id, onDone) {
  sfx.coin();
  const s = screen();
  const p = el('div', 'panel center');
  p.append(el('h2', 'screen-title', t('reward.relic', { name: t(`relic.${id}`) })));
  const row = el('div', 'reward-row');
  row.append(relicOffer(id));
  p.append(row);
  p.append(button(t('reward.continue'), onDone));
  s.append(p);
}

export function showRelicChoice(app, onDone) {
  const choices = R.relicChoices(app.run, 3);
  if (!choices.length) {
    onDone();
    return;
  }
  const s = screen();
  const p = el('div', 'panel center');
  p.append(el('h2', 'screen-title', t('reward.relicChoose')));
  const row = el('div', 'reward-row');
  for (const id of choices) {
    const offer = relicOffer(id);
    offer.addEventListener('mouseenter', () => sfx.hover());
    offer.addEventListener('click', () => {
      sfx.coin();
      R.addRelic(app.run, id);
      app.renderHud();
      onDone();
    });
    row.append(offer);
  }
  p.append(row);
  s.append(p);
}

export function showCardPicker(app, kind, onDone, { cancellable = false } = {}) {
  const m = modal();
  const p = el('div', 'panel picker');
  p.append(el('h2', 'screen-title', t(`pick.${kind}`)));
  const grid = el('div', 'picker-grid');
  const cards = kind === 'upgrade' ? R.upgradableCards(app.run) : app.run.deck;
  for (const card of cards) {
    const preview = kind === 'upgrade' ? { ...card, up: true } : card;
    const holder = el('div', 'shop-item');
    holder.append(cardView(preview, {
      cls: 'pickable',
      onClick: () => {
        sfx.select();
        R.applyPick(app.run, kind, card.uid);
        closeModal();
        app.renderHud();
        onDone(true);
      },
    }));
    if (kind === 'upgrade') holder.append(el('div', 'upgrade-note', upgradeNote(card)));
    grid.append(holder);
  }
  p.append(grid);
  if (cancellable) {
    const c = el('div', 'center mt');
    c.append(button(t('pick.cancel'), () => {
      closeModal();
      onDone(false);
    }));
    p.append(c);
  }
  m.append(p);
}

function upgradeNote(card) {
  const up = { ...card, up: true };
  const notes = [];
  if (cardCost(card) !== cardCost(up)) notes.push(t('upgrade.cost', { a: cardCost(card), b: cardCost(up) }));
  if (cardDesc(card) !== cardDesc(up)) notes.push(t('upgrade.effect'));
  return notes.join(' · ');
}

export function showDeck(app) {
  const m = modal();
  const p = el('div', 'panel picker');
  p.append(el('h2', 'screen-title', t('deck.title')));
  const grid = el('div', 'picker-grid');
  const sorted = app.run.deck.slice().sort((a, b) => (cardCost(a) ?? 9) - (cardCost(b) ?? 9) || a.id.localeCompare(b.id));
  for (const card of sorted) grid.append(cardView(card, { cls: 'static' }));
  p.append(grid);
  const c = el('div', 'center mt');
  c.append(button(t('deck.close'), closeModal));
  p.append(c);
  m.append(p);
}

export function showShop(app, onDone) {
  const run = app.run;
  const stock = R.shopStock(run);
  const render = () => {
    const s = screen();
    const p = el('div', 'panel shop');
    p.append(el('h2', 'screen-title', t('shop.title')));

    const priceTag = (n) => {
      const tag = el('div', `price ${run.coins < n ? 'cant' : ''}`);
      tag.append(iconImg('coin', 14), t('shop.price', { n }));
      return tag;
    };
    const buy = (price, fn) => {
      if (run.coins < price) {
        sfx.error();
        return;
      }
      run.coins -= price;
      sfx.coin();
      fn();
      app.renderHud();
      render();
    };

    const cardsSec = el('div', 'shop-section');
    cardsSec.append(el('h3', '', t('shop.cards')));
    const row = el('div', 'reward-row');
    for (const item of stock.cards) {
      const wrap = el('div', `shop-item ${item.sold ? 'sold' : ''}`);
      wrap.append(cardView(item.card, { cls: 'pickable', onClick: () => buy(item.price, () => { item.sold = true; run.deck.push(item.card); }) }));
      wrap.append(priceTag(item.price));
      row.append(wrap);
    }
    cardsSec.append(row);
    p.append(cardsSec);

    if (stock.relics.length) {
      const relSec = el('div', 'shop-section');
      relSec.append(el('h3', '', t('shop.relics')));
      const rrow = el('div', 'reward-row');
      for (const item of stock.relics) {
        const offer = relicOffer(item.id, priceTag(item.price));
        if (item.sold) offer.classList.add('sold', 'shop-item');
        offer.addEventListener('click', () => buy(item.price, () => { item.sold = true; R.addRelic(run, item.id); }));
        rrow.append(offer);
      }
      relSec.append(rrow);
      p.append(relSec);
    }

    const svc = el('div', 'shop-section');
    svc.append(el('h3', '', t('shop.services')));
    const srow = el('div', 'services');
    const removeBtn = button(`${t('shop.remove')} — ${t('shop.price', { n: stock.removePrice })}`, () => {
      showCardPicker(app, 'remove', (done) => {
        if (done) {
          run.coins -= stock.removePrice;
          run.removals++;
          stock.removeUsed = true;
          sfx.coin();
          app.renderHud();
        }
        render();
      }, { cancellable: true });
    });
    removeBtn.disabled = stock.removeUsed || run.coins < stock.removePrice || run.deck.length <= 5;
    srow.append(removeBtn);
    const healBtn = button(`${t('shop.heal')} — ${t('shop.price', { n: stock.healPrice })}`, () => buy(stock.healPrice, () => {
      stock.healUsed = true;
      R.heal(run, 1);
      sfx.heal();
    }));
    healBtn.disabled = stock.healUsed || run.coins < stock.healPrice || run.hp >= run.maxHp;
    srow.append(healBtn);
    const upgradeBtn = button(`${t('shop.upgrade')} — ${t('shop.price', { n: stock.upgradePrice })}`, () => {
      showCardPicker(app, 'upgrade', (done) => {
        if (done) {
          run.coins -= stock.upgradePrice;
          stock.upgradeUsed = true;
          sfx.coin();
          app.renderHud();
        }
        render();
      }, { cancellable: true });
    });
    upgradeBtn.disabled = stock.upgradeUsed || run.coins < stock.upgradePrice || !R.upgradableCards(run).length;
    srow.append(upgradeBtn);
    const rerollBtn = button(`${t('shop.reroll')} — ${t('shop.price', { n: stock.rerollPrice })}`, () => {
      if (!R.rerollShop(run, stock)) {
        sfx.error();
        return;
      }
      sfx.coin();
      app.renderHud();
      render();
    });
    rerollBtn.disabled = run.coins < stock.rerollPrice;
    srow.append(rerollBtn);
    svc.append(srow);
    p.append(svc);

    const c = el('div', 'center');
    c.append(button(t('shop.leave'), onDone));
    p.append(c);
    s.append(p);
  };
  render();
}

export function showRest(app, onDone) {
  const run = app.run;
  const s = screen();
  const p = el('div', 'panel event');
  p.append(el('h2', 'screen-title', t('rest.title')));
  p.append(el('div', 'event-text center', t('rest.text')));
  const opts = el('div', 'event-options');
  const healBtn = button(t('rest.heal', { n: R.restHeal(run), s: R.REST_SANITY }), () => {
    R.heal(run, R.restHeal(run));
    R.restoreSanity(run, R.REST_SANITY);
    sfx.heal();
    app.renderHud();
    onDone();
  });
  healBtn.disabled = run.hp >= run.maxHp && run.sanity >= 100;
  opts.append(healBtn);
  const upBtn = button(t('rest.upgrade'), () => showCardPicker(app, 'upgrade', (done) => done && onDone(), { cancellable: true }));
  upBtn.disabled = !R.upgradableCards(run).length;
  opts.append(upBtn);
  p.append(opts);
  s.append(p);
}

export function showEvent(app, onDone) {
  const run = app.run;
  const id = R.pickEvent(run);
  P.markSeen('events', id);
  const s = screen();
  const p = el('div', 'panel event');
  p.append(el('h2', 'screen-title', t(`event.${id}.title`)));
  p.append(el('div', 'event-text', t(`event.${id}.text`)));
  const opts = el('div', 'event-options');
  for (const opt of EVENTS[id].options) {
    const b = button(t(`event.${id}.${opt}`), () => resolve(opt));
    b.disabled = !R.eventOptionAvailable(run, id, opt);
    opts.append(b);
  }
  p.append(opts);
  s.append(p);

  function resolve(opt) {
    const out = R.resolveEvent(run, id, opt);
    app.renderHud();
    if (out.shot) {
      sfx.shot();
      app.stage.white = 1;
      app.stage.redPulse = 0.8;
      app.stage.shakeAmt = 0.2;
    } else if (out.click) {
      sfx.click();
      sfx.coin();
    } else if (out.healed) {
      sfx.heal();
    }
    const showOutcome = () => {
      const s2 = screen();
      const p2 = el('div', 'panel event');
      p2.append(el('h2', 'screen-title', t(`event.${id}.title`)));
      const key = out.text === 'leave' ? 'event.leave' : `event.${out.text}`;
      const vars = {
        n: out.healed || 0,
        card: out.card ? t(`card.${out.card.id}`) : '',
        relic: out.relic ? t(`relic.${out.relic}`) : '',
      };
      p2.append(el('div', 'event-text', t(key, vars)));
      if (out.card) {
        const row = el('div', 'reward-row');
        row.append(cardView(out.card, { cls: 'static' }));
        p2.append(row);
      }
      if (out.relic) {
        const row = el('div', 'reward-row');
        row.append(relicOffer(out.relic));
        p2.append(row);
      }
      const c = el('div', 'center');
      c.append(button(t('event.continue'), () => (run.hp <= 0 ? app.gameOver() : onDone())));
      p2.append(c);
      s2.append(p2);
    };
    if (out.pick) showCardPicker(app, out.pick, () => showOutcome());
    else showOutcome();
  }
}

export function showActCleared(app, healed, calmed, onDone) {
  const s = screen();
  const p = el('div', 'panel center event');
  p.append(el('div', 'result-big win', t('act.cleared', { name: t(`act.${app.run.act - 1}`) })));
  p.append(el('div', 'event-text', t('act.cleared.text')));
  if (healed) p.append(el('div', '', t('result.healed', { n: healed })));
  if (calmed) p.append(el('div', '', t('act.cleared.calmed', { n: calmed })));
  p.append(el('div', 'mt'));
  p.append(button(t('reward.continue'), onDone));
  s.append(p);
}

function formatTime(ms) {
  const sec = Math.floor(ms / 1000);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function masteryGainBlock(character, mastery) {
  const box = el('div', 'go-mastery');
  box.append(el('div', 'go-mastery-gain', t('mastery.gain', { char: t(`char.${character}`), n: mastery.afterXp - mastery.beforeXp })));
  box.append(masteryBlock(character));
  for (let level = mastery.before + 1; level <= mastery.after; level++) {
    const row = el('div', 'go-levelup', el('b', '', t('mastery.levelup', { n: level })));
    for (const reward of levelRewards(character, level)) row.append(el('div', 'go-reward', rewardText(character, reward)));
    box.append(row);
  }
  return box;
}

export function showGameOver(app, victory, chipsGained = 0, mastery = null, heatUnlocked = 0) {
  const run = app.run;
  const s = screen();
  const p = el('div', 'panel center event');
  p.append(el('div', `result-big ${victory ? 'win' : 'lose'}`, t(victory ? 'victory.title' : 'gameover.title')));
  if (victory) p.append(el('div', 'event-text', t('victory.text')));
  else p.append(el('div', 'event-text', t('gameover.text', { where: `${t('act.label', { n: run.act + 1, name: t(`act.${run.act}`) })}, ${t('floor.label', { n: Math.min(run.floor + 1, R.BOSS_FLOOR + 1), total: R.BOSS_FLOOR + 1 })}` })));
  p.append(el('div', 'go-stats', t('gameover.stats', { duels: run.stats.duels, coins: run.stats.coins, time: formatTime(Date.now() - run.stats.startedAt) })));
  p.append(el('div', 'go-stats', t('gameover.difficulty', { heat: run.heat, ai: t(`ai.${run.ai}`) })));
  if (heatUnlocked) p.append(el('div', 'go-levelup', el('b', '', t('heat.unlocked', { n: heatUnlocked, char: t(`char.${run.character}`) }))));
  const relics = el('div', 'reward-row');
  for (const id of run.relics) relics.append(relicIcon(id, 28));
  p.append(relics);
  if (chipsGained) {
    const chipRow = el('div', 'go-chips');
    chipRow.append(iconImg('chip', 18), t('gameover.chips', { n: chipsGained }));
    p.append(chipRow);
  }
  if (mastery && mastery.afterXp > mastery.beforeXp) p.append(masteryGainBlock(run.character, mastery));
  p.append(button(t('gameover.again'), () => app.toTitle()));
  s.append(p);
}

export function renderHud(app, override = {}) {
  const run = app.run;
  const hud = clear($('hud-top'));
  if (!run) {
    hud.classList.add('hidden');
    return;
  }
  hud.classList.remove('hidden');
  const hp = override.hp ?? run.hp;
  const maxHp = override.maxHp ?? run.maxHp;
  const mastered = P.cosmeticLevel(run.character) >= MASTERY_MAX;
  const portrait = el('div', `hud-group hud-char${mastered ? ' mastered' : ''}`, characterPortrait(run.character, characterLook(run.character, P.cosmeticLevel(run.character)), 24));
  attachTooltip(portrait, () => `<b>${t(`char.${run.character}`)}</b>${t(`char.${run.character}.desc`)}`);
  hud.append(portrait);
  const hpGroup = el('div', 'hud-group', el('span', 'hud-label', t('hud.hp')));
  const heartsRow = el('div', 'pips');
  for (let i = 0; i < maxHp; i++) heartsRow.append(iconImg(i < hp ? 'heart' : 'heartEmpty', 20));
  hpGroup.append(heartsRow);
  hud.append(hpGroup);
  const coins = el('div', 'hud-group', iconImg('coin', 18), el('span', '', String(run.coins)));
  hud.append(coins);
  const sanity = override.sanity ?? run.sanity;
  const level = glitchLevel(sanity);
  const sanityGroup = el('div', `hud-group sanity-group lvl${level}`, el('span', 'hud-label', t('hud.sanity')));
  const bar = el('div', 'sanity-bar');
  const fill = el('div', 'sanity-fill');
  fill.style.width = `${sanity}%`;
  bar.append(fill);
  sanityGroup.append(bar);
  attachTooltip(sanityGroup, () => `<b>${t('hud.sanity')}: ${Math.round(sanity)}</b>`);
  hud.append(sanityGroup);
  for (const c of run.deck) P.markSeen('cards', c.id);
  for (const r of run.relics) P.markSeen('relics', r);
  hud.append(el('div', 'hud-act', t('act.label', { n: run.act + 1, name: t(`act.${run.act}`) })));
  if (run.heat) {
    const heatBadge = el('div', 'hud-heat', t('heat.badge', { n: run.heat }));
    attachTooltip(heatBadge, () => heatTooltip(run.heat));
    hud.append(heatBadge);
  }
  hud.append(el('div', 'hud-spacer'));
  const relics = el('div', 'hud-relics');
  for (const id of run.relics) relics.append(relicIcon(id, 24));
  hud.append(relics);
  const deckBtn = button(t('hud.deck', { n: run.deck.length }), () => showDeck(app), 'small-btn');
  hud.append(deckBtn);
}

function characterStats(id) {
  const def = CHARACTERS[id];
  return t('char.stats', { hp: def.hp, coins: def.coins });
}

function starterPreview(id) {
  const row = el('div', 'char-deck');
  const deck = starterCards(id, P.unlockedIds()).map((cardId) => makeCard(cardId));
  applyMasteryCards(deck, id, P.activeMasteryLevel(id));
  for (const card of deck) {
    const icon = iconImg(card.id, 20, card.up ? 'px-icon upgraded' : 'px-icon');
    attachTooltip(icon, () => `<b>${t(`card.${card.id}`)}${card.up ? '+' : ''}</b>${cardDesc(card)}`);
    row.append(icon);
  }
  return row;
}

function masteryBlock(id) {
  const xp = P.masteryXp(id);
  const prog = masteryProgress(xp);
  const box = el('div', 'mastery-box');
  const label = prog.maxed
    ? t('mastery.max', { n: prog.level, max: MASTERY_MAX })
    : t('mastery.level', { n: prog.level, max: MASTERY_MAX, xp, next: prog.next });
  box.append(el('div', 'mastery-label', label));
  const bar = el('div', 'mastery-bar');
  const fill = el('div', 'mastery-fill');
  fill.style.width = `${prog.maxed ? 100 : Math.round((prog.into / prog.span) * 100)}%`;
  bar.append(fill);
  box.append(bar);
  return box;
}

function rewardText(character, reward) {
  const track = MASTERY_TRACKS[character];
  if (reward.kind === 'upgrade') return t('mastery.reward.upgrade', { card: t(`card.${reward.id}`) });
  if (reward.kind === 'card') return t('mastery.reward.card', { card: t(`card.${reward.id}`) });
  if (reward.kind === 'relic') return t('mastery.reward.relic', { relic: t(`relic.${track.relic}`) });
  return t('mastery.reward.look');
}

export function showCharacterChoice(onPick) {
  const m = modal();
  const p = el('div', 'panel picker');
  p.append(el('h2', 'screen-title', t('char.choose')));
  const toggle = el('div', 'center mastery-toggle');
  const grid = el('div', 'char-grid');
  const renderToggle = () => {
    clear(toggle);
    toggle.append(button(t(P.masteryEnabled() ? 'mastery.toggle.on' : 'mastery.toggle.off'), () => {
      P.setMasteryEnabled(!P.masteryEnabled());
      renderToggle();
      renderGrid();
    }, 'small-btn'));
    const aiRow = el('div', 'ai-row', el('span', 'hud-label', t('ai.label')));
    for (const level of AI_LEVELS) {
      const b = button(t(`ai.${level}`), () => {
        P.setAiLevel(level);
        renderToggle();
      }, `small-btn${P.aiLevel() === level ? ' active' : ''}`);
      attachTooltip(b, () => `<b>${t(`ai.${level}`)}</b>${t(`ai.${level}.desc`)}`);
      aiRow.append(b);
    }
    toggle.append(aiRow);
  };
  const renderGrid = () => {
    clear(grid);
    for (const id of CHARACTER_ORDER) grid.append(characterTile(id, onPick, renderGrid));
  };
  renderToggle();
  renderGrid();
  p.append(toggle);
  p.append(grid);
  const c = el('div', 'center mt');
  c.append(button(t('codex.close'), closeModal));
  p.append(c);
  m.append(p);
}

function heatTooltip(heat) {
  const rules = activeHeatRules(heat);
  if (!rules.length) return `<b>${t('heat.label', { n: 0 })}</b>${t('heat.none')}`;
  const list = rules.map((rule, i) => `${i + 1}. ${t(`heat.rule.${rule}`)}`).join('<br>');
  return `<b>${t('heat.label', { n: heat })}</b>${list}<br>${t('heat.chips', { n: Math.round(HEAT_VALUES.chipBonus * heat * 100) })}`;
}

function heatControl(id, onChange) {
  const max = P.heatMax(id);
  const heat = P.heatPick(id);
  const box = el('div', 'heat-row');
  box.addEventListener('click', (e) => e.stopPropagation());
  const shift = (delta) => {
    P.setHeatPick(id, heat + delta);
    hideTooltip();
    onChange();
  };
  const down = button('−', () => shift(-1), 'small-btn');
  down.disabled = heat <= 0;
  const up = button('+', () => shift(1), 'small-btn');
  up.disabled = heat >= max;
  const label = el('span', `heat-value${heat ? ' hot' : ''}`, t('heat.value', { n: heat, max }));
  attachTooltip(label, () => heatTooltip(heat));
  box.append(down, label, up);
  return box;
}

function characterTile(id, onPick, onChange) {
  const available = P.isCharacterAvailable(id);
  const mastered = available && P.cosmeticLevel(id) >= MASTERY_MAX;
  const tile = el('div', `char-tile ${available ? 'pickable' : 'locked'}${mastered ? ' mastered' : ''}`);
  const portrait = characterPortrait(id, characterLook(id, available ? P.cosmeticLevel(id) : 0), 56);
  if (!available) portrait.classList.add('silhouette');
  tile.append(portrait);
  const txt = el('div', 'char-text');
  txt.append(el('div', 'deck-name', `${mastered ? '★ ' : ''}${t(`char.${id}`)}`));
  if (available) {
    txt.append(el('div', 'deck-desc', t(`char.${id}.desc`)), el('div', 'char-stats', characterStats(id)), starterPreview(id), masteryBlock(id), heatControl(id, onChange));
    tile.addEventListener('click', () => {
      hideTooltip();
      closeModal();
      onPick(id);
    });
    tile.addEventListener('mouseenter', () => sfx.hover());
  } else {
    txt.append(el('div', 'deck-desc', t('char.locked')));
  }
  tile.append(txt);
  return tile;
}

function swapNote(id) {
  return swapsFor(id).map((s) => t('market.swap', { char: t(`char.${s.character}`), out: t(`card.${s.out}`) })).join(' ');
}

function unlockInfo(id) {
  const [kind, key] = id.split(':');
  if (kind === 'card') {
    const owner = CARDS[key].owner;
    const ownerNote = owner ? t('market.personal', { char: t(`char.${owner}`) }) : '';
    return { kind, name: t(`card.${key}`), desc: [t(`card.${key}.desc`, { v: '' }), ownerNote, swapNote(id)].filter(Boolean).join(' '), icon: key };
  }
  if (kind === 'relic') return { kind, name: t(`relic.${key}`), desc: t(`relic.${key}.desc`), icon: RELICS[key].icon };
  return { kind, name: t(`char.${key}`), desc: t(`char.${key}.desc`), portrait: key };
}

export function showMarket(onClose) {
  const render = () => {
    const m = modal();
    const p = el('div', 'panel picker');
    p.append(el('h2', 'screen-title', t('market.title')));
    p.append(el('div', 'event-text center', t('market.text')));
    const chipLine = el('div', 'center market-chips');
    chipLine.append(iconImg('chip', 20), t('market.chips', { n: P.chips() }));
    p.append(chipLine);
    const grid = el('div', 'market-grid');
    for (const u of UNLOCKS) {
      const info = unlockInfo(u.id);
      const owned = P.isUnlocked(u.id);
      const row = el('div', `market-item ${owned ? 'owned' : ''}`);
      row.append(info.portrait ? characterPortrait(info.portrait, CHARACTERS[info.portrait].look, 36) : iconImg(info.icon, 36));
      const txt = el('div', 'market-text');
      txt.append(el('div', 'rname', info.name), el('div', 'market-kind', t(`market.kind.${info.kind}`)), el('div', 'rdesc', info.desc));
      row.append(txt);
      const b = button(owned ? t('market.owned') : t('market.buy', { n: u.cost }), () => {
        if (P.buyUnlock(u.id)) {
          sfx.coin();
          render();
        }
      }, 'small-btn');
      b.disabled = owned || P.chips() < u.cost;
      row.append(b);
      grid.append(row);
    }
    p.append(grid);
    const c = el('div', 'center mt');
    c.append(button(t('codex.close'), () => {
      closeModal();
      onClose();
    }));
    p.append(c);
    m.append(p);
  };
  render();
}

function lockedTile(iconSrc, extraClass = '') {
  const size = 40;
  const tile = el('div', `codex-tile locked ${extraClass}`.trim());
  const img = document.createElement('img');
  img.src = iconSrc;
  img.className = 'px-icon silhouette';
  img.width = size;
  img.height = size;
  tile.append(img, el('div', 'rname', t('codex.unknown')));
  return tile;
}

function codexEntries(tab) {
  if (tab === 'cards') {
    return Object.keys(CARDS).map((id) => ({
      seen: P.seen('cards', id),
      locked: () => lockedTile(iconUrl(id), 'card-slot'),
      open: () => cardView({ id, up: false }, { cls: 'static' }),
    }));
  }
  if (tab === 'relics') {
    return Object.keys(RELICS).map((id) => ({
      seen: P.seen('relics', id),
      locked: () => lockedTile(iconUrl(RELICS[id].icon)),
      open: () => relicOffer(id),
    }));
  }
  if (tab === 'enemies') {
    return Object.keys(ENEMIES).map((id) => ({
      seen: P.seen('enemies', id),
      locked: () => {
        const tile = el('div', 'codex-tile locked wide');
        const img = enemyPortrait(id, ENEMIES[id].look, 40);
        img.classList.add('silhouette');
        tile.append(img, el('div', 'rname', t('codex.unknown')));
        return tile;
      },
      open: () => {
        const def = ENEMIES[id];
        const tile = el('div', 'codex-tile wide');
        tile.append(enemyPortrait(id, def.look, 40));
        const txt = el('div', '');
        txt.append(el('div', 'rname', t(`enemy.${id}`)));
        txt.append(el('div', 'rdesc', `♥${def.hp} · ${t(`node.${def.tier === 'normal' ? 'duel' : def.tier}`)} · ${t(`act.${def.act}`)}`));
        for (const tr of def.traits) txt.append(el('div', 'rdesc', t(`trait.${tr}`)));
        txt.append(el('div', 'rdesc quote', `«${t(`enemy.${id}.line`)}»`));
        tile.append(txt);
        return tile;
      },
    }));
  }
  if (tab === 'bullets') {
    return AMMO_KINDS.map((id) => ({
      seen: P.seen('bullets', id),
      locked: () => lockedTile(iconUrl(`b_${id}`), 'wide'),
      open: () => {
        const tile = el('div', 'codex-tile wide');
        tile.append(iconImg(`b_${id}`, 40));
        const txt = el('div', '');
        txt.append(el('div', 'rname', t(`bullet.${id}`)), el('div', 'rdesc', t(`bullet.${id}.desc`)));
        tile.append(txt);
        return tile;
      },
    }));
  }
  return Object.keys(EVENTS).map((id) => ({
    seen: P.seen('events', id),
    locked: () => lockedTile(iconUrl('question'), 'wide event-tile'),
    open: () => {
      const tile = el('div', 'codex-tile wide event-tile');
      const txt = el('div', '');
      txt.append(el('div', 'rname', t(`event.${id}.title`)), el('div', 'rdesc', t(`event.${id}.text`)));
      tile.append(txt);
      return tile;
    },
  }));
}

export function showCodex(tab = 'cards') {
  const m = modal();
  const p = el('div', 'panel picker codex');
  p.append(el('h2', 'screen-title', t('codex.title')));
  const tabs = el('div', 'codex-tabs');
  for (const id of ['cards', 'relics', 'enemies', 'bullets', 'events']) {
    const b = button(t(`codex.${id}`), () => showCodex(id), `small-btn ${id === tab ? 'active' : ''}`);
    tabs.append(b);
  }
  p.append(tabs);
  const entries = codexEntries(tab);
  p.append(el('div', 'center screen-sub', t('codex.progress', { a: entries.filter((e) => e.seen).length, b: entries.length })));
  const grid = el('div', 'picker-grid');
  for (const e of entries) grid.append(e.seen ? e.open() : e.locked());
  p.append(grid);
  const c = el('div', 'center mt');
  c.append(button(t('codex.close'), closeModal));
  p.append(c);
  m.append(p);
}
