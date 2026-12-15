const PALETTE = {
  k: '#14100e', w: '#efe6d2', r: '#c42a2a', g: '#d4a32c', y: '#f2d45c', s: '#8a919c',
  b: '#7a4a24', G: '#3e8a4a', B: '#4a7ac4', p: '#e0b090',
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

export function iconImg(name, size = 32, cls = 'px-icon') {
  const img = document.createElement('img');
  img.src = iconUrl(name);
  img.className = cls;
  img.width = size;
  img.height = size;
  img.draggable = false;
  return img;
}
