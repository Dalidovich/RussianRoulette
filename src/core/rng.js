export function rand() {
  return Math.random();
}

export function randInt(n) {
  return Math.floor(Math.random() * n);
}

export function chance(p) {
  return Math.random() < p;
}

export function pick(arr) {
  return arr[randInt(arr.length)];
}

export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function weightedPick(entries) {
  const total = entries.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * total;
  for (const e of entries) {
    r -= e.weight;
    if (r <= 0) return e.value;
  }
  return entries[entries.length - 1].value;
}

export function sample(arr, n) {
  return shuffle(arr.slice()).slice(0, n);
}
