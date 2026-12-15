import { t } from '../core/i18n.js';
import { CARDS, cardCost, cardValue } from '../data/cards.js';
import { RELICS } from '../data/relics.js';
import { iconImg } from './icons.js';
import { sfx } from '../audio/sfx.js';

export function el(tag, cls, ...children) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

export function html(tag, cls, markup) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.innerHTML = markup;
  return node;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function $(id) {
  return document.getElementById(id);
}

export function button(label, onClick, cls = '') {
  const b = el('button', cls, label);
  b.addEventListener('mouseenter', () => !b.disabled && sfx.hover());
  b.addEventListener('click', () => {
    if (b.disabled) return;
    sfx.select();
    onClick();
  });
  return b;
}

const tip = () => $('tooltip');

export function attachTooltip(node, getContent) {
  node.addEventListener('mouseenter', () => {
    const content = getContent();
    if (!content) return;
    const tt = tip();
    tt.innerHTML = content;
    tt.classList.remove('hidden');
  });
  node.addEventListener('mousemove', (e) => {
    const tt = tip();
    const x = Math.min(window.innerWidth - tt.offsetWidth - 10, e.clientX + 16);
    const y = Math.min(window.innerHeight - tt.offsetHeight - 10, e.clientY + 16);
    tt.style.left = `${x}px`;
    tt.style.top = `${y}px`;
  });
  node.addEventListener('mouseleave', () => tip().classList.add('hidden'));
}

export function hideTooltip() {
  tip().classList.add('hidden');
}

export function cardName(card) {
  return t(`card.${card.id}`) + (card.up ? t('card.upgraded') : '');
}

export function cardDesc(card) {
  const upKey = `card.${card.id}.desc.up`;
  const key = card.up && t(upKey) !== upKey ? upKey : `card.${card.id}.desc`;
  return t(key, { v: cardValue(card) });
}

export function cardView(card, { disabled = false, onClick = null, cls = '' } = {}) {
  const def = CARDS[card.id];
  const cost = cardCost(card);
  const node = el('div', `card rarity-${def.rarity} ${card.up ? 'upgraded' : ''} ${disabled ? 'disabled' : ''} ${cls}`);
  node.append(el('div', 'card-cost', cost === null ? t('card.unplayable') : String(cost)));
  node.append(el('div', 'card-name', cardName(card)));
  const art = el('div', 'card-art');
  art.append(iconImg(card.id, 48));
  node.append(art);
  node.append(el('div', 'card-desc', cardDesc(card)));
  node.append(el('div', 'card-rarity', t(`rarity.${def.rarity}`)));
  if (onClick) {
    node.addEventListener('mouseenter', () => sfx.hover());
    node.addEventListener('click', () => onClick(node));
  }
  return node;
}

export function relicTooltip(id) {
  return `<b>${t(`relic.${id}`)}</b>${t(`relic.${id}.desc`)}`;
}

export function relicIcon(id, size = 28) {
  const slot = el('div', 'relic-slot');
  slot.dataset.relic = id;
  slot.append(iconImg(RELICS[id].icon, size));
  attachTooltip(slot, () => relicTooltip(id));
  return slot;
}

export function hearts(hp, maxHp, size = 18) {
  const row = el('div', 'pips');
  for (let i = 0; i < maxHp; i++) row.append(iconImg(i < hp ? 'heart' : 'heartEmpty', size));
  return row;
}

export function nervePips(n, max, size = 18) {
  const row = el('div', 'pips');
  const total = Math.max(n, max);
  for (let i = 0; i < total; i++) row.append(iconImg(i < n ? 'nerve' : 'nerveEmpty', size));
  return row;
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
