// Ce que les pros font de chaque main : fréquences avant le flop, modèle de décision après.
// Les nombres (data.js) viennent des 10 000 mains publiées de Pluribus ; scripts/entrainer-bots.mjs les recalcule.
import { SUITS, score } from './engine.js';

export const CARDS = Array.from({ length: 52 }, (_, i) => ({ r: i >> 2, s: SUITS[i & 3] }));
export const idOf = c => c.r * 4 + SUITS.indexOf(c.s);
/** Les 1 326 mains de départ, en deux tableaux de numéros de cartes (A > B). */
export const N = 1326, A = new Uint8Array(N), B = new Uint8Array(N), CLASS = new Uint8Array(N);
export const comboOf = (a, b) => (a > b ? a * (a - 1) / 2 + b : b * (b - 1) / 2 + a);
/** Case de la grille 13 × 13 : assorties au-dessus de la diagonale, dépareillées en dessous. */
export const classOf = (a, b) => { const [h, l] = a > b ? [a, b] : [b, a], hi = h >> 2, lo = l >> 2; return (h & 3) === (l & 3) ? hi * 13 + lo : lo * 13 + hi; };
for (let a = 1; a < 52; a++) for (let b = 0; b < a; b++) { const i = comboOf(a, b); A[i] = a; B[i] = b; CLASS[i] = classOf(a, b); }

/* ---------- Situations avant le flop ---------- */
export const SITS = ['oUTG', 'oMP', 'oCO', 'oBTN', 'oSB', 'BBvE', 'BBvCO', 'BBvBTN', 'BBvSB', 'SBvE', 'SBvCO', 'SBvBTN', 'SBvBB', 'IPvE', 'BTNvE', 'BTNvCO', '3bO', '3bX', '4b'];
/** pos : la place du joueur ; open : celle du premier relanceur ; mine : c'est lui qui avait ouvert. */
export function sitOf(pos, raises, open, mine) {
  if (!raises) return pos === 'BB' ? 'oSB' : 'o' + pos;
  if (raises >= 3) return '4b';
  if (raises === 2) return mine ? '3bO' : '3bX';
  const o = open === 'UTG' || open === 'MP' ? 'E' : open;
  if (pos === 'BB') return 'BBv' + (o === 'BB' ? 'SB' : o);
  if (pos === 'SB') return 'SBv' + o;
  if (pos === 'BTN') return 'BTNv' + (o === 'E' ? 'E' : 'CO');
  return 'IPvE';
}

/* ---------- Force d'une main sur un board ---------- */
const straightIn = m => { for (let i = 0; i < 9; i++) if ((m >> i & 31) === 31) return true; return (m & 0x100f) === 0x100f; };
/**
 * Pour chacune des 1 326 mains : pct (part des mains battues, de 0 à 1 ; −1 si une carte est déjà sortie),
 * fd (tirage couleur) et sd (tirage quinte : 1 ventral, 2 par les deux bouts).
 */
export function boardInfo(board) {
  const used = new Uint8Array(52), pct = new Float32Array(N).fill(-1), fd = new Uint8Array(N), sd = new Uint8Array(N), val = new Int32Array(N);
  let bm = 0; const suits = [0, 0, 0, 0], ranks = new Uint8Array(13);
  for (const c of board) { const i = idOf(c); used[i] = 1; bm |= 1 << c.r; suits[i & 3]++; ranks[c.r]++; }
  const h7 = [null, null, ...board], ok = [], late = board.length === 5;
  for (let i = 0; i < N; i++) if (!used[A[i]] && !used[B[i]]) { h7[0] = CARDS[A[i]]; h7[1] = CARDS[B[i]]; val[i] = score(h7); ok.push(i); }
  ok.sort((x, y) => val[x] - val[y]);
  for (let i = 0; i < ok.length;) { let j = i; while (j < ok.length && val[ok[j]] === val[ok[i]]) j++; const p = (i + j) / 2 / ok.length; for (; i < j; i++) pct[ok[i]] = p; }
  if (!late) {
    const memo = new Int8Array(169).fill(-1);
    for (const i of ok) {
      const ra = A[i] >> 2, rb = B[i] >> 2, sa = A[i] & 3, sb = B[i] & 3, k = ra * 13 + rb;
      if (val[i] >> 20 < 5) fd[i] = +(suits[sa] + 1 + (sa === sb) === 4 || suits[sb] + 1 + (sa === sb) === 4);
      if (memo[k] < 0) { const m = bm | 1 << ra | 1 << rb; let n = 0; if (!straightIn(m)) for (let r = 0; r < 13; r++) if (!(m >> r & 1) && straightIn(m | 1 << r) && !straightIn(bm | 1 << r)) n++; memo[k] = Math.min(2, n); }
      sd[i] = memo[k];
    }
  }
  const top = Math.max(...suits);
  return { pct, fd, sd, val, mono: +(top >= 3), pair: +(Math.max(...ranks) >= 2), high: +(bm >= 1 << 10) };
}

/* ---------- Décision après le flop ---------- */
export const HINGES = [0.35, 0.55, 0.7, 0.82, 0.9, 0.96];
/** x : { size (mise à payer / pot), ip (parle en dernier), init (a relancé en dernier), opps, spr }. */
export function features(info, i, x, out = []) {
  const p = info.pct[i], l = info.fd[i], s = info.sd[i];
  let n = 0;
  out[n++] = 1; out[n++] = p; for (const h of HINGES) out[n++] = p > h ? (p - h) * 4 : 0;
  out[n++] = l; out[n++] = +(s === 2); out[n++] = +(s === 1); out[n++] = l && s ? 1 : 0;
  const z = Math.min(2, x.size), sp = Math.min(3, Math.log1p(x.spr));
  out[n++] = z; out[n++] = z * p; out[n++] = z * (l || s === 2 ? 1 : 0);
  out[n++] = x.ip; out[n++] = x.ip * p; out[n++] = x.init; out[n++] = x.init * p; out[n++] = x.init * (l || s ? 1 : 0);
  out[n++] = x.opps - 1; out[n++] = (x.opps - 1) * p; out[n++] = sp; out[n++] = sp * p;
  out[n++] = info.mono; out[n++] = info.mono * p; out[n++] = info.pair; out[n++] = info.pair * p; out[n++] = info.high;
  return out;
}
export const NF = 29;
/** Contextes : street (flop, turn, river) × premier à miser ou face à une mise. */
export const ctxOf = (street, facing) => ({ flop: 0, turn: 1, river: 2 }[street] * 2 + +!!facing);
/** Trois probabilités : [checker, miser moins d'un demi-pot, miser plus], ou [se coucher, suivre, relancer]. */
export function softmax(w, f, bias) {
  let a = bias ? bias[0] : 0, b = bias ? bias[1] : 0;
  for (let k = 0; k < NF; k++) { a += w[k] * f[k]; b += w[NF + k] * f[k]; }
  const ea = Math.exp(a), eb = Math.exp(b), z = 1 + ea + eb;
  return [1 / z, ea / z, eb / z];
}
