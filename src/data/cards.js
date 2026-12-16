export const CARDS = {
  peek: { cost: [1, 0], rarity: 'common' },
  spin: { cost: [1, 0], rarity: 'common' },
  skip: { cost: [1, 0], rarity: 'common' },
  stake: { cost: [0, 0], rarity: 'common' },
  count: { cost: [1, 1], rarity: 'common' },
  swap: { cost: [1, 0], rarity: 'common' },
  sweat: { cost: [1, 1], rarity: 'common' },
  aim: { cost: [2, 1], rarity: 'uncommon' },
  load: { cost: [1, 0], rarity: 'uncommon' },
  intimidate: { cost: [1, 0], rarity: 'uncommon' },
  bluff: { cost: [1, 0], rarity: 'uncommon' },
  vest: { cost: [2, 1], rarity: 'uncommon' },
  heavy: { cost: [1, 0], rarity: 'uncommon' },
  double: { cost: [1, 0], rarity: 'uncommon' },
  eject: { cost: [2, 1], rarity: 'rare' },
  bandage: { cost: [2, 1], rarity: 'rare', exhaust: true },
  pass: { cost: [2, 1], rarity: 'rare', exhaust: true },
  lastchance: { cost: [0, 0], rarity: 'rare' },
  reload: { cost: [1, 0], rarity: 'uncommon' },
  tally: { cost: [0, 0], rarity: 'uncommon' },
  smoke: { cost: [0, 0], rarity: 'common' },
  tremor: { cost: [null, null], rarity: 'curse' },
  shiver: { cost: [null, null], rarity: 'curse' },
  redeal: { cost: [1, 0], rarity: 'common', owner: 'regular' },
  sip: { cost: [1, 0], rarity: 'common', owner: 'regular' },
  empathy: { cost: [0, 0], rarity: 'uncommon', owner: 'medic' },
  laundry: { cost: [2, 1], rarity: 'common', owner: 'medic' },
  bloodletting: { cost: [0, 0], rarity: 'uncommon', owner: 'medic' },
  rig: { cost: [1, 0], rarity: 'uncommon', owner: 'sharp' },
  plant: { cost: [1, 0], rarity: 'common', owner: 'sharp' },
  bravado: { cost: [0, 0], rarity: 'uncommon', owner: 'desperado' },
  hipshot: { cost: [0, 0], rarity: 'common', owner: 'desperado' },
  handload: { cost: [2, 1], rarity: 'uncommon', owner: 'gunsmith' },
  oil: { cost: [1, 0], rarity: 'common', owner: 'gunsmith' },
  heft: { cost: [1, 0], rarity: 'common', owner: 'fatalist' },
  coinflip: { cost: [0, 0], rarity: 'common', owner: 'fatalist' },
  joker: { cost: [1, 1], rarity: 'uncommon', owner: 'fatalist' },
  verdict: { cost: [4, 3], rarity: 'uncommon', owner: 'stoic' },
  contemplation: { cost: [3, 2], rarity: 'uncommon', owner: 'stoic' },
  staredown: { cost: [2, 1], rarity: 'common', owner: 'stoic' },
  stigmata: { cost: [0, 0], rarity: 'common', owner: 'martyr' },
  retribution: { cost: [2, 1], rarity: 'uncommon', owner: 'martyr' },
};

export const CARD_VALUES = {
  stake: [12, 25],
  count: [2, 3],
  sweat: [2, 3],
  lastchance: [2, 3],
  tally: [0, 1],
  smoke: [3, 4],
  sip: [15, 25],
  laundry: [1, 2],
  bloodletting: [1, 2],
  plant: [1, 2],
  bravado: [2, 3],
  coinflip: [2, 3],
  joker: [2, 3],
  stigmata: [1, 2],
};

export const BLOODLETTING_NERVE = 2;

export const RARITY_WEIGHT = { common: 60, uncommon: 32, rare: 8 };
export const RARITY_PRICE = { common: 35, uncommon: 55, rare: 85 };

let uidCounter = 1;

export function makeCard(id, up = false) {
  return { uid: uidCounter++, id, up };
}

export function cardCost(card) {
  return CARDS[card.id].cost[card.up ? 1 : 0];
}

export function cardValue(card) {
  const v = CARD_VALUES[card.id];
  return v ? v[card.up ? 1 : 0] : null;
}

export function isPlayableType(card) {
  return CARDS[card.id].cost[0] !== null;
}

export function rewardPool(locked = [], character = null) {
  return Object.keys(CARDS).filter((id) => {
    const def = CARDS[id];
    if (def.rarity === 'curse' || locked.includes(id)) return false;
    return !def.owner || def.owner === character;
  });
}
