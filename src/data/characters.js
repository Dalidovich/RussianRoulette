export const CHARACTERS = {
  regular: {
    hp: 6,
    coins: 25,
    cards: ['peek', 'peek', 'peek', 'spin', 'spin', 'aim', 'skip', 'stake'],
    look: { sleeve: 0x2a2a30, cuff: 0xd8d0c0, skin: 0xd8a888, hat: 0x3d3d3d, eyes: 0xffd27a },
  },
  medic: {
    hp: 6,
    coins: 20,
    cards: ['bandage', 'bandage', 'empathy', 'empathy', 'laundry', 'peek', 'peek', 'spin'],
    look: { sleeve: 0xcfc8b8, cuff: 0xffffff, skin: 0xe0b898, band: 0xb02020, hat: 0xe8e8e8, eyes: 0x80c0ff },
  },
  sharp: {
    hp: 5,
    coins: 40,
    cards: ['peek', 'peek', 'swap', 'swap', 'count', 'aim', 'skip', 'stake'],
    look: { sleeve: 0x3a1e40, cuff: 0xe8e0d0, skin: 0xd8b49a, link: 0xd4a32c, hat: 0x151515, eyes: 0x80ff9a },
  },
  desperado: {
    hp: 7,
    coins: 10,
    cards: ['aim', 'aim', 'peek', 'peek', 'spin', 'lastchance', 'smoke', 'heavy'],
    look: { sleeve: 0x6a4022, cuff: 0xb07850, skin: 0xb07850, hat: 0x5a3a1a, eyes: 0xff6040 },
  },
  gunsmith: {
    hp: 6,
    coins: 30,
    cards: ['peek', 'peek', 'load', 'eject', 'heavy', 'aim', 'spin', 'oil'],
    look: { sleeve: 0x4a4a3a, cuff: 0x3a2a1a, skin: 0x5a3a20, face: 0xc99b7a, hat: 0x2b2b22, eyes: 0xffb000 },
  },
  fatalist: {
    hp: 7,
    coins: 35,
    chaos: true,
    blind: true,
    cards: ['peek', 'peek', 'spin', 'aim', 'skip', 'stake', 'heft', 'coinflip'],
    look: { sleeve: 0x7a1a1a, cuff: 0xd4a32c, skin: 0xd8a888, link: 0x14100e, hat: 0x7a1a1a, eyes: 0xff40ff },
  },
  stoic: {
    hp: 6,
    coins: 30,
    nerve: 3,
    hoard: 3,
    cards: ['peek', 'peek', 'peek', 'spin', 'skip', 'stake', 'verdict', 'contemplation'],
    look: { sleeve: 0x4a5058, cuff: 0x2a2622, skin: 0xc8a080, link: 0x8a6a40, hat: 0x2e3238, eyes: 0x9ab8ff },
  },
  martyr: {
    hp: 5,
    coins: 25,
    vengeance: true,
    cards: ['peek', 'peek', 'peek', 'aim', 'aim', 'spin', 'skip', 'retribution'],
    look: { sleeve: 0x2a2420, cuff: 0x8a2020, skin: 0xd0b098, hat: 0x1e1a18, eyes: 0xff3030 },
  },
};

export const CHARACTER_ORDER = ['regular', 'medic', 'sharp', 'desperado', 'gunsmith', 'fatalist', 'stoic', 'martyr'];

export const VENGEANCE_HEAL_CHANCE = 0.5;

export function characterVengeance(id) {
  return !!CHARACTERS[id].vengeance;
}

export const BASE_NERVE = 3;

export function characterNerve(id) {
  return CHARACTERS[id].nerve ?? BASE_NERVE;
}

export function characterHoard(id) {
  return CHARACTERS[id].hoard ?? 0;
}

export const STARTER_SWAPS = [
  { unlock: 'card:double', character: 'gunsmith', out: 'spin', in: 'double' },
  { unlock: 'card:tally', character: 'sharp', out: 'stake', in: 'tally' },
  { unlock: 'card:plant', character: 'sharp', out: 'skip', in: 'plant' },
  { unlock: 'card:reload', character: 'desperado', out: 'spin', in: 'reload' },
  { unlock: 'card:bloodletting', character: 'medic', out: 'spin', in: 'bloodletting' },
  { unlock: 'card:joker', character: 'fatalist', out: 'stake', in: 'joker' },
];

export function swapsFor(unlockId) {
  return STARTER_SWAPS.filter((s) => s.unlock === unlockId);
}

export function starterCards(characterId, unlocked = []) {
  const cards = CHARACTERS[characterId].cards.slice();
  for (const s of STARTER_SWAPS) {
    if (s.character !== characterId || !unlocked.includes(s.unlock)) continue;
    const i = cards.indexOf(s.out);
    if (i >= 0) cards[i] = s.in;
  }
  return cards;
}
