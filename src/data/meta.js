export const UNLOCKS = [
  { id: 'card:reload', cost: 8 },
  { id: 'card:tally', cost: 10 },
  { id: 'card:double', cost: 12 },
  { id: 'card:plant', cost: 12 },
  { id: 'card:bloodletting', cost: 14 },
  { id: 'card:joker', cost: 12 },
  { id: 'relic:watch', cost: 14 },
  { id: 'relic:cat', cost: 10 },
  { id: 'relic:string', cost: 20 },
  { id: 'relic:photo', cost: 22 },
  { id: 'relic:wheel', cost: 12 },
  { id: 'relic:stray', cost: 18 },
  { id: 'char:sharp', cost: 18 },
  { id: 'char:fatalist', cost: 22 },
  { id: 'char:desperado', cost: 25 },
  { id: 'char:gunsmith', cost: 30 },
  { id: 'char:stoic', cost: 26 },
  { id: 'char:martyr', cost: 24 },
];

export const LEGACY_UNLOCKS = { 'deck:sharp': 'char:sharp', 'deck:desperado': 'char:desperado' };

export const AMMO_KINDS = ['normal', 'silver', 'blank', 'poison', 'cursed'];

export function lockedIds(unlocked, prefix) {
  return UNLOCKS.filter((u) => u.id.startsWith(`${prefix}:`) && !unlocked.includes(u.id)).map((u) => u.id.slice(prefix.length + 1));
}

export function chipsForRun({ act, floor, victory, bossKills }) {
  return act * 6 + floor + bossKills * 4 + (victory ? 10 : 0);
}
