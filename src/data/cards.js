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
};

export const STARTER_DECKS = {
  standard: { hp: 6, coins: 25, cards: ['peek', 'peek', 'peek', 'spin', 'spin', 'aim', 'skip', 'stake'] },
  sharp: { hp: 5, coins: 40, cards: ['peek', 'peek', 'swap', 'swap', 'count', 'aim', 'skip', 'stake'] },
  desperado: { hp: 7, coins: 10, cards: ['aim', 'aim', 'peek', 'peek', 'spin', 'lastchance', 'smoke', 'heavy'] },
};

export const STARTER_DECK = STARTER_DECKS.standard.cards;

export const CARD_VALUES = {
  stake: [12, 25],
  count: [2, 3],
  sweat: [2, 3],
  lastchance: [2, 3],
  tally: [0, 1],
  smoke: [3, 4],
};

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

export function rewardPool(locked = []) {
  return Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'curse' && !locked.includes(id));
}
