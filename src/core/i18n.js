let dict = {};

export async function loadLocale(lang) {
  const res = await fetch(`locale/${lang}.json`);
  dict = await res.json();
}

export function t(key, vars = {}) {
  const raw = dict[key];
  if (raw === undefined) return key;
  return raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
}

export function has(key) {
  return dict[key] !== undefined;
}
