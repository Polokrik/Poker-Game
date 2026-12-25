// Le solitaire : règles, donnes gagnables, reprise et annulation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/solitaire/rules.js';
import { solve } from '../src/solitaire/solver.js';

const all = S => [...S.cols.flatMap(k => k.c), ...S.t, ...S.f.flatMap((n, s) => Array.from({ length: n }, (_, r) => s * 13 + r))].sort((a, b) => a - b);
const FULL = Array.from({ length: 52 }, (_, i) => i);
const moves = S => { const out = S.t.length ? [R.DRAW] : []; for (let a = 0; a < 12; a++) for (let b = 0; b < 9; b++) for (let n = 1; n <= (a < 7 ? S.cols[a].c.length : 1); n++) if (R.legal(S, [a, b, n])) out.push([a, b, n]); return out; };

test('une donne : 28 cartes en colonnes, 24 au talon, toujours la même pour un même numéro', () => {
  const S = R.deal(7);
  assert.deepEqual(S.cols.map(k => [k.c.length, k.d]), [[1, 0], [2, 1], [3, 2], [4, 3], [5, 4], [6, 5], [7, 6]]);
  assert.equal(S.t.length, 24); assert.deepEqual(all(S), FULL);
  assert.deepEqual(R.deal(7), S); assert.notDeepEqual(R.deal(8), S);
});
test('coups permis : couleurs alternées, roi sur une place vide, bases dans l’ordre', () => {
  // cœur = 13 à 25, pique = 0 à 12, trèfle = 26 à 38, carreau = 39 à 51
  const S = { cols: [[5], [13 + 6], [39 + 5], [], [12], [0], [26 + 4, 8, 39 + 7]].map(c => ({ c, d: 0 })), f: [0, 0, 0, 0], t: [1], w: 0, draw: 1 };
  assert(R.legal(S, [0, 1, 1]), 'six de pique sur sept de cœur');
  assert(!R.legal(S, [2, 1, 1]), 'six de carreau sur sept de cœur');
  assert(!R.legal(S, [0, 3, 1]), 'un six sur une place vide'); assert(R.legal(S, [4, 3, 1]), 'un roi sur une place vide');
  assert(R.legal(S, [5, R.BASE, 1]), 'un as sur sa base'); assert(!R.legal(S, [0, R.BASE, 1]), 'un six sur une base vide');
  assert(!R.legal(S, [R.WASTE, R.BASE, 1]), 'le talon n’est pas retourné');
  R.play(S, [5, R.BASE, 1]); R.play(S, R.DRAW); assert(R.legal(S, [R.WASTE, R.BASE, 1]), 'le deux après l’as');
  S.cols[6].d = 2; assert(!R.legal(S, [6, 0, 2]), 'une carte cachée ne se prend pas');
  assert.equal(R.play(S, [6, 3, 1]), 8, 'la carte du dessous se retourne'); assert.equal(S.cols[6].d, 1);
});
test('le talon : une ou trois cartes, puis il se retourne', () => {
  for (const draw of [1, 3]) { const S = R.deal(3, draw), t = S.t.slice(), seen = []; for (let i = 0; i < 24 / draw; i++) { R.play(S, R.DRAW); seen.push(R.cards(S, [R.WASTE, 0])[0]); } assert.deepEqual(seen, t.filter((_, i) => i % draw === draw - 1)); R.play(S, R.DRAW); assert.equal(S.w, 0); assert.deepEqual(S.t, t); }
});
test('en jouant au hasard, aucune carte ne se perd, et rejouer la liste des coups donne le même jeu', () => {
  let seed = 5; const rnd = n => (seed = seed * 48271 % 2147483647) % n;
  for (let n = 1; n <= 40; n++) {
    const draw = n % 2 ? 1 : 3, S = R.deal(n, draw), list = [];
    for (let i = 0; i < 150; i++) {
      const o = moves(S); if (!o.length) break;
      const m = o[rnd(o.length)]; R.play(S, m); list.push(m);
      assert(S.cols.every(k => k.d >= 0 && (k.d < k.c.length || !k.c.length)));
      for (let z = 0; z <= R.WASTE; z++) { const a = R.target(S, z, 1); assert(!a || R.legal(S, a)); }
    }
    assert.deepEqual(all(S), FULL); assert.deepEqual(R.replay(n, draw, JSON.parse(JSON.stringify(list))), S);
  }
});
test('les solutions trouvées gagnent vraiment, sans coup interdit', () => {
  for (const draw of [1, 3]) {
    let ok = 0;
    for (let n = 1; n <= 40; n++) { const S = R.deal(n, draw), m = solve(S, 4000); assert.deepEqual(S, R.deal(n, draw)); if (!m) continue; ok++; for (const x of m) { assert(R.legal(S, x), `donne ${n} : ${x}`); R.play(S, x); } assert(R.won(S)); }
    assert(ok >= 20, `tirage ${draw} : ${ok} donnes gagnables sur 40`);
  }
});
test('quand plus rien n’est caché, le jeu sait finir seul (tirage d’une carte)', () => {
  let open = 0;
  for (let n = 1; n <= 60; n++) { const S = R.deal(n), m = solve(S, 4000); if (!m) continue; for (const x of m) { R.play(S, x); if (S.cols.every(k => !k.d)) { open++; assert(solve(S, 40000), `donne ${n}`); break; } } }
  assert(open > 30);
});
