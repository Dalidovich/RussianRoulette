const LANG_KEY = 'baraban.lang';

const LANGS = ['ru', 'en'];

let dict = {};
let current = null;

export async function loadLocale(lang) {
  const res = await fetch(`locale/${lang}.json`);
  dict = await res.json();
  current = lang;
  document.documentElement.lang = lang;
}

export function savedLang() {
  const stored = localStorage.getItem(LANG_KEY);
  if (LANGS.includes(stored)) return stored;
  return (navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export async function cycleLang() {
  const next = LANGS[(LANGS.indexOf(current) + 1) % LANGS.length];
  await loadLocale(next);
  localStorage.setItem(LANG_KEY, next);
  return next;
}

export function t(key, vars = {}) {
  const raw = dict[key];
  if (raw === undefined) return key;
  return raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
}

export function has(key) {
  return dict[key] !== undefined;
}
