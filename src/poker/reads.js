// Lire la main adverse : quelles cartes un joueur peut avoir, vu ce qu'il a fait depuis le début du coup.
// Tout vient des actions publiques (g.hist, g.stats). Personne ne regarde les cartes des autres.
import { POST, PRE } from './data.js';
import { score } from './engine.js';
import { A, B, CARDS, CLASS, N, boardInfo, comboOf, ctxOf, features, idOf, softmax } from './model.js';

const V = Object.fromEntries([...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, i / 61]));
/** Fréquences des pros avant le flop pour une case de la grille : [se coucher, suivre, relancer]. */
export function preflopMix(sit, cls) { const r = V[PRE[sit][cls * 2]], c = V[PRE[sit][cls * 2 + 1]]; return [Math.max(0, 1 - r - c), c, r]; }

/** Classement des 169 mains de départ, de 0 (la meilleure) à 1, d'après ce que les pros ouvrent. */
export const RANK = (() => {
  const size = c => { const i = Math.floor(c / 13), j = c % 13; return i === j ? 6 : i > j ? 4 : 12; }, out = new Float32Array(169);
  const v = c => ['oUTG', 'oMP', 'oCO', 'oBTN', 'oSB'].reduce((s, k) => s + preflopMix(k, c)[2], 0) + 2 * preflopMix('3bX', c)[2] + preflopMix('4b', c)[2] + 0.2 * preflopMix('oSB', c)[1];
  let n = 0; for (const c of Array.from(out.keys()).sort((a, b) => v(b) - v(a))) { out[c] = (n + size(c) / 2) / 1326; n += size(c); }
  return out;
})();

/* ---------- Style observé ---------- */
/** Moyennes des pros : mains jouées, mains relancées, mise quand personne n'a misé, abandon face à une mise, force montrée à l'abattage par celui qui a misé. */
export const REF = { vpip: 0.27, pfr: 0.19, bet: 0.33, fold: 0.5, show: 0.7 };
export const newStats = () => ({ n: 0, vpip: 0, pfr: 0, bet: 0, betN: 0, fold: 0, foldN: 0, show: 0, showN: 0 });
const odds = p => p / (1 - p), lim = (x, a, b) => Math.min(b, Math.max(a, x));
/** Part observée, tirée vers celle des pros tant qu'on a vu peu de mains. */
export const rate = (k, n, ref, K) => (k + ref * K) / (n + K);
/** Poids de ce qu'il a montré : fort pour qui ne mise que du solide, léger pour qui bluffe, car ses mises fréquentes le disent déjà. Réglé en comparant les chances estimées aux chances réelles. */
const honest = d => d * (d > 0 ? 80 : 12);
export function styleOf(s = newStats()) {
  const f = (k, n, ref, K) => lim(odds(lim(rate(k, n, ref, K), 0.02, 0.98)) / odds(ref), 1 / 8, 8);
  return { v: f(s.vpip, s.n, REF.vpip, 12), r: f(s.pfr, s.n, REF.pfr, 12), b: f(s.bet, s.betN, REF.bet, 8), f: f(s.fold, s.foldN, REF.fold, 8), h: honest(rate(s.show, s.showN, REF.show, 5) - REF.show) };
}

/** Après un abattage, la table retient avec quoi chacun avait misé. */
export function remember(g) {
  if (!g.result.showdown) return;
  for (const h of g.hist) {
    const p = g.players[h.i], s = g.stats[h.i];
    if (h.s === 'preflop' || !p.shown || !(h.a === 2 || (h.a && !h.x.size))) continue;
    s.show += infoOf(g.board.slice(0, BOARD[h.s])).pct[comboOf(...p.cards.map(idOf))]; s.showN++;
  }
}
const BOARD = { flop: 3, turn: 4, river: 5 };

/* ---------- Range ---------- */
const memo = new Map();
const cached = (k, f) => { if (!memo.has(k)) { if (memo.size > 60) memo.clear(); memo.set(k, f()); } return memo.get(k); };
export const infoOf = board => cached('b' + board.map(idOf).join(), () => boardInfo(board));
const tilt = (p, m) => p * m / (p * m + 1 - p);

/** Poids des 1 326 mains que peut avoir le joueur `id`, vu ses actions. Seules les cartes communes sont retirées. stats : ses habitudes ; newStats() donne la range d'un pro. */
export function rangeOf(g, id, stats = g.stats[id]) {
  const mine = g.hist.filter(h => h.i === id), key = `r${g.hand}.${id}.${g.board.map(idOf).join()}.${mine.map(h => (h.k || h.s) + h.a + (h.x ? h.x.size.toFixed(2) + h.x.spr.toFixed(2) : '')).join()}.${Object.values(stats).join()}`;
  return cached(key, () => {
    const w = new Float32Array(N).fill(1), st = styleOf(stats), cls = new Float32Array(169), f = [];
    for (const h of mine) {
      if (h.s === 'preflop') {
        for (let c = 0; c < 169; c++) {
          const [, call, raise] = preflopMix(h.k, c), k = RANK[c], floor = 0.06 * (1 - k) ** 2;
          cls[c] = h.a === 2 ? tilt(raise, st.r) + floor : h.f ? 1 - tilt(raise, st.r) : h.lim ? (k > 0.75 ? 0.08 : k > 0.5 ? 0.35 : k > 0.08 ? 0.8 : 0.4) : tilt(call, st.v) + floor * 1.5;
        }
        for (let i = 0; i < N; i++) w[i] *= cls[CLASS[i]];
      } else {
        const info = infoOf(g.board.slice(0, BOARD[h.s])), W = POST[ctxOf(h.s, h.x.size)], lb = Math.log(st.b), lf = -Math.log(st.f);
        for (let i = 0; i < N; i++) if (w[i]) {
          if (info.pct[i] < 0) { w[i] = 0; continue; }
          const m = st.h * (info.pct[i] - REF.show), q = softmax(W, features(info, i, h.x, f), h.x.size ? [lf, lf + m] : [lb + m, lb + m]);
          w[i] *= 0.97 * q[h.a] + 0.008;
        }
      }
    }
    if (g.board.length) { const { pct } = infoOf(g.board); for (let i = 0; i < N; i++) if (pct[i] < 0) w[i] = 0; }
    return w;
  });
}

/** Retire d'une range les mains qui contiennent une des cartes données. */
export function without(w, ids) {
  const o = w.slice();
  for (let i = 0; i < N; i++) if (ids.includes(A[i]) || ids.includes(B[i])) o[i] = 0;
  return o;
}

/** Équité d'une main contre une ou plusieurs ranges, par tirages. */
export function equityRanges(cards, board, ranges, iters = 800) {
  const own = cards.map(idOf), dead = new Uint8Array(52); [...own, ...board.map(idOf)].forEach(i => { dead[i] = 1; });
  const sums = ranges.map(w => { const s = new Float64Array(N); let t = 0; for (let i = 0; i < N; i++) { if (!dead[A[i]] && !dead[B[i]]) t += w[i]; s[i] = t; } return s; });
  if (sums.some(s => !s[N - 1])) return 0.5;
  const h = [...cards, ...board, null, null, null, null, null].slice(0, 7), o = h.slice(), base = 2 + board.length, used = new Uint8Array(52);
  let win = 0, n = 0;
  for (let t = 0; t < iters; t++) {
    used.set(dead); const picks = []; let bad = false;
    for (const s of sums) { const u = Math.random() * s[N - 1]; let a = 0, b = N - 1; while (a < b) { const m = a + b >> 1; if (s[m] > u) b = m; else a = m + 1; } if (used[A[a]] || used[B[a]]) { bad = true; break; } used[A[a]] = used[B[a]] = 1; picks.push(a); }
    if (bad) continue;
    for (let k = base; k < 7; k++) { let c; do c = Math.floor(Math.random() * 52); while (used[c]); used[c] = 1; h[k] = o[k] = CARDS[c]; }
    const mine = score(h); let same = 1, lost = false;
    for (const i of picks) { o[0] = CARDS[A[i]]; o[1] = CARDS[B[i]]; const v = score(o); if (v > mine) { lost = true; break; } if (v === mine) same++; }
    n++; if (!lost) win += 1 / same;
  }
  return n ? win / n : 0.5;
}
