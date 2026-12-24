// Le calcul du Pro : l'équilibre d'un tour d'enchères à deux, range contre range.
// Méthode CFR+ (minimisation du regret), la famille d'algorithmes derrière Pluribus, en bien plus petit : une soixantaine de mains
// par joueur, trois ou quatre tailles de mise, et la suite du coup résumée par sa valeur moyenne au lieu d'être jouée.
import { score } from './engine.js';
import { A, B, CARDS, N, idOf } from './model.js';

/**
 * Ce que vaut l'avantage quand il reste des tours à jouer : une main favorite gagne plus que son équité, une main dominée perd plus.
 * Pentes mesurées sur les duels de Pluribus (3 509 après le flop, 2 536 après la turn).
 */
export const SLOPE = [1, 1, 1, 1.4, 1.18, 1];

/** Tire n mains dans une range, réparties de la plus faible à la plus forte. */
function sample(w, order, n) {
  let tot = 0; for (const i of order) tot += w[i];
  const out = []; if (!tot) return out;
  const step = tot / n; let next = step * Math.random(), sum = 0;
  for (const i of order) { sum += w[i]; while (sum > next && out.length < n) { out.push(i); next += step; } }
  return out;
}

/** eq[i * m + j] : équité de la main i du premier joueur contre la main j du second ; ok : 0 si elles partagent une carte. */
function matrix(H0, H1, board, info, runs) {
  const n = H0.length, m = H1.length, eq = new Float32Array(n * m), ok = new Uint8Array(n * m), all = [...H0, ...H1], miss = 5 - board.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = H0[i], b = H1[j]; ok[i * m + j] = +(A[a] !== A[b] && A[a] !== B[b] && B[a] !== A[b] && B[a] !== B[b]); }
  const val = new Int32Array(n + m);
  const add = () => { for (let i = 0; i < n; i++) { const v = val[i]; if (v >= 0) for (let j = 0, k = i * m; j < m; j++, k++) { const u = val[n + j]; if (u >= 0 && ok[k]) { cnt[k]++; eq[k] += v > u ? 1 : v === u ? 0.5 : 0; } } } };
  const cnt = new Uint16Array(n * m);
  if (!miss) { all.forEach((h, i) => { val[i] = info.val[h]; }); add(); } else {
    const used = new Uint8Array(52); board.forEach(c => { used[idOf(c)] = 1; });
    const deck = []; for (let i = 0; i < 52; i++) if (!used[i]) deck.push(i);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const h7 = [null, null, ...board, null, null].slice(0, 7), T = miss === 1 ? Math.min(deck.length, runs) : runs;
    for (let t = 0; t < T; t++) {
      const x = deck[t % deck.length], y = miss === 1 ? -1 : deck[(t + 1 + Math.floor(Math.random() * (deck.length - 1))) % deck.length];
      h7[2 + board.length] = CARDS[x]; if (miss === 2) h7[6] = CARDS[y];
      all.forEach((h, i) => { if (A[h] === x || B[h] === x || A[h] === y || B[h] === y) { val[i] = -1; return; } h7[0] = CARDS[A[h]]; h7[1] = CARDS[B[h]]; val[i] = score(h7); });
      add();
    }
  }
  for (let k = 0; k < n * m; k++) if (cnt[k]) eq[k] /= cnt[k]; else eq[k] = 0.5;
  return { eq, ok };
}

/**
 * Joueur 0 : parle en premier ; joueur 1 : parle en dernier.
 * pot : tout ce qui est déjà au milieu, mises du tour comprises ; bets : mises du tour ; stacks : tapis restants.
 * turn : qui doit parler ; hand : sa main ; ranges : poids des 1 326 mains de chacun, cartes connues retirées.
 * exploit : { fold, p } si l'adversaire a une habitude face aux mises : il se couche dans une part `fold` des cas, et on le croit avec un poids p.
 * sizes : tailles de mise au choix, { bet, raise } en part du pot (sinon celles du Pro).
 */
export function solve({ board, info, pot, bets, stacks, ranges, turn, hand, raises = 0, iters = 120, hands = 60, runs = 40, exploit = null, sizes: S0 = null }) {
  const order = Array.from({ length: N }, (_, i) => i).filter(i => info.pct[i] >= 0).sort((x, y) => info.pct[x] - info.pct[y]);
  const H = ranges.map(w => sample(w, order, hands));
  if (H.some(h => h.length < 2)) return null;
  let me = H[turn].indexOf(hand); if (me < 0) { me = H[turn].length; H[turn].push(hand); }
  const { eq, ok } = matrix(H[0], H[1], board, info, runs), n = H[0].length, m = H[1].length, len = [n, m];
  const slope = SLOPE[board.length];

  /* ---------- Arbre des enchères ---------- */
  const o = 1 - turn, over = Math.max(0, bets[o] - bets[turn] - stacks[turn]), P0 = pot - over, base = bets.slice(), st = stacks.slice(); base[o] -= over; st[o] += over;
  const nodes = [];
  const leaf = (x, folded) => ({ leaf: true, x, folded });
  function build(p, x, r) { // x : jetons ajoutés par chacun depuis la racine
    const q = 1 - p, due = base[q] + x[q] - base[p] - x[p], P = P0 + x[0] + x[1], left = st[p] - x[p], opp = st[q] - x[q], acts = [], put = a => { const y = x.slice(); y[p] += a; return y; };
    const node = { p, acts, x };
    if (due > 0) acts.push({ t: 'fold', to: leaf(x, p) });
    acts.push(due > 0 ? { t: 'call', to: leaf(put(due), -1) } : { t: 'check', to: p === 0 ? build(1, x, r) : leaf(x, -1) });
    const eff = Math.min(left - due, opp);
    if (eff > 0 && r < 3) {
      const all = P + due, sizes = (S0 ? (due > 0 ? S0.raise : S0.bet) : due > 0 ? [0.8] : r ? [0.6] : board.length === 5 ? [0.4, 0.8, 1.3] : [0.35, 0.75]).map(k => k * all).filter(a => a < eff * 0.75);
      if (eff <= all * (due > 0 ? 2 : 1.6) || !sizes.length) sizes.push(eff);
      for (const a of sizes) acts.push({ t: 'raise', k: a / all, amt: due + a, allin: a === eff, to: build(q, put(due + a), r + 1) });
    }
    const L = len[p], k = acts.length;
    node.R = new Float32Array(k * L); node.S = new Float32Array(k * L); node.cur = new Float32Array(k * L); node.due = due;
    nodes.push(node); return node;
  }
  const root = build(turn, [0, 0], Math.min(raises, 1));

  /* ---------- Itérations ---------- */
  // habitude de l'adversaire : il jette ses plus mauvaises mains
  const habit = exploit && exploit.p > 0 ? H[o].map((_, i) => +(i / len[o] < exploit.fold)) : null;
  const W = len.map(L => new Float32Array(L).fill(1 / L));
  // deux matrices prêtes à l'emploi (une par point de vue), et la courte liste des mains qui partagent une carte
  const E = [new Float32Array(n * m), new Float32Array(n * m)], clash = [H[0].map(() => []), H[1].map(() => [])];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * m + j; if (ok[k]) { E[0][k] = eq[k]; E[1][j * n + i] = 1 - eq[k]; } else { clash[0][i].push(j); clash[1][j].push(i); } }
  function values(l, who, ro) { // gain de chaque main de `who`, face aux mains adverses pondérées par ro
    const L = len[who], K = ro.length, out = new Float32Array(L), P = P0 + l.x[0] + l.x[1], c = l.x[who], M = E[who];
    let tot = 0; for (let j = 0; j < K; j++) tot += ro[j];
    if (tot < 1e-9) return out;
    const z = st[0] - l.x[0] <= 0 || st[1] - l.x[1] <= 0 ? 1 : slope, fold = l.folded >= 0, win = l.folded === who ? -c : P - c;
    for (let i = 0; i < L; i++) {
      let s = tot, e = 0; for (const j of clash[who][i]) s -= ro[j];
      if (fold) { out[i] = win * s; continue; }
      for (let j = 0, k = i * K; j < K; j++, k++) e += ro[j] * M[k];
      out[i] = P * (s / 2 + (e - s / 2) * z) - c * s;
    }
    return out;
  }
  function strategy(v, src) {
    const L = len[v.p], k = v.acts.length;
    for (let i = 0; i < L; i++) { let s = 0; for (let a = 0; a < k; a++) s += Math.max(0, src[a * L + i]); for (let a = 0; a < k; a++) v.cur[a * L + i] = s > 0 ? Math.max(0, src[a * L + i]) / s : 1 / k; }
    if (habit && v.p === o && v.due > 0) for (let i = 0; i < L; i++) for (let a = 0; a < k; a++) v.cur[a * L + i] = (1 - exploit.p) * v.cur[a * L + i] + exploit.p * (habit[i] ? +(a === 0) : a === 0 ? 0 : v.cur[a * L + i] / Math.max(1e-6, 1 - v.cur[i]));
  }
  // mode : 'cfr' (apprend), 'avg' (joue la stratégie moyenne), 'best' (meilleure réponse de `who`)
  function walk(v, who, ro, rm, t, mode) {
    if (v.leaf) return values(v, who, ro);
    const L = len[v.p], k = v.acts.length, out = new Float32Array(len[who]);
    strategy(v, mode === 'cfr' ? v.R : v.S);
    const cur = v.cur.slice();
    if (v.p !== who) {
      for (let a = 0; a < k; a++) { const r = new Float32Array(L); for (let i = 0; i < L; i++) r[i] = ro[i] * cur[a * L + i]; const u = walk(v.acts[a].to, who, r, rm, t, mode); for (let i = 0; i < out.length; i++) out[i] += u[i]; }
      return out;
    }
    const us = v.acts.map((x, a) => { const r = new Float32Array(L); for (let i = 0; i < L; i++) r[i] = rm[i] * cur[a * L + i]; return walk(x.to, who, ro, r, t, mode); });
    if (mode === 'best') { for (let i = 0; i < L; i++) out[i] = Math.max(...us.map(u => u[i])); v.us = us; return out; }
    for (let a = 0; a < k; a++) for (let i = 0; i < L; i++) out[i] += cur[a * L + i] * us[a][i];
    if (mode === 'avg') { v.us = us; return out; }
    for (let a = 0; a < k; a++) for (let i = 0; i < L; i++) { const z = a * L + i; v.R[z] = Math.max(0, v.R[z] + us[a][i] - out[i]); v.S[z] += t * rm[i] * cur[z]; }
    return out;
  }
  for (let t = 1; t <= iters; t++) { walk(root, 0, W[1], W[0], t, 'cfr'); walk(root, 1, W[0], W[1], t, 'cfr'); }

  walk(root, turn, W[o], W[turn], 0, 'avg');
  let mass = 0; for (let j = 0; j < len[o]; j++) mass += W[o][j] * ok[turn === 0 ? me * m + j : j * m + me];
  strategy(root, root.S);
  const L = len[turn];
  return {
    /** L'équité moyenne de toute la range de celui qui parle : au-dessus de 0,5, le board l'avantage. */
    adv: () => { let s = 0, c = 0; for (let k = 0; k < n * m; k++) if (ok[k]) { s += eq[k]; c++; } return c ? (turn === 0 ? s / c : 1 - s / c) : 0.5; },
    acts: root.acts.map((a, i) => ({ type: a.t, k: a.k, amt: a.amt, allin: !!a.allin, p: root.cur[i * L + me], ev: root.us[i][me] / Math.max(1e-6, mass) })),
    /** Ce qu'un adversaire parfait gagnerait de plus contre cette stratégie, en part du pot (0 : équilibre). */
    gap: () => { let s = 0; for (const who of [0, 1]) { const dot = v => v.reduce((x, y, i) => x + y * W[who][i], 0); s += dot(walk(root, who, W[1 - who], W[who], 0, 'best')) - dot(walk(root, who, W[1 - who], W[who], 0, 'avg')); } return s / P0; },
    mix: h => { const i = H[turn].indexOf(h); return i < 0 ? null : root.acts.map((_, a) => root.cur[a * L + i]); }, hands: H
  };
}
