// Recalcule src/poker/data.js à partir des mains de Pluribus au format PHH.
//   git clone --depth 1 https://github.com/uoftcprg/phh-dataset
//   node scripts/entrainer-bots.mjs phh-dataset/data/pluribus
// Brown et Sandholm, « Superhuman AI for multiplayer poker », Science, 2019 : Pluribus contre cinq pros, toutes les cartes connues.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { parseCard } from '../src/poker/engine.js';
import { NF, SITS, boardInfo, classOf, comboOf, ctxOf, features, idOf, sitOf, softmax } from '../src/poker/model.js';

const files = [];
(function walk(d) { for (const f of readdirSync(d).sort()) { const p = d + '/' + f; if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.phh')) files.push(p); } })(process.argv[2]);
const POS = ['SB', 'BB', 'UTG', 'MP', 'CO', 'BTN'], ST = ['preflop', 'flop', 'turn', 'river'];
const pre = Object.fromEntries(SITS.map(s => [s, new Float64Array(169 * 3)])), post = Array.from({ length: 6 }, () => []);
const cards = t => t.match(/../g).map(parseCard);

files.forEach((f, fi) => {
  const acts = JSON.parse(/actions = (\[.*\])/.exec(readFileSync(f, 'utf8'))[1].replace(/'/g, '"'));
  const hole = [], bet = [50, 100, 0, 0, 0, 0], tot = [50, 100, 0, 0, 0, 0], alive = new Set([0, 1, 2, 3, 4, 5]);
  let cur = 100, raises = 0, st = 0, open = -1, aggr = -1, board = [], info = null;
  for (const a of acts) {
    const w = a.split(' ');
    if (w[1] === 'dh') { hole[+w[2][1] - 1] = cards(w[3]).map(idOf); continue; }
    if (w[1] === 'db') { board = board.concat(cards(w[2])); st++; bet.fill(0); cur = 0; raises = 0; info = null; continue; }
    if (w[1] === 'sm') continue;
    const p = +w[0][1] - 1, k = w[1] === 'f' ? 0 : w[1] === 'cc' ? 1 : 2, pot = tot.reduce((x, y) => x + y), to = +w[2];
    if (!st) { if (!(p === 1 && !raises)) pre[sitOf(POS[p], raises, POS[open], p === open)][classOf(...hole[p]) * 3 + k]++; } else {
      info ||= boardInfo(board);
      const others = [...alive].filter(o => o !== p), x = { size: (cur - bet[p]) / pot, ip: +others.every(o => o < p), init: +(aggr === p), opps: others.length, spr: Math.min(10000 - tot[p], Math.max(...others.map(o => 10000 - tot[o]))) / pot };
      const y = cur ? k : k < 2 ? 0 : to / pot < 0.5 ? 1 : 2;
      post[ctxOf(ST[st], cur)].push({ f: features(info, comboOf(...hole[p]), x), y, test: fi % 7 === 0 });
    }
    if (!k) alive.delete(p); else if (k === 1) { tot[p] += cur - bet[p]; bet[p] = cur; } else { tot[p] += to - bet[p]; bet[p] = to; cur = to; raises++; aggr = p; if (!st && raises === 1) open = p; }
  }
});

/** Régression à trois issues, par descente de gradient (Adam). */
function fit(rows, nf, l2, steps, rate = 0.03) {
  const w = new Float64Array(nf * 2), m = new Float64Array(nf * 2), v = new Float64Array(nf * 2), W = rows.reduce((s, r) => s + (r.n ?? 1), 0);
  for (let t = 1; t <= steps; t++) {
    const g = new Float64Array(nf * 2);
    for (const { f, y, q, n = 1 } of rows) {
      let a = 0, b = 0; for (let k = 0; k < nf; k++) { a += w[k] * f[k]; b += w[nf + k] * f[k]; }
      const ea = Math.exp(a), eb = Math.exp(b), z = 1 + ea + eb, da = n * (ea / z - (q ? q[1] : +(y === 1))), db = n * (eb / z - (q ? q[2] : +(y === 2)));
      for (let k = 0; k < nf; k++) { g[k] += da * f[k]; g[nf + k] += db * f[k]; }
    }
    for (let k = 0; k < nf * 2; k++) { const d = g[k] / W + (k % nf ? l2 * w[k] : 0); m[k] = 0.9 * m[k] + 0.1 * d; v[k] = 0.999 * v[k] + 0.001 * d * d; w[k] -= rate * (t > steps * 0.7 ? 0.3 : 1) * m[k] / (1 - 0.9 ** t) / (Math.sqrt(v[k] / (1 - 0.999 ** t)) + 1e-8); }
  }
  return w;
}

/* Avant le flop : un modèle lisse, corrigé par les fréquences observées de chaque main. */
const cls = c => { const i = Math.floor(c / 13), j = c % 13; return { hi: Math.max(i, j), lo: Math.min(i, j), s: i > j, p: i === j }; };
const preF = c => {
  const { hi, lo, s, p } = cls(c), g = hi - lo, H = hi / 12, L = lo / 12;
  return p ? [1, 1, H, H * H, H ** 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] : [1, 0, 0, 0, 0, H, H * H, L, L * L, H * L, +s, s * L, s * H, +(g === 1), +(g === 2), +(hi === 12)];
};
const F = Array.from({ length: 169 }, (_, c) => { const f = preF(c), { hi, lo, s, p } = cls(c); f.push(+(hi === 12 && lo <= 3 && s), +(hi >= 8 && lo >= 8 && !p), s && hi - lo === 1 ? 1 : 0); return f; });
const CODE = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', enc = x => CODE[Math.round(Math.min(1, Math.max(0, x)) * 61)];
const PRE = {};
for (const s of SITS) {
  const c = pre[s], rows = F.map((f, i) => { const n = c[i * 3] + c[i * 3 + 1] + c[i * 3 + 2]; return n && { f, n, q: [0, 1, 2].map(k => c[i * 3 + k] / n) }; }).filter(Boolean), w = fit(rows, F[0].length, 2e-4, 2500, 0.05);
  let out = '', tot = [0, 0, 0], all = 0;
  for (let i = 0; i < 169; i++) {
    let a = 0, b = 0; F[i].forEach((x, k) => { a += w[k] * x; b += w[F[0].length + k] * x; });
    const ea = Math.exp(a), eb = Math.exp(b), z = 1 + ea + eb, K = 14, n = c[i * 3] + c[i * 3 + 1] + c[i * 3 + 2], q = [1 / z, ea / z, eb / z].map((m, k) => (c[i * 3 + k] + K * m) / (n + K)), { s: su, p } = cls(i), cb = p ? 6 : su ? 4 : 12;
    out += enc(q[2]) + enc(q[1]); all += cb; q.forEach((x, k) => { tot[k] += x * cb; });
  }
  PRE[s] = out;
  console.log(s.padEnd(7), 'décisions', String(rows.reduce((x, r) => x + r.n, 0)).padStart(6), ' couche/suit/relance', tot.map(x => (100 * x / all).toFixed(1).padStart(5)).join(' '));
}

/* Après le flop : on apprend sur six mains sur sept, on contrôle sur la septième. */
const POST = post.map((rows, i) => {
  const tr = rows.filter(r => !r.test), te = rows.filter(r => r.test), base = [0, 1, 2].map(k => tr.filter(r => r.y === k).length / tr.length);
  const w = fit(tr, NF, 3e-4, 900), ll = te.reduce((s, r) => s - Math.log(softmax(w, r.f)[r.y]), 0) / te.length, l0 = te.reduce((s, r) => s - Math.log(base[r.y]), 0) / te.length;
  const hit = te.filter(r => { const q = softmax(w, r.f); return q[r.y] === Math.max(...q); }).length / te.length;
  console.log(`contexte ${i} : ${tr.length} décisions, contrôle ${te.length} : log-perte ${ll.toFixed(3)} (sans modèle ${l0.toFixed(3)}), action la plus probable juste ${(100 * hit).toFixed(0)} % (sans modèle ${(100 * Math.max(...base)).toFixed(0)} %)`);
  return Array.from(w, x => +x.toFixed(2));
});
writeFileSync(new URL('../src/poker/data.js', import.meta.url), `// Généré par scripts/entrainer-bots.mjs à partir des ${files.length} mains de Pluribus (Brown et Sandholm, 2019 ; jeu de données phh-dataset, licence MIT).
/** Par situation, pour les 169 mains de départ : fréquence de relance puis de suivi, de 0 à 61. */
export const PRE = ${JSON.stringify(PRE, null, 1)};
/** Poids du modèle de décision après le flop : voir features() dans model.js. */
export const POST = ${JSON.stringify(POST)};
`);
