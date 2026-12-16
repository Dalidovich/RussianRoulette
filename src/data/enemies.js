export const ENEMIES = {
  drunk: {
    act: 0, tier: 'normal', hp: 2, bullets: 1, nerve: 2, draw: 2, coins: 18,
    deck: ['spin', 'spin', 'spin', 'stake', 'stake', 'peek'],
    traits: ['sloppy'], aggression: 0.6,
    look: { body: 0x6b4a2f, skin: 0xc99b7a, hat: 'cap', hatColor: 0x3d3d3d, eyes: 0xffd27a, scale: 1 },
  },
  rookie: {
    act: 0, tier: 'normal', hp: 2, bullets: 1, nerve: 2, draw: 3, coins: 20,
    deck: ['peek', 'peek', 'spin', 'spin', 'skip', 'aim'],
    traits: [], aggression: 0.5,
    look: { body: 0x3e5a7a, skin: 0xe0b08f, hat: 'none', hatColor: 0, eyes: 0xa0e0ff, scale: 0.95 },
  },
  thug: {
    act: 0, tier: 'normal', hp: 3, bullets: 2, nerve: 2, draw: 3, coins: 24,
    deck: ['aim', 'aim', 'peek', 'spin', 'stake'],
    traits: [], aggression: 0.34,
    look: { body: 0x2c2c2c, skin: 0xb58468, hat: 'bowler', hatColor: 0x1a1a1a, eyes: 0xff6040, scale: 1.12 },
  },
  cardsharp: {
    act: 0, tier: 'elite', hp: 3, bullets: 2, nerve: 3, draw: 3, coins: 45,
    deck: ['swap', 'swap', 'peek', 'aim', 'skip', 'stake'],
    traits: ['marked'], aggression: 0.4,
    look: { body: 0x5a1e3a, skin: 0xd8b49a, hat: 'tophat', hatColor: 0x151515, eyes: 0x80ff9a, scale: 1 },
  },
  cellarboss: {
    act: 0, tier: 'boss', hp: 5, bullets: 2, nerve: 3, draw: 3, coins: 80,
    deck: ['aim', 'peek', 'peek', 'load', 'spin', 'vest', 'stake'],
    traits: ['reloader'], aggression: 0.34,
    look: { body: 0x4a3b22, skin: 0x9c7458, hat: 'hood', hatColor: 0x2b2216, eyes: 0xffb000, scale: 1.3 },
  },

  officer: {
    act: 1, tier: 'normal', hp: 3, bullets: 2, nerve: 3, draw: 3, coins: 30,
    deck: ['aim', 'peek', 'peek', 'skip', 'count', 'stake'],
    traits: [], aggression: 0.34,
    look: { body: 0x3b4a2a, skin: 0xd0a080, hat: 'officer', hatColor: 0x2f3b20, eyes: 0xffffff, scale: 1.05 },
  },
  gambler: {
    act: 1, tier: 'normal', hp: 3, bullets: 2, nerve: 3, draw: 4, coins: 40,
    deck: ['stake', 'stake', 'double', 'spin', 'spin', 'aim', 'sweat', 'peek'],
    traits: [], aggression: 0.3,
    look: { body: 0x7a1f1f, skin: 0xe2b896, hat: 'tophat', hatColor: 0x7a1f1f, eyes: 0xffe060, scale: 1 },
  },
  medic: {
    act: 1, tier: 'normal', hp: 3, bullets: 2, nerve: 3, draw: 3, coins: 32,
    deck: ['bandage', 'peek', 'peek', 'spin', 'aim', 'stake'],
    traits: [], aggression: 0.45,
    look: { body: 0xd8d8d0, skin: 0xe8c4a8, hat: 'cap', hatColor: 0xeeeeee, eyes: 0x60c0ff, scale: 1 },
  },
  veteran: {
    act: 1, tier: 'elite', hp: 4, bullets: 2, nerve: 3, draw: 3, coins: 60,
    deck: ['aim', 'aim', 'eject', 'peek', 'peek', 'vest', 'heavy'],
    traits: ['steady', 'patient'], aggression: 0.3, ammo: { silver: 2, blank: 1 },
    look: { body: 0x4b4b3a, skin: 0xa88068, hat: 'officer', hatColor: 0x30302a, eyes: 0xff3030, scale: 1.15 },
  },
  bear: {
    act: 1, tier: 'elite', hp: 7, bullets: 2, nerve: 0, draw: 0, coins: 70, special: 0.5, ammo: { silver: 1 },
    deck: [],
    traits: ['beast'], aggression: 1,
    look: { body: 0x5a3a20, skin: 0x6a4428, hat: 'ears', hatColor: 0x4a2e18, eyes: 0xffe040, scale: 1.45, bear: true },
  },
  general: {
    act: 1, tier: 'boss', hp: 5, bullets: 3, chambers: 8, nerve: 3, draw: 3, coins: 110,
    deck: ['aim', 'aim', 'peek', 'peek', 'heavy', 'vest', 'count', 'stake'],
    traits: ['steady'], aggression: 0.3,
    look: { body: 0x2a3550, skin: 0xc89878, hat: 'officer', hatColor: 0x1a2240, eyes: 0xffd700, scale: 1.35 },
  },

  ghost: {
    act: 2, tier: 'normal', hp: 3, bullets: 2, nerve: 3, draw: 3, coins: 40,
    deck: ['bluff', 'peek', 'aim', 'swap', 'spin', 'stake'],
    traits: ['seer'], aggression: 0.34, ammo: { blank: 3, cursed: 1 },
    look: { body: 0x8fa0b0, skin: 0xcfe0f0, hat: 'hood', hatColor: 0x8090a0, eyes: 0x60ffff, scale: 1, ghost: true },
  },
  clockmaker: {
    act: 2, tier: 'normal', hp: 4, bullets: 2, nerve: 3, draw: 3, coins: 42,
    deck: ['skip', 'skip', 'skip', 'peek', 'peek', 'aim', 'count'],
    traits: ['clockwork', 'patient'], aggression: 0.34,
    look: { body: 0x5a4a30, skin: 0xd0b090, hat: 'bowler', hatColor: 0x403020, eyes: 0xc0ff60, scale: 0.95 },
  },
  widow: {
    act: 2, tier: 'normal', hp: 3, bullets: 2, nerve: 3, draw: 3, coins: 45,
    deck: ['load', 'aim', 'aim', 'peek', 'bluff', 'intimidate', 'stake'],
    traits: ['poisoner'], aggression: 0.3, special: 0.6, ammo: { poison: 1 },
    look: { body: 0x141418, skin: 0xe8d0c8, hat: 'veil', hatColor: 0x0a0a0a, eyes: 0xff60c0, scale: 1 },
  },
  executioner: {
    act: 2, tier: 'elite', hp: 5, bullets: 3, nerve: 3, draw: 4, coins: 75,
    deck: ['aim', 'aim', 'heavy', 'heavy', 'peek', 'peek', 'load', 'stake'],
    traits: ['steady'], aggression: 0.3, ammo: { silver: 1 },
    look: { body: 0x1a1a1a, skin: 0x8a6a58, hat: 'hood', hatColor: 0x101010, eyes: 0xff2020, scale: 1.25 },
  },
  croupier: {
    act: 2, tier: 'boss', hp: 6, bullets: 2, nerve: 3, draw: 3, coins: 0,
    deck: ['peek', 'peek', 'swap', 'swap', 'aim', 'aim', 'spin', 'intimidate', 'bluff', 'vest'],
    traits: ['house'], aggression: 0.3,
    look: { body: 0x2c2a34, skin: 0xf0e8e0, hat: 'tophat', hatColor: 0x18161c, eyes: 0xff0000, scale: 1.4, mask: true },
  },
};

export function enemiesFor(act, tier) {
  return Object.keys(ENEMIES).filter((id) => ENEMIES[id].act === act && ENEMIES[id].tier === tier);
}
