// Hasard reproductible : une même graine donne la même partie (défi du jour, tests, reprise).
export function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

// L'état du générateur vit dans run.rng[flux] : la partie entière reste sérialisable en JSON.
// Des flux séparés évitent qu'un achat en boutique change les cartes tirées ensuite.
export function next(run, stream = 'jeu') {
  if (run.rng[stream] === undefined) run.rng[stream] = hashSeed(run.seed + ':' + stream);
  let a = (run.rng[stream] = (run.rng[stream] + 0x6d2b79f5) | 0);
  a = Math.imul(a ^ (a >>> 15), 1 | a);
  a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}
export const int = (run, n, stream) => Math.floor(next(run, stream) * n);
export const pick = (run, arr, stream) => arr[int(run, arr.length, stream)];
export function shuffle(run, arr, stream) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(run, i + 1, stream);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function pickWeighted(run, items, weight, stream) {
  const total = items.reduce((s, x) => s + weight(x), 0);
  let r = next(run, stream) * total;
  for (const x of items) if ((r -= weight(x)) <= 0) return x;
  return items[items.length - 1];
}

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomSeed() {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
  return s;
}
