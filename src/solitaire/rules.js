// Le solitaire (Klondike) : les règles, sans affichage.
// Une carte est un nombre : enseigne × 13 + rang, l'as valant 0 et le roi 12. Enseignes : pique, cœur, trèfle, carreau.
// État : cols [{ c: cartes de bas en haut, d: combien sont cachées }], f: hauteur des quatre bases, t: talon, w: combien de cartes du talon sont retournées (la dernière est jouable), draw: 1 ou 3.
// Une partie est un numéro de donne et la liste des coups : annuler, c'est rejouer sans le dernier.
export const SUITS = 'shcd';
export const suit = c => c / 13 | 0, rank = c => c % 13, red = c => suit(c) & 1;
/** Coups : DRAW, ou [de, vers, nombre]. 0 à 6 : colonnes, WASTE : talon, BASE : bases (de BASE à BASE + 3 au départ). */
export const DRAW = [-1], WASTE = 7, BASE = 8;

export function deal(n, draw = 1) {
  let a = n * 7919 + 13 | 0; // mulberry32 : un numéro donne toujours la même partie
  const rnd = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const p = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  let k = 0;
  return { cols: Array.from({ length: 7 }, (_, i) => ({ c: p.slice(k, k += i + 1), d: i })), f: [0, 0, 0, 0], t: p.slice(k), w: 0, draw };
}
export const clone = S => ({ cols: S.cols.map(x => ({ c: x.c.slice(), d: x.d })), f: S.f.slice(), t: S.t.slice(), w: S.w, draw: S.draw });
export const won = S => S.f[0] + S.f[1] + S.f[2] + S.f[3] === 52;

/** La carte peut-elle aller sur cette colonne ? Un roi sur une place vide, sinon une carte de l'autre couleur, un rang au-dessus. */
export const fits = (S, card, i) => { const c = S.cols[i].c; if (!c.length) return rank(card) === 12; const top = c[c.length - 1]; return rank(top) === rank(card) + 1 && red(top) !== red(card); };
/** Les cartes que déplacerait ce coup. */
export function cards(S, [from, , n = 1]) {
  if (from < 0) return [];
  if (from < 7) return S.cols[from].c.slice(-n);
  if (from === WASTE) return S.w ? [S.t[S.w - 1]] : [];
  return S.f[from - BASE] ? [(from - BASE) * 13 + S.f[from - BASE] - 1] : [];
}
export function legal(S, m) {
  if (m[0] < 0) return S.t.length > 0;
  const [from, to, n = 1] = m; if (from === to || to === WASTE) return false;
  if (from < 7 && (n < 1 || n > S.cols[from].c.length - S.cols[from].d)) return false;
  const x = cards(S, m); if (!x.length) return false;
  if (to >= BASE) return from < BASE && x.length === 1 && S.f[suit(x[0])] === rank(x[0]);
  return fits(S, x[0], to);
}
/** Joue le coup. Renvoie la carte retournée au passage, ou -1. */
export function play(S, m) {
  if (m[0] < 0) { S.w = S.w >= S.t.length ? 0 : Math.min(S.t.length, S.w + S.draw); return -1; }
  const [from, to] = m, x = cards(S, m); let up = -1;
  if (from < 7) { const k = S.cols[from]; k.c.length -= x.length; if (k.d && k.d === k.c.length) up = k.c[--k.d]; } else if (from === WASTE) S.t.splice(--S.w, 1); else S.f[from - BASE]--;
  if (to >= BASE) S.f[suit(x[0])]++; else S.cols[to].c.push(...x);
  return up;
}
export function replay(n, draw, moves) { const S = deal(n, draw); for (const m of moves) play(S, m); return S; }

/** Où va une carte qu'on touche : sa base d'abord, puis une colonne, un roi sur une place vide en dernier. null si elle ne peut aller nulle part. */
export function target(S, from, n = 1) {
  if (legal(S, [from, BASE, n])) return [from, BASE, n];
  const x = cards(S, [from, 0, n])[0], cols = [0, 1, 2, 3, 4, 5, 6].filter(i => legal(S, [from, i, n]));
  if (x !== undefined && rank(x) === 12 && from < 7 && S.cols[from].c.length === n) return null; // un roi déjà seul dans sa colonne
  return cols.length ? [from, cols[0], n] : null;
}
