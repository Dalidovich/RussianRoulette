const PALETTE = {
  k: '#14100e', w: '#efe6d2', r: '#c42a2a', g: '#d4a32c', y: '#f2d45c', s: '#8a919c',
  b: '#7a4a24', G: '#3e8a4a', B: '#4a7ac4', p: '#e0b090',
  P: '#9a4ac4', L: '#7ad04a', W: '#d8e8ff', o: '#e07a2a', n: '#3a2414', d: '#5a5a66',
};

const ICONS = {
  peek: ['........', '..wwww..', '.wwkkww.', 'wwkBBkww', 'wwkBBkww', '.wwkkww.', '..wwww..', '........'],
  spin: ['..ssss..', '.s.kk.s.', 's.k..k.s', 'sk.ss.ks', 'sk.ss.ks', 's.k..k.s', '.s.kk.s.', '..ssss..'],
  skip: ['........', '...y....', '...yy...', 'yyyyyy..', 'yyyyyyy.', 'yyyyyy..', '...yy...', '...y....'],
  stake: ['..gggg..', '.gyyyyg.', 'gyyggyyg', 'gygyygyg', 'gygyygyg', 'gyyggyyg', '.gyyyyg.', '..gggg..'],
  count: ['s.......', 'srr.rr..', 's.......', 's.rrr.r.', 's.......', 'srrr.r..', 's.......', 'ssssssss'],
  swap: ['.y......', 'yyyyyyy.', '.y......', '........', '......B.', '.BBBBBBB', '......B.', '........'],
  sweat: ['...B....', '...B....', '..BBB...', '..BwB...', '.BBwBB..', '.BBBBB..', '..BBB...', '........'],
  aim: ['...rr...', '...rr...', '........', 'rr.rr.rr', 'rr.rr.rr', '........', '...rr...', '...rr...'],
  load: ['...gg...', '..gggg..', '..gggg..', '..bbbb..', '..bbbb..', '..bbbb..', '..bbbb..', '..kkkk..'],
  intimidate: ['.wwwwww.', 'wwwwwwww', 'wkkwwkkw', 'wkkwwkkw', 'wwwkkwww', '.wwwwww.', '.w.ww.w.', '........'],
  bluff: ['........', '.pppppp.', 'pkkppkkp', 'pppppppp', 'pkppppkp', 'ppkkkkpp', '.pppppp.', '........'],
  vest: ['ssssssss', 'sBBBBBBs', 'sBwBBBBs', 'sBBBBBBs', '.sBBBBs.', '.sBBBBs.', '..sBBs..', '...ss...'],
  heavy: ['...rr...', '..rrrr..', '.rrrrrr.', '.gggggg.', '.gggggg.', '.gggggg.', '.gggggg.', '.kkkkkk.'],
  double: ['.g...g..', 'ggg.ggg.', 'ggg.ggg.', 'bbb.bbb.', 'bbb.bbb.', 'bbb.bbb.', 'kkk.kkk.', '........'],
  eject: ['.....y..', '....yyy.', '.....y..', '.gg..y..', 'gggg....', 'bbbb....', 'bbbb....', 'kkkk....'],
  bandage: ['.wwwwww.', 'wwwrrwww', 'wwwrrwww', 'wrrrrrrw', 'wrrrrrrw', 'wwwrrwww', 'wwwrrwww', '.wwwwww.'],
  pass: ['r......r', '.r....r.', '..r..r..', '...rr...', '...rr...', '..r..r..', '.r....r.', 'r......r'],
  lastchance: ['.rr..rr.', 'rrrrrrrr', 'rrrrkrrr', 'rrrkrrrr', '.rrrkrr.', '..rkrr..', '...rr...', '........'],
  tremor: ['........', 'p.p.p.p.', '.p.p.p.p', 'pppppppp', 'pppppppp', '.pppppp.', '..pppp..', '........'],

  abacus: ['s.......', 'srr.rr..', 's.......', 's.rrr.r.', 's.......', 'srrr.r..', 's.......', 'ssssssss'],
  cross: ['...gg...', '...gg...', '.gggggg.', '.gggggg.', '...gg...', '...gg...', '...gg...', '...gg...'],
  tooth: ['.wwwwww.', 'wwwwwwww', 'wwggwwww', 'wggggwww', 'wwggwwww', '.ww..ww.', '.ww..ww.', '.w....w.'],
  flask: ['...ss...', '...ss...', '..ssss..', '.ssssss.', '.sbbbbs.', '.sbbbbs.', '.sbbbbs.', '..ssss..'],
  shell: ['...gg...', '..g..g..', '..g..g..', '..gggg..', '..gggg..', '..gggg..', '..gggg..', '..gggg..'],
  dice: ['wwwwwwww', 'wkwwwwww', 'wwwwwwww', 'wwwkwwww', 'wwwwwwww', 'wwwwwwkw', 'wwwwwwww', '........'],
  lighter: ['....y...', '...yry..', '...yry..', '..ssss..', '..sBBs..', '..sBBs..', '..sBBs..', '..ssss..'],
  foot: ['..ww....', '.wwww...', '.wwww...', '..www...', '..www...', '..www...', '..ggg...', '..ggg...'],
  pin: ['......bb', '.....bb.', '....bb..', '...bb...', '..bb....', '.bb.....', 'bb......', 'b.......'],
  mirror: ['..ssss..', '.sBBBBs.', 'sBwBBBBs', 'sBBwBBBs', 'sBBBBBBs', '.sBBBBs.', '..ssss..', '...ss...'],
  drum: ['..ssss..', '.s.kk.s.', 's.k..k.s', 'sk.ss.ks', 'sk.ss.ks', 's.k..k.s', '.s.kk.s.', '..ssss..'],
  rosary: ['.b.b.b..', 'b.....b.', '.......b', 'b.......', '.b.....b', '..b.b.b.', '....g...', '...ggg..'],
  ear: ['..pppp..', '.pp..pp.', '.p.pp.p.', '.p.p..p.', '...p.pp.', '..pp.p..', '.pp.pp..', '..ppp...'],
  glove: ['.b.b.b..', '.b.b.b..', '.bbbbbb.', '.bbbbbbb', '.bbbbbb.', '.bbbbb..', '..bbbb..', '..bbbb..'],
  sleeve: ['kkkk....', 'kwwwk...', 'kwrwk...', 'kwwwk...', 'kkkkkBBB', '....BBBB', '....BBBB', '.....BBB'],
  silver: ['...ww...', '..wwww..', '..wwww..', '..ssss..', '..ssss..', '..ssss..', '..ssss..', '..kkkk..'],

  reload: ['gg.g..g.', '.g..g..g', '........', '..ssss..', '.s.kk.s.', 's.k..k.s', '.s.kk.s.', '..ssss..'],
  tally: ['G.G.G.G.', 'G.G.G.G.', 'G.G.G.G.', 'GGGGGGGG', 'G.G.G.G.', '........', '.BBBBBB.', '..BBBB..'],
  smoke: ['..d..d..', '.d..d...', '..d..d..', '........', '........', 'wwwwwwro', 'wwwwwwro', '........'],
  shiver: ['........', 'p..p..p.', '.p..p..p', 'pppppppp', 'pppppppp', '.pppppp.', '........', '........'],
  watch: ['...gg...', '..gwwg..', '.gwkwwg.', 'gwwkwwwg', 'gwwkkkwg', 'gwwwwwwg', '.gwwwwg.', '..gggg..'],
  photo: ['bbbbbbbb', 'bwwwwwwb', 'bwpwwpwb', 'bwpwwpwb', 'bwBBwBBw', 'bwBBwBBb', 'bwwwwwwb', 'bbbbbbbb'],
  cat: ['k.....k.', 'kk...kk.', 'kkkkkkk.', 'kykkkyk.', 'kkkkkkk.', '.kkkkk..', '..kkk..k', '..kkkkk.'],
  scar: ['pppppppp', 'pprppppp', 'ppprpppp', 'pppprrpp', 'pppppprp', 'pppppppr', 'pppppppp', 'pppppppp'],
  string: ['b.......', '.b......', '..b.....', '...rrrr.', '...rwwr.', '...rwwr.', '...rrrr.', '........'],
  b_normal: ['...gg...', '..gggg..', '..gggg..', '..bbbb..', '..bbbb..', '..bbbb..', '..bbbb..', '..kkkk..'],
  b_silver: ['...WW...', '..WWWW..', '..WWWW..', '..ssss..', '..ssss..', '..ssss..', '..ssss..', '..kkkk..'],
  b_blank: ['........', '........', '..wwww..', '..dddd..', '..dddd..', '..dddd..', '..dddd..', '..kkkk..'],
  b_poison: ['...LL...', '..LLLL..', '..LLLL..', '..GGGG..', '..GGGG..', '..GGGG..', '..GGGG..', '..kkkk..'],
  b_cursed: ['...PP...', '..PPPP..', '..PkkP..', '..PPPP..', '..nnnn..', '..nnnn..', '..nnnn..', '..kkkk..'],
  redeal: ['wwww....', 'wkkw....', 'wkwwwww.', 'wkwkkkw.', 'wwwkrkw.', '..wkkkw.', '..wwwww.', '........'],
  sip: ['...ss...', '...ss...', '..GGGG..', '.GGGGGG.', '.GwwwwG.', '.GGGGGG.', '.GGGGGG.', '..GGGG..'],
  empathy: ['.rr.pp..', 'rrrrpppp', 'rrrrpppp', '.rrrppp.', '..rrpp..', '...rp...', '........', '........'],
  laundry: ['..wwww..', '.w....w.', 'ssBBBBss', 'sBBwwBBs', 'sBBBBBBs', '.sBBBBs.', '.ssssss.', '........'],
  bloodletting: ['...r....', '...r....', '..rrr...', '..rrr...', '.rrrrr..', '.rrwrr..', '..rrr...', '........'],
  rig: ['g.......', 'gg...y..', 'gg..yyy.', 'bb...y..', 'bb...y..', 'kk.yyy..', '....y...', '........'],
  plant: ['.wwwww..', '.wpppw..', '.wpwpw..', '.wpppw..', '.wwwww..', '...y....', '..yyy...', '...y....'],
  bravado: ['...o....', '..oo....', '..oyo...', '.oyyo...', '.oyyyo..', 'oyyyyyo.', 'oyyryyo.', '.ooooo..'],
  hipshot: ['........', 'sssssss.', 'sssssss.', '.bbs....', '.bb.....', '.bb.....', '........', '........'],
  handload: ['...WW...', '..WWWW..', '..WWWW..', '..ssss..', '..ssss..', '..ssss..', '.bbbbbb.', '.bbbbbb.'],
  oil: ['......s.', '.....s..', '.sssss..', 'sGGGGGs.', 'sGGGGGs.', 'sGGGGGs.', 'sssssss.', '........'],
  heft: ['...gg...', 'gggggggg', 'g..gg..g', 'g..gg..g', 'gg.gg.gg', 'gg.gg.gg', '...gg...', '.gggggg.'],
  coinflip: ['..gggg..', '.gyyyyg.', 'gyykkyyg', 'gykyykyg', 'gykyykyg', 'gyykkyyg', '.gyyyyg.', '..gggg..'],
  joker: ['r..P..G.', 'rr.PP.GG', '.rrPPGG.', '..rPPG..', '.wwwwww.', '.wkwwkw.', '.wwrrww.', '..wwww..'],
  twoface: ['..ggdd..', '.gyydkd.', 'gyyydkkd', 'gyyydkkd', 'gyyydkkd', 'gyyydkkd', '.gyydkd.', '..ggdd..'],
  jackpot: ['gggggggg', 'gwwwwwwg', 'grrwrrwg', 'gwrwwrwg', 'gwrwwrwg', 'gwwwwwwg', 'gggggggg', '..g..g..'],
  tarot: ['.wwwwww.', '.wPPPPw.', '.wPyyPw.', '.wyyyyw.', '.wPyyPw.', '.wPPPPw.', '.wwwwww.', '........'],
  wheel: ['..rrrr..', '.rwkkwr.', 'rkwrrwkr', 'rkrggrkr', 'rkrggrkr', 'rkwrrwkr', '.rwkkwr.', '..rrrr..'],
  stray: ['......y.', '.....y..', 'gg..y...', 'ggby....', 'ggbbb...', 'kk......', '........', '........'],
  verdict: ['rr....rr', 'r..rr..r', '..rrrr..', '.rrkkrr.', '.rrkkrr.', '..rrrr..', 'r..rr..r', 'rr....rr'],
  contemplation: ['........', '.PPPPPP.', 'PwwwwwwP', 'wwBBBBww', 'wwBkkBww', 'PwwwwwwP', '.PPPPPP.', '........'],
  staredown: ['........', 'rr....rr', '.rr..rr.', '........', 'www..www', 'wkw..wkw', 'www..www', '........'],
  retribution: ['...r....', '..rr...r', '.rror.rr', '.royorr.', 'rroyyorr', 'rroyyorr', '.rroorr.', '..rrrr..'],
  stigmata: ['..pppp..', '.pppppp.', 'pppppppp', 'ppprrppp', 'pprrrrpp', 'ppprrppp', '.pp.r.p.', '....r...'],
  hourglass: ['gggggggg', '.wyyyyw.', '..wyyw..', '...yw...', '...wy...', '..w..w..', '.wyyyyw.', 'gggggggg'],
  piggy: ['...gg...', '..pppp..', '.pppppp.', 'pkppppp.', 'ppppppww', '.pppppp.', '.pp..pp.', '........'],
  pokerface: ['.wwwwww.', 'wwwwwwww', 'wkkwwkkw', 'wwwwwwww', 'wwwwwwww', 'wkkkkkkw', 'wwwwwwww', '.wwwwww.'],
  pockets: ['..wwww..', '..wrrw..', 'bbwwwwbb', 'bbbbbbbb', 'bnbbbbnb', 'bbbbbbbb', '.bbbbbb.', '..bbbb..'],
  pipe: ['.....s..', '......s.', '.....s..', '....bbb.', '....bbb.', 'b...bbb.', '.bbbbb..', '........'],
  chip: ['..rrrr..', '.rwrrwr.', 'rrrwwrrr', 'rwwrrwwr', 'rwwrrwwr', 'rrrwwrrr', '.rwrrwr.', '..rrrr..'],
  book: ['.nnnnnn.', 'nbbbbbbn', 'nbggggbn', 'nbgrrgbn', 'nbggggbn', 'nbbbbbbn', 'nbbbbbbn', '.nnnnnnw'],
  crown: ['........', 'g..g..g.', 'gg.gg.gg', 'gggggggg', 'gyggrggg', 'gggggggg', '........', '........'],
  question: ['..wwww..', '.ww..ww.', '.....ww.', '....ww..', '...ww...', '...ww...', '........', '...ww...'],
  glass: ['.wwwwww.', '.wyyyyw.', '..wyyw..', '...ww...', '...ww...', '...ww...', '..wwww..', '........'],
  heart: ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  heartEmpty: ['.kk.kk.', 'k..k..k', 'k.....k', '.k...k.', '..k.k..', '...k...'],
  nerve: ['...B...', '..BBB..', '.BBwBB.', 'BBBBBBB', '.BBBBB.', '..BBB..', '...B...'],
  nerveEmpty: ['...k...', '..k.k..', '.k...k.', 'k.....k', '.k...k.', '..k.k..', '...k...'],
  coin: ['.gggg.', 'gyyyyg', 'gyggyg', 'gyggyg', 'gyyyyg', '.gggg.'],
};

const cache = new Map();

export function iconUrl(name) {
  if (cache.has(name)) return cache.get(name);
  const rows = ICONS[name] || ICONS.question;
  const h = rows.length;
  const w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch === '.' || !PALETTE[ch]) continue;
      ctx.fillStyle = PALETTE[ch];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const url = c.toDataURL();
  cache.set(name, url);
  return url;
}

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

export function enemyPortraitUrl(id, look) {
  const key = `enemy:${id}`;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hex(look.skin);
  ctx.fillRect(1, 2, 6, 5);
  ctx.fillStyle = hex(look.hat === 'none' ? look.skin : look.hatColor);
  if (look.hat === 'ears') {
    ctx.fillRect(1, 1, 2, 2);
    ctx.fillRect(5, 1, 2, 2);
  } else if (look.hat !== 'none') {
    ctx.fillRect(1, 0, 6, 2);
  }
  ctx.fillStyle = hex(look.eyes);
  ctx.fillRect(2, 4, 1, 1);
  ctx.fillRect(5, 4, 1, 1);
  ctx.fillStyle = hex(look.body);
  ctx.fillRect(0, 7, 8, 1);
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}

export function enemyPortrait(id, look, size = 32) {
  const img = document.createElement('img');
  img.src = enemyPortraitUrl(id, look);
  img.className = 'px-icon';
  img.width = size;
  img.height = size;
  img.draggable = false;
  return img;
}

export function characterPortrait(id, look, size = 32) {
  const face = { skin: look.face ?? look.skin, hat: 'cap', hatColor: look.hat, eyes: look.eyes, body: look.sleeve };
  return enemyPortrait(`char_${id}_${look.sleeve.toString(16)}`, face, size);
}

export function iconImg(name, size = 32, cls = 'px-icon') {
  const img = document.createElement('img');
  img.src = iconUrl(name);
  img.className = cls;
  img.width = size;
  img.height = size;
  img.draggable = false;
  return img;
}
