// Cherche une suite de coups gagnante, en connaissant toutes les cartes. Sert à choisir les donnes proposées, aux indices et au bouton « Terminer ».
// Recherche en profondeur, les meilleurs coups d'abord, sans repasser par une position déjà vue. Ne rien trouver ne prouve pas que la partie est perdue.
import { BASE, DRAW, WASTE, clone, fits, play, rank, red, suit, won } from './rules.js';

const key = S => S.cols.map(k => String.fromCharCode(48 + k.d, ...k.c.map(c => c + 60))).sort().join('|') + S.f.join() + (S.draw > 1 ? ':' + S.w : '') + String.fromCharCode(...S.t.map(c => c + 60));
/** Une carte que plus aucune colonne n'attend peut monter sans regret. */
const safe = (S, c) => { const r = rank(c), o = red(c) ? [0, 2] : [1, 3], s = red(c) ? [1, 3] : [0, 2]; return r < 2 || (o.every(i => S.f[i] >= r) || (o.every(i => S.f[i] >= r - 1) && s.every(i => S.f[i] >= r - 2))); };

/** Les coups utiles, du plus prometteur au moins : [note, tirages à faire avant, coup]. */
function options(S) {
  const out = [], top = S.cols.map(k => k.c[k.c.length - 1]);
  for (let i = 0; i < 7; i++) { const c = top[i]; if (c !== undefined && S.f[suit(c)] === rank(c)) { if (safe(S, c)) return [[99, 0, [i, BASE, 1]]]; const k = S.cols[i]; out.push([k.d && k.d === k.c.length - 1 ? 60 : 30, 0, [i, BASE, 1]]); } }
  const vide = S.cols.findIndex(k => !k.c.length);
  for (let i = 0; i < 7; i++) {
    const k = S.cols[i], n = k.c.length - k.d;
    for (let m = n; m > 0; m--) {
      const c = k.c[k.c.length - m], whole = m === n;
      if (whole && !k.d && rank(c) === 12) continue;
      const under = k.c[k.c.length - m - 1]; // une partie de colonne ne bouge que pour libérer une carte qui peut monter
      if (!whole && S.f[suit(under)] !== rank(under)) continue;
      for (let j = 0; j < 7; j++) if (j !== i && fits(S, c, j) && (S.cols[j].c.length || j === vide)) out.push([whole ? (k.d ? 50 + k.d : 20) : 25, 0, [i, j, m]]);
    }
  }
  // le talon : toutes les cartes qu'on peut atteindre en tirant
  const seen = new Set(); let w = S.w;
  for (let d = 0; S.t.length && !seen.has(w); d++) {
    seen.add(w);
    if (w) { const c = S.t[w - 1], r = rank(c);
      if (S.f[suit(c)] === r) { if (safe(S, c) && S.draw === 1) return [[99, d, [WASTE, BASE, 1]]]; out.push([45 - d / 10, d, [WASTE, BASE, 1]]); }
      for (let j = 0; j < 7; j++) if (fits(S, c, j) && (S.cols[j].c.length || j === vide)) out.push([(r === 12 ? 40 : 35) - d / 10, d, [WASTE, j, 1]]); }
    w = w >= S.t.length ? 0 : Math.min(S.t.length, w + S.draw);
  }
  // redescendre une carte d'une base, pour y poser une carte du dessous
  for (let s = 0; s < 4; s++) { const r = S.f[s] - 1; if (r > 1) for (let j = 0; j < 7; j++) if (S.cols[j].c.length && fits(S, s * 13 + r, j)) out.push([5, 0, [BASE + s, j, 1]]); }
  return out.sort((a, b) => b[0] - a[0]);
}

/** Une suite de coups qui gagne, ou null si `max` positions n'ont pas suffi. */
export function solve(S0, max = 20000) {
  const seen = new Set([key(S0)]), stack = [{ S: S0, o: options(S0), i: 0, m: null }]; let n = 0;
  if (won(S0)) return [];
  while (stack.length) {
    const t = stack[stack.length - 1];
    if (t.i >= t.o.length) { stack.pop(); continue; }
    const [, d, m] = t.o[t.i++], S = clone(t.S);
    for (let k = 0; k < d; k++) play(S, DRAW);
    play(S, m);
    const k = key(S); if (seen.has(k)) continue;
    seen.add(k); if (++n > max) return null;
    stack.push({ S, o: won(S) ? [] : options(S), i: 0, d, m });
    if (won(S)) return stack.slice(1).flatMap(x => [...Array(x.d).fill(DRAW), x.m]);
  }
  return null;
}
