import { UNLOCKS, LEGACY_UNLOCKS, lockedIds } from '../data/meta.js';
import { CHARACTER_ORDER } from '../data/characters.js';

const KEY = 'baraban.profile';
const CODEX_GROUPS = ['cards', 'relics', 'enemies', 'events', 'bullets'];

function blank() {
  return {
    chips: 0,
    unlocked: [],
    codex: Object.fromEntries(CODEX_GROUPS.map((g) => [g, []])),
  };
}

let profile = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return blank();
    const base = blank();
    return {
      chips: raw.chips || 0,
      unlocked: [...new Set((raw.unlocked || []).map((id) => LEGACY_UNLOCKS[id] || id))],
      codex: Object.fromEntries(CODEX_GROUPS.map((g) => [g, raw.codex?.[g] || base.codex[g]])),
    };
  } catch {
    return blank();
  }
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(profile));
}

export function chips() {
  return profile.chips;
}

export function addChips(n) {
  profile.chips += n;
  save();
}

export function isUnlocked(id) {
  return profile.unlocked.includes(id) || !UNLOCKS.some((u) => u.id === id);
}

export function buyUnlock(id) {
  const u = UNLOCKS.find((x) => x.id === id);
  if (!u || isUnlocked(id) || profile.chips < u.cost) return false;
  profile.chips -= u.cost;
  profile.unlocked.push(id);
  save();
  return true;
}

export function lockedPools() {
  return { cards: lockedIds(profile.unlocked, 'card'), relics: lockedIds(profile.unlocked, 'relic') };
}

export function unlockedIds() {
  return profile.unlocked.slice();
}

export function isCharacterAvailable(id) {
  return isUnlocked(`char:${id}`);
}

export function availableCharacters() {
  return CHARACTER_ORDER.filter(isCharacterAvailable);
}

export function markSeen(group, id) {
  if (!id || profile.codex[group].includes(id)) return;
  profile.codex[group].push(id);
  save();
}

export function seen(group, id) {
  return profile.codex[group].includes(id);
}
