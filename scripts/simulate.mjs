// Équilibrage : un joueur automatique raisonnable joue N parties. Usage : node scripts/simulate.mjs 200 standard 0
import { newRun, startLevel, discard, nextStreet, showdown, openShop, buyExt, buyItem, buyHardware, buyPack, takeOffer, applyUtil, leaveShop, reroll, sellExt, holeCards, boardCards } from '../src/core/run.js';
import { advise, needPerHand } from '../src/core/coach.js';
import { bestPair } from '../src/core/score.js';
import { EXTS } from '../src/core/extensions.js';
import { UTILS } from '../src/core/items.js';

const N = +process.argv[2] || 100, deck = process.argv[3] || 'standard', diff = +process.argv[4] || 0, off = +process.argv[5] || 0;

// Valeur d'une configuration : score moyen de la meilleure main au flop et à la turn sur des donnes fixes
function power(run, k = 10) {
  const saved = [run.phase, run.virusOn, run.discards, run.tossed]; run.virusOn = false; run.discards = 1; run.tossed = 3;
  let tot = 0; const d = run.deck, n = d.length;
  for (let i = 0; i < k; i++) {
    const cs = []; let a = (i * 7919 + 13) >>> 0; const used = new Set();
    while (cs.length < 10) { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; const j = a % n; if (!used.has(j)) { used.add(j); cs.push(d[j]); } }
    const hole = cs.slice(0, 6), b = cs.slice(6);
    tot += Math.max(bestPair(run, hole, b.slice(0, 3), 0).total, bestPair(run, hole, b, 1).total * 0.95);
  }
  [run.phase, run.virusOn, run.discards, run.tossed] = saved;
  return tot / k;
}
const econ = { veille: 1.15, imprimante: 1.08, message: 1.02, ventilo: 1.12, ram: 1.15, rss: 1.03, onduleur: 1.1, antivirus: 1.1, certificat: 1.15, piratage: 1.05, horloge: 1.15, defrag: 1.15, terminal: 1.3 };

const naive = process.argv.includes('--naif');
function shopNaive(run) {
  run.shop.exts.forEach((o, i) => { if (!o.sold && run.ko >= o.prix && run.exts.length < run.slots) buyExt(run, i); });
  run.shop.items.forEach((o, i) => { if (!o.sold && run.ko >= o.prix) { const r = buyItem(run, i); if (r?.choose) util(run); } });
  if (run.ko >= 10) buyHardware(run);
  if (!run.shop.pack.sold && run.ko >= run.shop.pack.prix) { buyPack(run); const i = run.offer.choix.findIndex(o => o.kind !== 'ext' || run.exts.length < run.slots); const r = takeOffer(run, i < 0 ? null : i); if (r?.choose) util(run); }
}
function shop(run) {
  if (naive) return shopNaive(run);
  const early = run.disk < 3;
  for (let loop = 0; loop < 3; loop++) {
    const p0 = power(run);
    const val = id => { run.exts.push({ id, uid: -1, n: id === 'horloge' ? 6 : id === 'terminal' ? 3 : id === 'defrag' ? 60 : 0 }); const v = power(run) / p0 * (early ? econ[id] || 1 : 1); run.exts.pop(); return v; };
    run.shop.exts.forEach((o, i) => {
      if (o.sold || run.ko < o.prix) return;
      const v = val(o.id);
      if (run.exts.length < run.slots) { if (v > 1.05) buyExt(run, i); return; }
      // remplacer l'extension la plus faible
      let worst = null;
      run.exts.forEach((e, k) => { const cut = run.exts.splice(k, 1); const w = p0 / power(run); run.exts.splice(k, 0, ...cut); if (!worst || w < worst.w) worst = { w, uid: e.uid }; });
      if (v > worst.w * 1.25) { sellExt(run, worst.uid); buyExt(run, i); }
    });
    if (!run.hwOffer.sold && run.ko >= 12) buyHardware(run);
    run.shop.items.forEach((o, i) => {
      if (o.sold || run.ko < o.prix + (early ? 0 : 2)) return;
      if (o.kind === 'maj') { run.lv[o.id]++; const v = power(run) / p0; run.lv[o.id]--; if (v > 1.03) buyItem(run, i); return; }
      const r = buyItem(run, i); if (r?.choose) util(run);
    });
    if (!run.shop.pack.sold && run.ko >= run.shop.pack.prix + 3) {
      const of = buyPack(run); let bi = null, bv = 0;
      of.choix.forEach((o, i) => { let v = 1; if (o.kind === 'ext') v = run.exts.length < run.slots ? val(o.id) : 0; else if (o.kind === 'maj') { run.lv[o.id]++; v = power(run) / p0; run.lv[o.id]--; } if (v > bv) { bv = v; bi = i; } });
      const r = takeOffer(run, bi); if (r?.choose) util(run);
    }
    if (run.ko < 12 + run.shop.cost || !reroll(run)) break;
  }
}
function util(run) {
  const u = UTILS[run.choose.util], cs = run.choose.cards.map(id => run.deck.find(c => c.id === id));
  const s = cs.slice().sort((a, b) => (u.id === 'supprimer' ? a.r - b.r : b.r - a.r));
  if (u.exact) applyUtil(run, [s[s.length - 1].id, s[0].id]); else applyUtil(run, s.slice(0, u.n).map(c => c.id));
}

function level(run) {
  startLevel(run);
  for (;;) {
    let a = advise(run);
    while (run.discards > 0 && a.now < needPerHand(run) && Math.max(a.now, a.wait || 0) < needPerHand(run) * 1.05) {
      const keep = new Set(a.pair), board = boardCards(run), hole = holeCards(run);
      const toss = hole.filter(c => !keep.has(c.id) && !hole.some(d => d !== c && d.r === c.r) && !board.some(b => b.r === c.r) && board.filter(b => b.s === c.s).length < 2).slice(0, 5);
      if (!toss.length) break;
      discard(run, toss.map(c => c.id)); a = advise(run);
    }
    if (run.street < 2 && run.score + a.now < run.target) { stat.dec[run.street][a.wait > a.now ? 1 : 0]++; if (Math.abs(a.wait / Math.max(1, a.now) - 1) < 0.2) stat.close++; stat.nd++; }
    while (run.street < 2 && (naive ? a.type === 'haute' : a.wait > a.now) && run.score + a.now < run.target) { stat.wait[run.street]++; nextStreet(run); a = advise(run); }
    stat.show[run.street]++; stat.types[a.type] = (stat.types[a.type] || 0) + 1;
    const r = showdown(run, a.pair);
    if (r.status !== 'continue') return r.status;
  }
}
const stat = { dec: [[0, 0], [0, 0]], close: 0, nd: 0, wait: [0, 0], show: [0, 0, 0], types: {} }, died = {}, use = {}, winUse = {};
let wins = 0, t0 = Date.now();
for (let g = 0; g < N; g++) {
  const run = newRun({ seed: 'SIM' + (g + off), deck, diff });
  if (process.env.SPEED) run.speed = process.env.SPEED.split(',').map(Number);
  for (;;) {
    const st = level(run);
    if (st === 'lost') { const k = run.disk + '.' + run.level; died[k] = (died[k] || 0) + 1; break; }
    if (run.phase === 'won') { wins++; run.exts.forEach(e => { winUse[e.id] = (winUse[e.id] || 0) + 1; }); break; }
    openShop(run); shop(run); leaveShop(run);
  }
  run.exts.forEach(e => { use[e.id] = (use[e.id] || 0) + 1; });
}
const tot = stat.show.reduce((a, b) => a + b);
console.log(JSON.stringify({ N, deck, diff, victoires: +(wins / N * 100).toFixed(1), attendreFlop: Math.round(stat.dec[0][1] / (stat.dec[0][0] + stat.dec[0][1]) * 100), serre: Math.round(stat.close / stat.nd * 100), show: stat.show.map(x => Math.round(x / tot * 100)), types: Object.fromEntries(Object.entries(stat.types).map(([k, v]) => [k, Math.round(v / tot * 100)])), morts: Object.fromEntries(Object.entries(died).sort()), sec: (Date.now() - t0) / 1000 }));
if (process.argv.includes('--ext')) console.log(Object.keys(EXTS).map(id => `${id}:${use[id] || 0}/${winUse[id] || 0}`).join(' '));
