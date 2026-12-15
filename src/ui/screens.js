import { t } from '../core/i18n.js';
import { ENEMIES } from '../data/enemies.js';
import { EVENTS } from '../data/events.js';
import { RELICS } from '../data/relics.js';
import { cardCost } from '../data/cards.js';
import * as R from '../game/run.js';
import {
  sfx, isEnabled, isOutputChosen, currentOutputId, listOutputDevices, setOutputDevice, supportsOutputSelection,
} from '../audio/sfx.js';
import { iconImg } from './icons.js';
import { enemyPreview } from './duelView.js';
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
  col.append(button(t('menu.rules'), () => showRules()));
  const soundBtn = button(t('menu.sound', { state: t(soundOn ? 'menu.on' : 'menu.off') }), () => {
    const on = app.toggleSound();
    soundBtn.textContent = t('menu.sound', { state: t(on ? 'menu.on' : 'menu.off') });
  });
  col.append(soundBtn);
  const outputBtn = button(t('menu.output', { name: '…' }), () => showOutputPicker(() => showTitle(app, stats, isEnabled())));
  if (!isOutputChosen()) outputBtn.classList.add('attention');
  outputLabel().then((name) => { outputBtn.textContent = t('menu.output', { name }); });
  col.append(outputBtn);
  wrap.append(col);
  wrap.append(el('div', 'menu-foot', t('menu.stats', { runs: stats.runs, wins: stats.wins, best: stats.bestAct || '—' })));
  s.append(wrap);
}

async function outputLabel() {
  if (!isOutputChosen()) return t('menu.output.none');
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
  const current = isOutputChosen() ? currentOutputId() || 'default' : null;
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

function progressBar(run) {
  const bar = el('div', 'progress');
  for (let f = 0; f <= R.BOSS_FLOOR; f++) {
    const cls = f < run.floor ? 'done' : f === run.floor ? 'now' : f === R.BOSS_FLOOR ? 'boss' : '';
    bar.append(el('span', cls));
  }
  return bar;
}

export function showMap(app, nodes) {
  const run = app.run;
  const s = screen();
  const p = el('div', 'panel');
  p.append(el('h2', 'screen-title', t('act.label', { n: run.act + 1, name: t(`act.${run.act}`) })));
  p.append(progressBar(run));
  p.append(el('div', 'screen-sub', t('map.title')));
  const doors = el('div', 'doors');
  for (const node of nodes) {
    const d = el('div', `door ${node.type}`);
    d.append(iconImg(NODE_ICON[node.type], 64));
    d.append(el('div', 'door-type', t(`node.${node.type}`)));
    const enemy = node.enemyId ? t(`enemy.${node.enemyId}`) : '';
    d.append(el('div', 'door-desc', t(`node.${node.type}.desc`, { enemy })));
    if (node.enemyId) {
      d.append(enemyPreview(node.enemyId));
      const traits = ENEMIES[node.enemyId].traits;
      if (traits.length) attachTooltip(d, () => traits.map((tr) => t(`trait.${tr}`)).join('<br>'));
    }
    d.addEventListener('mouseenter', () => sfx.hover());
    d.addEventListener('click', () => {
      sfx.select();
      app.enterNode(node);
    });
    doors.append(d);
  }
  p.append(doors);
  s.append(p);
}

export function showDuelResult(app, res, tier, onDone) {
  const s = screen();
  const p = el('div', 'panel');
  p.append(el('div', 'result-big win', t('result.win')));
  const gains = [t('result.coins', { n: res.coins })];
  if (res.healed) gains.push(t('result.healed', { n: res.healed }));
  p.append(el('div', 'center', gains.join(' · ')));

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
  const healBtn = button(t('rest.heal', { n: R.REST_HEAL }), () => {
    R.heal(run, R.REST_HEAL);
    sfx.heal();
    app.renderHud();
    onDone();
  });
  healBtn.disabled = run.hp >= run.maxHp;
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

export function showActCleared(app, healed, onDone) {
  const s = screen();
  const p = el('div', 'panel center event');
  p.append(el('div', 'result-big win', t('act.cleared', { name: t(`act.${app.run.act - 1}`) })));
  p.append(el('div', 'event-text', t('act.cleared.text')));
  if (healed) p.append(el('div', '', t('result.healed', { n: healed })));
  p.append(el('div', 'mt'));
  p.append(button(t('reward.continue'), onDone));
  s.append(p);
}

function formatTime(ms) {
  const sec = Math.floor(ms / 1000);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export function showGameOver(app, victory) {
  const run = app.run;
  const s = screen();
  const p = el('div', 'panel center event');
  p.append(el('div', `result-big ${victory ? 'win' : 'lose'}`, t(victory ? 'victory.title' : 'gameover.title')));
  if (victory) p.append(el('div', 'event-text', t('victory.text')));
  else p.append(el('div', 'event-text', t('gameover.text', { where: `${t('act.label', { n: run.act + 1, name: t(`act.${run.act}`) })}, ${t('floor.label', { n: Math.min(run.floor + 1, R.BOSS_FLOOR + 1), total: R.BOSS_FLOOR + 1 })}` })));
  p.append(el('div', 'go-stats', t('gameover.stats', { duels: run.stats.duels, coins: run.stats.coins, time: formatTime(Date.now() - run.stats.startedAt) })));
  const relics = el('div', 'reward-row');
  for (const id of run.relics) relics.append(relicIcon(id, 28));
  p.append(relics);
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
  const hpGroup = el('div', 'hud-group', el('span', 'hud-label', t('hud.hp')));
  const heartsRow = el('div', 'pips');
  for (let i = 0; i < maxHp; i++) heartsRow.append(iconImg(i < hp ? 'heart' : 'heartEmpty', 20));
  hpGroup.append(heartsRow);
  hud.append(hpGroup);
  const coins = el('div', 'hud-group', iconImg('coin', 18), el('span', '', String(run.coins)));
  hud.append(coins);
  hud.append(el('div', 'hud-act', t('act.label', { n: run.act + 1, name: t(`act.${run.act}`) })));
  hud.append(el('div', 'hud-spacer'));
  const relics = el('div', 'hud-relics');
  for (const id of run.relics) relics.append(relicIcon(id, 24));
  hud.append(relics);
  const deckBtn = button(t('hud.deck', { n: run.deck.length }), () => showDeck(app), 'small-btn');
  hud.append(deckBtn);
}
