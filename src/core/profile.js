import { UNLOCKS, LEGACY_UNLOCKS, lockedIds } from '../data/meta.js';
import { CHARACTER_ORDER } from '../data/characters.js';
import { masteryLevel } from '../data/mastery.js';
import { HEAT_MAX } from '../data/heat.js';
import { AI_LEVELS, DEFAULT_AI } from '../game/ai.js';

const KEY = 'baraban.profile';
const CODEX_GROUPS = ['cards', 'relics', 'enemies', 'events', 'bullets'];

function blank() {
  return {
    chips: 0,
    unlocked: [],
    mastery: {},
    masteryOff: false,
    aiLevel: DEFAULT_AI,
    heatMax: {},
    heatPick: {},
    codex: Object.fromEntries(CODEX_GROUPS.map((g) => [g, []])),
  };
}

let profile = load();

function cleanCounts(raw, cap = Infinity) {
  const out = {};
  for (const id of CHARACTER_ORDER) {
    const n = Number(raw?.[id]);
    if (n > 0) out[id] = Math.min(cap, Math.floor(n));
  }
  return out;
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return blank();
    const base = blank();
    return {
      chips: raw.chips || 0,
      unlocked: [...new Set((raw.unlocked || []).map((id) => LEGACY_UNLOCKS[id] || id))],
      mastery: cleanCounts(raw.mastery),
      masteryOff: raw.masteryOff === true,
      aiLevel: AI_LEVELS.includes(raw.aiLevel) ? raw.aiLevel : DEFAULT_AI,
      heatMax: cleanCounts(raw.heatMax, HEAT_MAX),
      heatPick: cleanCounts(raw.heatPick, HEAT_MAX),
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

export function masteryXp(id) {
  return profile.mastery[id] || 0;
}

export function addMasteryXp(id, n) {
  const beforeXp = masteryXp(id);
  const afterXp = beforeXp + Math.max(0, n);
  profile.mastery[id] = afterXp;
  save();
  return { beforeXp, afterXp, before: masteryLevel(beforeXp), after: masteryLevel(afterXp) };
}

export function masteryEnabled() {
  return !profile.masteryOff;
}

export function setMasteryEnabled(on) {
  profile.masteryOff = !on;
  save();
}

export function activeMasteryLevel(id) {
  return masteryEnabled() ? masteryLevel(masteryXp(id)) : 0;
}

export function aiLevel() {
  return profile.aiLevel;
}

export function setAiLevel(level) {
  if (!AI_LEVELS.includes(level)) return;
  profile.aiLevel = level;
  save();
}

export function heatMax(id) {
  return profile.heatMax[id] || 0;
}

export function heatPick(id) {
  return Math.min(profile.heatPick[id] || 0, heatMax(id));
}

export function setHeatPick(id, heat) {
  profile.heatPick[id] = Math.max(0, Math.min(heat, heatMax(id)));
  save();
}

export function recordHeatWin(id, heat) {
  if (heat < heatMax(id) || heatMax(id) >= HEAT_MAX) return false;
  profile.heatMax[id] = heat + 1;
  profile.heatPick[id] = heat + 1;
  save();
  return true;
}

export function cosmeticLevel(id) {
  return masteryLevel(masteryXp(id));
}

export function markSeen(group, id) {
  if (!id || profile.codex[group].includes(id)) return;
  profile.codex[group].push(id);
  save();
}

export function seen(group, id) {
  return profile.codex[group].includes(id);
}
