// Texas Hold'em : évaluation des mains et équité par tirages aléatoires. Aucune dépendance au DOM.
import { tr } from '../lang.js';

export const RANKS = '23456789TJQKA';
export const SUITS = ['s', 'h', 'd', 'c'];
export const SUIT_SYM = { s: '♠', h: '♥', d: '♦', c: '♣' };
// De la catégorie 0 à la catégorie 8 : carte haute, paire, double paire, brelan, quinte, couleur, full, carré, quinte flush.

export const fullDeck = () => SUITS.flatMap(s => Array.from({ length: 13 }, (_, r) => ({ r, s })));
export const cardKey = c => RANKS[c.r] + c.s;
export const parseCard = t => ({ r: RANKS.indexOf(t[0]), s: t[1] });
export const parseCards = t => (t ? t.split(' ').map(parseCard) : []);
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- Évaluation ---------- */
const SI = { s: 0, h: 1, d: 2, c: 3 }, cnt = new Uint8Array(13), sm = [0, 0, 0, 0];
const straight = m => { for (let hi = 12; hi >= 4; hi--) if (((m >> (hi - 4)) & 31) === 31) return hi; return (m & 0x100f) === 0x100f ? 3 : -1; };
/** Les n plus hauts rangs d'un masque, quatre bits par rang. */
const top = (m, n, v = 0) => { for (let r = 12; n > 0; r--) if (r < 0) { v <<= 4; n--; } else if (m >> r & 1) { v = v << 4 | r; n--; } return v; };

/**
 * Force de la meilleure main de 5 cartes parmi 1 à 7, sous forme d'un entier : la plus grande valeur gagne.
 * Bits 20 et plus : la catégorie (0 à 8, voir plus haut) ; puis cinq rangs de quatre bits pour départager.
 */
export function score(cards) {
  cnt.fill(0); sm[0] = sm[1] = sm[2] = sm[3] = 0;
  let all = 0;
  for (const c of cards) { cnt[c.r]++; sm[SI[c.s]] |= 1 << c.r; all |= 1 << c.r; }
  let fl = 0;
  for (let i = 0; i < 4; i++) { let x = sm[i], n = 0; while (x) { x &= x - 1; n++; } if (n >= 5) fl = sm[i]; }
  if (fl) { const h = straight(fl); if (h >= 0) return 8 << 20 | h << 16; }
  let q = -1, t = -1, t2 = -1, p = -1, p2 = -1;
  for (let r = 12; r >= 0; r--) {
    const n = cnt[r];
    if (n === 4 && q < 0) q = r; else if (n === 3) t < 0 ? t = r : t2 < 0 && (t2 = r); else if (n === 2) p < 0 ? p = r : p2 < 0 && (p2 = r);
  }
  if (q >= 0) return 7 << 20 | q << 16 | top(all & ~(1 << q), 1) << 12;
  if (t >= 0 && (t2 >= 0 || p >= 0)) return 6 << 20 | t << 16 | Math.max(t2, p) << 12;
  if (fl) return 5 << 20 | top(fl, 5);
  const s = straight(all);
  if (s >= 0) return 4 << 20 | s << 16;
  if (t >= 0) return 3 << 20 | t << 16 | top(all & ~(1 << t), 2) << 8;
  if (p2 >= 0) return 2 << 20 | p << 16 | p2 << 12 | top(all & ~(1 << p) & ~(1 << p2), 1) << 8;
  if (p >= 0) return 1 << 20 | p << 16 | top(all & ~(1 << p), 3) << 4;
  return top(all, 5);
}
export const catOf = v => v >> 20;

/** Les cinq cartes qui forment la meilleure main. */
export function bestFive(cards) {
  const want = score(cards), pick = [];
  const rec = start => {
    if (pick.length === 5) return score(pick) === want;
    for (let i = start; i < cards.length; i++) { pick.push(cards[i]); if (rec(i + 1)) return true; pick.pop(); }
    return false;
  };
  rec(0);
  return pick;
}

const ONE = tr(['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'], ['deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'valet', 'dame', 'roi', 'as']);
const cap = t => t[0].toUpperCase() + t.slice(1), PLUR = r => ONE[r] + (r === 4 ? 'es' : 's');
const PL = r => (r < 9 ? ONE[r] : r === 12 ? 'as' : ONE[r] + 's');
const de = r => (r === 12 ? 'd’as' : `de ${PL(r)}`), au = r => (r === 12 ? 'à l’as' : r === 10 ? 'à la dame' : `au ${ONE[r]}`);
/** « Pair of kings », « Full house, aces over tens » ; « Paire de rois », « Full aux as par les dix ». */
export const handText = v => tr(english, french)(v >> 20, v >> 16 & 15, v >> 12 & 15);
const english = (c, a, b) => [`${cap(ONE[a])} high`, `Pair of ${PLUR(a)}`, `Two pair, ${PLUR(a)} and ${PLUR(b)}`, `Three of a kind, ${PLUR(a)}`, `Straight, ${ONE[a]} high`, `Flush, ${ONE[a]} high`,
  `Full house, ${PLUR(a)} over ${PLUR(b)}`, `Four of a kind, ${PLUR(a)}`, a === 12 ? 'Royal flush' : `Straight flush, ${ONE[a]} high`][c];
const french = (c, a, b) => [`Hauteur ${ONE[a]}`, `Paire ${de(a)}`, `Double paire, ${PL(a)} et ${PL(b)}`, `Brelan ${de(a)}`, `Quinte ${au(a)}`, `Couleur ${au(a)}`,
  `Full aux ${PL(a)} par les ${PL(b)}`, `Carré ${de(a)}`, a === 12 ? 'Quinte flush royale' : `Quinte flush ${au(a)}`][c];

/* ---------- Équité ---------- */
/** Équité de `hero` contre `opps` mains aléatoires, avec un board de 0 à 5 cartes. */
export function equity(hero, board, opps, iters = 6000) {
  const used = new Set([...hero, ...board].map(cardKey)), pool = fullDeck().filter(c => !used.has(cardKey(c)));
  const miss = 5 - board.length, need = miss + opps * 2, h7 = hero.concat(board), o7 = [null, null, ...board];
  let win = 0, tie = 0;
  for (let i = 0; i < iters; i++) {
    for (let k = 0; k < need; k++) { const j = k + Math.floor(Math.random() * (pool.length - k)), x = pool[k]; pool[k] = pool[j]; pool[j] = x; }
    for (let k = 0; k < miss; k++) h7[2 + board.length + k] = o7[2 + board.length + k] = pool[k];
    const hv = score(h7);
    let state = 2; // 2 gagné, 1 partagé, 0 perdu
    for (let o = 0; o < opps && state; o++) {
      o7[0] = pool[miss + o * 2]; o7[1] = pool[miss + o * 2 + 1];
      const v = score(o7);
      if (v > hv) state = 0; else if (v === hv) state = 1;
    }
    if (state === 2) win++; else if (state === 1) tie++;
  }
  return { win: win / iters, tie: tie / iters, equity: (win + tie / 2) / iters };
}
/** Équité de `hero` contre une main adverse connue. */
export function equityVs(hero, villain, board, iters = 4000) {
  const used = new Set([...hero, ...villain, ...board].map(cardKey)), pool = fullDeck().filter(c => !used.has(cardKey(c))), need = 5 - board.length;
  let win = 0, tie = 0;
  for (let i = 0; i < iters; i++) {
    for (let k = 0; k < need; k++) { const j = k + Math.floor(Math.random() * (pool.length - k)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    const full = board.concat(pool.slice(0, need)), c = score(hero.concat(full)) - score(villain.concat(full));
    if (c > 0) win++; else if (c === 0) tie++;
  }
  return { win: win / iters, tie: tie / iters, lose: 1 - (win + tie) / iters, equity: (win + tie / 2) / iters };
}

/* ---------- Mains de départ ---------- */
/** « AKs », « QQ », « T9o » */
export function handLabel(a, b) {
  const [hi, lo] = a.r >= b.r ? [a, b] : [b, a];
  return RANKS[hi.r] + RANKS[lo.r] + (hi.r === lo.r ? '' : hi.s === lo.s ? 's' : 'o');
}
