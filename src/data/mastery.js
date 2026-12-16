import { CHARACTERS } from './characters.js';
import { makeCard } from './cards.js';

export const MASTERY_THRESHOLDS = [10, 25, 45, 70, 100];
export const MASTERY_MAX = MASTERY_THRESHOLDS.length;

export const MASTERY_TRACKS = {
  regular: { upgrade1: 'peek', card: 'redeal', upgrade2: 'aim', relic: 'shell' },
  medic: { upgrade1: 'bandage', card: 'empathy', upgrade2: 'empathy', relic: 'flask' },
  sharp: { upgrade1: 'swap', card: 'rig', upgrade2: 'count', relic: 'abacus' },
  desperado: { upgrade1: 'peek', card: 'bravado', upgrade2: 'lastchance', relic: 'goldtooth' },
  gunsmith: { upgrade1: 'oil', card: 'handload', upgrade2: 'load', relic: 'lighter' },
  fatalist: { upgrade1: 'heft', card: 'coinflip', upgrade2: 'peek', relic: 'dice' },
  stoic: { upgrade1: 'verdict', card: 'staredown', upgrade2: 'contemplation', relic: 'hourglass' },
  martyr: { upgrade1: 'retribution', card: 'stigmata', upgrade2: 'aim', relic: 'rosary' },
};

const MASTERY_LOOKS = {
  regular: { sleeve: 0x8a6a1c, cuff: 0xf0e2a0, skin: 0xd8a888, hat: 0xb8902c, eyes: 0xfff0a0 },
  medic: { sleeve: 0xe8e0c8, cuff: 0xd4a32c, skin: 0xe0b898, band: 0xd4a32c, hat: 0xfff4d0, eyes: 0xffe080 },
  sharp: { sleeve: 0x14283f, cuff: 0xf0e8d8, skin: 0xd8b49a, link: 0x80e0ff, hat: 0x0a1018, eyes: 0xc0ffff },
  desperado: { sleeve: 0x2a1a14, cuff: 0xc08a58, skin: 0xb07850, hat: 0x1a1210, eyes: 0xffd040 },
  gunsmith: { sleeve: 0x5a5040, cuff: 0xd4a32c, skin: 0x5a3a20, face: 0xc99b7a, hat: 0x6a4a1a, eyes: 0xffe060 },
  fatalist: { sleeve: 0x101018, cuff: 0xe8e8f0, skin: 0xd8a888, link: 0xd4a32c, hat: 0x101018, eyes: 0x60ffe0 },
  stoic: { sleeve: 0xe0d8c0, cuff: 0xd4a32c, skin: 0xc8a080, link: 0xd4a32c, hat: 0xf0e8d0, eyes: 0xfff0a0 },
  martyr: { sleeve: 0xe8e0d0, cuff: 0xc42a2a, skin: 0xd0b098, hat: 0xd4a32c, eyes: 0xffffff },
};

export function masteryLevel(xp) {
  return MASTERY_THRESHOLDS.filter((n) => xp >= n).length;
}

export function masteryProgress(xp) {
  const level = masteryLevel(xp);
  if (level >= MASTERY_MAX) return { level, into: 0, span: 0, next: null, maxed: true };
  const floor = level === 0 ? 0 : MASTERY_THRESHOLDS[level - 1];
  const next = MASTERY_THRESHOLDS[level];
  return { level, into: xp - floor, span: next - floor, next, maxed: false };
}

export function levelRewards(character, level) {
  const track = MASTERY_TRACKS[character];
  switch (level) {
    case 1: return [{ kind: 'upgrade', id: track.upgrade1 }];
    case 2: return [{ kind: 'card', id: track.card }];
    case 3: return [{ kind: 'upgrade', id: track.upgrade2 }];
    case 4: return [{ kind: 'relic', id: track.relic }];
    case 5: return [{ kind: 'look' }];
    default: return [];
  }
}

export function characterLook(character, level = 0) {
  return level >= MASTERY_MAX ? MASTERY_LOOKS[character] : CHARACTERS[character].look;
}

function upgradeFirst(deck, id) {
  const card = deck.find((c) => c.id === id && !c.up);
  if (card) card.up = true;
}

export function applyMasteryCards(deck, character, level) {
  const track = MASTERY_TRACKS[character];
  if (!track || level < 1) return deck;
  upgradeFirst(deck, track.upgrade1);
  if (level >= 2) deck.push(makeCard(track.card));
  if (level >= 3) upgradeFirst(deck, track.upgrade2);
  return deck;
}

export function applyMastery(run, level, addRelic) {
  const track = MASTERY_TRACKS[run.character];
  if (!track || level < 1) return;
  applyMasteryCards(run.deck, run.character, level);
  if (level >= 4 && !run.locked.relics.includes(track.relic)) addRelic(run, track.relic);
}
