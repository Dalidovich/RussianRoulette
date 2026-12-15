export const UNLOCKS = [
  { id: 'card:reload', cost: 8 },
  { id: 'card:tally', cost: 10 },
  { id: 'card:double', cost: 12 },
  { id: 'relic:watch', cost: 14 },
  { id: 'relic:cat', cost: 10 },
  { id: 'relic:string', cost: 20 },
  { id: 'relic:photo', cost: 22 },
  { id: 'deck:sharp', cost: 18 },
  { id: 'deck:desperado', cost: 25 },
];

export const AMMO_KINDS = ['normal', 'silver', 'blank', 'poison', 'cursed'];

export function lockedIds(unlocked, prefix) {
  return UNLOCKS.filter((u) => u.id.startsWith(`${prefix}:`) && !unlocked.includes(u.id)).map((u) => u.id.slice(prefix.length + 1));
}

export function chipsForRun({ act, floor, victory, bossKills }) {
  return act * 6 + floor + bossKills * 4 + (victory ? 10 : 0);
}
