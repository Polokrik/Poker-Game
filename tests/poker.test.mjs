import './fr.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/poker/engine.js';
import * as G from '../src/poker/game.js';
import { PROFILES, TABLES, afterHand, botDecide } from '../src/poker/bots.js';
import { advice, analyze, bigPrice, judge, snapshot } from '../src/poker/coach.js';
import * as M from '../src/poker/model.js';
import * as R from '../src/poker/ranges.js';
import { rangeOf, without } from '../src/poker/reads.js';
import { solve } from '../src/poker/solver.js';
import { CHAPTERS, QUESTIONS } from '../src/poker/content.js';
import { SITUATIONS } from '../src/poker/situations.js';

const h = E.parseCards, cat = s => E.catOf(E.score(h(s)));

test('classement des mains', () => {
  assert.equal(cat('As Ks Qs Js Ts 2d 3c'), 8);
  assert.equal(cat('9s 9h 9d 9c 2d 3c 4h'), 7);
  assert.equal(cat('9s 9h 9d 2c 2d 3c 4h'), 6);
  assert.equal(cat('9s 9h 9d 2c 2d 2h 4h'), 6, 'deux brelans');
  assert.equal(cat('As 5s 9s 2s Ks 3c 4h'), 5);
  assert.equal(cat('As 2d 3c 4h 5s Kd 9c'), 4, 'quinte à l’as bas');
  assert.equal(cat('Ks Ad 2c 3h 4s 9d 9c'), 1, 'pas de quinte qui boucle');
  assert.equal(cat('As Ad Kc Qh Js 2d 9c'), 1);
  assert.equal(cat('As Kd 7c 5h 3s 2d 9c'), 0);
});
test('départage par kicker', () => {
  const v = s => E.score(h(s));
  assert(v('As Kd 2c 2h 5s 7d 9c') > v('Ah Qd 2c 2d 5s 7d 9c'));
  assert(v('As Ks Qs Js 9s 2d 3c') > v('Ah Kd Qc Jh 9d 2s 3h'));
  assert.equal(v('2s 3d Ah Kh Qc Jd 9s'), v('4s 5d Ah Kh Qc Jd 9s'), 'le board joue : égalité');
});

// Évaluateur naïf, lent mais évident, pour contrôler le rapide.
function naive(cards) {
  const five = cs => {
    const ranks = cs.map(c => c.r).sort((a, b) => b - a), n = {}; ranks.forEach(r => { n[r] = (n[r] || 0) + 1; });
    const gr = Object.entries(n).map(([r, k]) => [k, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]), order = gr.map(x => x[1]);
    const flush = cs.every(c => c.s === cs[0].s), seq = gr.length === 5 && (ranks[0] - ranks[4] === 4 ? ranks[0] : ranks.join() === '12,3,2,1,0' ? 3 : -1);
    const st = seq !== false && seq >= 0, k = gr.map(x => x[0]).join('');
    return st && flush ? [8, seq] : k === '41' ? [7, ...order] : k === '32' ? [6, ...order] : flush ? [5, ...ranks] : st ? [4, seq] : k === '311' ? [3, ...order] : k === '221' ? [2, ...order] : k === '2111' ? [1, ...order] : [0, ...ranks];
  };
  const cmp = (a, b) => { for (let i = 0; i < 6; i++) { const d = (a[i] ?? 0) - (b[i] ?? 0); if (d) return d; } return 0; };
  let best = null; const pick = [];
  (function rec(i) { if (pick.length === 5) { const v = five(pick); if (!best || cmp(v, best) > 0) best = v; return; } for (; i < cards.length; i++) { pick.push(cards[i]); rec(i + 1); pick.pop(); } })(0);
  return { v: best, cmp };
}
test('évaluateur rapide identique au naïf sur 6 000 duels', () => {
  for (let i = 0; i < 6000; i++) {
    const d = E.shuffle(E.fullDeck()), a = d.slice(0, 7), b = i % 2 ? d.slice(7, 14) : [d[7], d[8], ...d.slice(2, 7)];
    const x = naive(a), y = naive(b), sa = E.score(a), sb = E.score(b);
    assert.equal(E.catOf(sa), x.v[0]);
    assert.equal(Math.sign(sa - sb), Math.sign(x.cmp(x.v, y.v)), JSON.stringify([a, b].map(z => z.map(E.cardKey).join(' '))));
    assert.equal(E.score(E.bestFive(a)), sa);
  }
});
test('noms des mains en français', () => {
  const t = s => E.handText(E.score(h(s)));
  assert.equal(t('As Ad 3c 4h 9s'), 'Paire d’as');
  assert.equal(t('Ks Kd 8c 8h 9s'), 'Double paire, rois et huit');
  assert.equal(t('Qs Qd Qc 5h 5s'), 'Full aux dames par les cinq');
  assert.equal(t('2s 9s 5s Qs 7s'), 'Couleur à la dame');
  assert.equal(t('As Ks Qs Js Ts'), 'Quinte flush royale');
  assert.equal(t('As 2d 3c 4h 5s'), 'Quinte au cinq');
});
test('équité connue', () => {
  const eq = (a, b) => E.equityVs(h(a), h(b), [], 20000).equity;
  assert(Math.abs(eq('As Ah', 'Kh Kd') - 0.82) < 0.02);
  assert(Math.abs(eq('Ts Th', 'Ah Kd') - 0.57) < 0.03);
  assert(Math.abs(E.equity(h('As Ah'), [], 1, 20000).equity - 0.852) < 0.015);
  assert(Math.abs(E.equity(h('7s 2h'), [], 1, 20000).equity - 0.346) < 0.015);
});
test('pots parallèles', () => {
  const P = (total, folded = false) => ({ total, folded }), pots = G.sidePots([P(100), P(300), P(300), P(50, true)]);
  assert.deepEqual(pots.map(p => p.amount), [200, 150, 400]);
  assert.deepEqual(pots.map(p => p.eligible.length), [3, 3, 2]);
});
test('une mise non suivie revient à son auteur', () => {
  const g = G.newGame(); G.startHand(g);
  const a = g.players[g.toAct]; G.act(g, a, 'raise', 500);
  while (!g.over) G.act(g, g.players[g.toAct], 'fold');
  assert.equal(g.result.winners[0].id, a.id);
  assert.equal(g.result.winners[0].amount, 50, '20 du relanceur, 30 de blinds');
  assert.equal(a.stack, 2030);
});
const TOUS = ['prudent', 'tete', 'regulier', 'semi', 'pro'];
/** Joue une main entière ; human décide pour le siège 0. */
function hand(g, human = p => botDecide(g, p, true)) {
  G.startHand(g);
  for (let n = 0; !g.over; n++) { assert(n < 200, 'boucle infinie'); const p = g.players[g.toAct]; G.act(g, p, ...(p.human ? human(p) : botDecide(g, p, true))); }
  afterHand(g);
}
test('chaque table joue 40 mains : aucun jeton perdu, aucun blocage', () => {
  for (const [k, t] of Object.entries(TABLES)) {
    assert(t.seats.length === 5 && t.seats.every(x => PROFILES[x]), k);
    const g = G.newGame(t.seats); g.players[0].type = 'regulier';
    for (let i = 0; i < 40; i++) {
      g.players.forEach(p => { if (p.stack <= 0) p.stack = g.startStack; });
      const sum = () => g.players.reduce((s, p) => s + p.stack, 0), total = sum();
      hand(g);
      assert.equal(sum(), total, `main ${g.hand} (${k})`);
      assert(g.players.every(p => p.stack >= 0 && Number.isInteger(p.stack)));
      assert.equal(g.result.winners.reduce((s, w) => s + w.amount, 0), G.pot(g));
    }
  }
});
test('les adversaires ne trichent pas : changer les cartes cachées ne change aucune décision', () => {
  const g = G.newGame(TOUS); g.players[0].type = 'novice';
  const seeded = (seed, f) => { const old = Math.random; let x = seed; Math.random = () => { x = (x * 48271) % 2147483647; return x / 2147483647; }; try { return f(); } finally { Math.random = old; } };
  let vues = 0;
  for (let i = 0; i < 30; i++) {
    G.startHand(g);
    while (!g.over) {
      const p = g.players[g.toAct], k = structuredClone(g), used = new Set([...p.cards, ...g.board].map(E.cardKey)), rest = E.shuffle(E.fullDeck().filter(c => !used.has(E.cardKey(c))));
      k.players.forEach(o => { if (o.id !== p.id) o.cards = [rest.pop(), rest.pop()]; }); k.deck = rest;
      const a = seeded(i + 7, () => botDecide(g, p, true)), b = seeded(i + 7, () => botDecide(k, k.players[p.id], true));
      assert.deepEqual(a, b, `${p.type}, ${g.street}`); if (g.street !== 'preflop') vues++;
      G.act(g, p, ...a);
    }
    afterHand(g);
  }
  assert(vues > 30);
});
test('solveur : un bluff pour deux vraies mains quand on mise le pot, et moins de 1 % d’écart à l’équilibre', () => {
  const id = t => M.comboOf(...h(t).map(M.idOf)), range = l => { const w = new Float32Array(M.N); l.forEach(t => { w[id(t)] = 1; }); return w; };
  const board = h('Ks Kd 7h 4c 2s'), rien = ['Qd Jd', 'Qs Js', 'Jd Td', 'Js Ts', 'Td 9d'];
  const s = solve({ board, info: M.boardInfo(board), pot: 100, bets: [0, 0], stacks: [100, 100], ranges: [range(['Kh Qh', 'Kh Jh', 'Kh Td', 'Kc Qc', 'Kc Jc', ...rien]), range(['As Ah', 'As Ad', 'Ah Ac', 'Ad Ac', 'As Ac'])], turn: 0, hand: id('Qd Jd'), iters: 200 });
  const bluff = rien.reduce((x, t) => x + 1 - s.mix(id(t))[0], 0), value = 5 * (1 - s.mix(id('Kh Qh'))[0]);
  assert(Math.abs(bluff / value - 0.5) < 0.08, `${bluff} bluffs pour ${value}`);
  assert(s.gap() < 0.01, String(s.gap()));
});
test('lecture : une relance resserre la range, et les cartes visibles en sortent', () => {
  const g = G.newGame(TOUS); G.startHand(g);
  const p = g.players[g.toAct]; G.act(g, p, 'raise', 50);
  const w = rangeOf(g, p.id), at = t => w[M.comboOf(...h(t).map(M.idOf))];
  assert(at('As Ah') > at('7s 2h') * 10);
  assert.equal(without(w, [M.idOf(E.parseCard('As'))])[M.comboOf(...h('As Ah').map(M.idOf))], 0);
});
test('une partie sauvegardée en pleine main reprend à l’identique', () => {
  const g = G.newGame(); G.startHand(g); G.act(g, g.players[g.toAct], 'call');
  const k = JSON.parse(JSON.stringify(g));
  for (const x of [g, k]) while (!x.over) { const p = x.players[x.toAct]; G.act(x, p, G.legal(x, p).canCheck ? 'check' : 'call'); }
  assert.deepEqual(k, JSON.parse(JSON.stringify(g)));
});
test('coach : le conseil suivi n’est jamais jugé comme une erreur', () => {
  const g = G.newGame(['novice', 'tete', 'regulier', 'semi', 'tete']);
  for (let i = 0; i < 120; i++) {
    G.startHand(g);
    while (!g.over) {
      const p = g.players[g.toAct];
      if (!p.human) { G.act(g, p, ...botDecide(g, p, true)); continue; }
      const a = g.street === 'preflop' && !bigPrice(g, p) ? null : analyze(g, p, 400), c = advice(g, p, a), L = G.legal(g, p), d = snapshot(g, p, c.act, a);
      assert(c.t.every(Boolean));
      assert.notEqual(judge(d).v, 'leak', JSON.stringify([d, c]));
      G.act(g, p, c.act, Math.min(L.maxTo, L.minTo));
    }
    afterHand(g);
  }
});

test('ranges : plus larges quand on parle plus tard, comme chez les pros', () => {
  const w = ['oUTG', 'oMP', 'oCO', 'oBTN'].map(R.rangePct);
  assert(w[0] < w[1] && w[1] < w[2] && w[2] < w[3], w.join());
  assert(w[0] > 15 && w[0] < 22 && w[3] > 40 && w[3] < 48, w.join());
  for (const sit of M.SITS) { assert.notEqual(R.rangeAction(sit, 'AA'), 'fold', sit); if (sit[0] === 'o') for (const l of ['AA', 'KK', 'AKs', 'AKo']) assert.equal(R.rangeAction(sit, l), 'raise', sit + l); }
  for (const sit of ['oUTG', 'oMP', 'oCO', 'oBTN', 'BTNvCO', '3bO', '4b']) assert.equal(R.rangeAction(sit, '72o'), 'fold', sit);
  assert.equal(R.preflopAdvice('oSB', h('7s 2h'), true).action, 'check');
});
test('le cours donne les mêmes chiffres que la grille', () => {
  const t = CHAPTERS[1].lessons.find(l => l.t === 'Quelles mains ouvrir').h;
  for (const [n, sit] of [['UTG', 'oUTG'], ['MP', 'oMP'], ['CO', 'oCO'], ['BTN', 'oBTN']]) assert(t.includes(`<b>${n}</b>, ${Math.round(R.rangePct(sit))} %`), n);
});
test('cours et quiz bien formés', () => {
  assert.equal(CHAPTERS.length, 6);
  for (const q of QUESTIONS) {
    assert(q.q && q.e && q.c >= 1 && q.c <= 6, q.q);
    if (q.type === 'mc') assert(q.o.length === 4 && q.a >= 0 && q.a < 4, q.q);
    if (q.type === 'tf') assert.equal(typeof q.a, 'boolean', q.q);
    if (q.type === 'ordering') assert(q.items.length >= 3, q.q);
  }
});
test('situations : cartes valides, équités conformes à la théorie', () => {
  for (const s of SITUATIONS) { const c = [s.hero, s.vil, s.board].join(' ').trim().split(/\s+/); assert.equal(new Set(c).size, c.length, s.t); c.forEach(x => assert.match(x, /^[2-9TJQKA][shdc]$/)); }
  const eq = t => { const s = SITUATIONS.find(x => x.t.startsWith(t)); return E.equityVs(h(s.hero), h(s.vil), h(s.board), 8000).equity; };
  assert(eq('La course') > 0.5 && eq('La course') < 0.6);
  assert(eq('Drawing dead') < 0.001);
  assert(Math.abs(eq('Quand le board joue') - 0.5) < 0.001);
  assert(eq('Le jackpot') > 0.99);
  assert(eq('Royale') > 0.99);
});
