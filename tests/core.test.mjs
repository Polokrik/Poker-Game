import { test } from 'node:test';
import assert from 'node:assert/strict';
import { candidates, HANDS, RANKS } from '../src/core/cards.js';
import { EXTS } from '../src/core/extensions.js';
import { DECKS, HARDWARE, UTILS, VIRUSES } from '../src/core/items.js';
import * as R from '../src/core/run.js';
import { bestScore, realScore, speedOf } from '../src/core/score.js';
import { advise } from '../src/core/coach.js';

let uid = 1000;
const C = t => ({ id: ++uid, r: RANKS.indexOf(t.slice(0, -1)), s: t.slice(-1), x: null });
const H = s => s.split(' ').map(C);
const types = (s, o) => candidates(H(s), o).map(c => c.type);
const rnd = { int: () => 0, chance: () => false, note() {}, copy() {} };
const mk = (o = {}) => R.newRun({ seed: 'TEST', ...o });

test('combinaisons reconnues', () => {
  assert(types('As Ks Qs Js 10s 2d 3c').includes('royale'));
  assert(types('9h 8h 7h 6h 5h Ad Ac').includes('qflush'));
  assert(types('As 2d 3c 4h 5s Kd 9c').includes('quinte'), 'as bas');
  assert(!types('Qs Kd Ac 2h 3s 8d 9c').includes('quinte'), 'pas de quinte qui boucle');
  assert(types('9s 9h 9d 4c 4d 3c 4h').includes('full'), 'deux brelans font un full');
  assert(types('9s 9h 9d 9c 4d').includes('carre'));
  assert(types('2s 7s 9s Js Ks').includes('couleur'));
  assert.deepEqual(types('2s 7h 9d Jc Ks'), ['haute']);
});
test('deux paires : garde les deux plus hautes parmi trois', () => {
  const d = candidates(H('9s 9h Kd Kc 4d 4c 2s')).find(c => c.type === 'double');
  assert.deepEqual([...new Set(d.cards.map(c => RANKS[c.r]))].sort(), ['9', 'K']);
});
test('règles assouplies par les extensions', () => {
  assert(types('2s 3h 4d 5c Ks', { four: true }).includes('quinte'));
  assert(types('2s 7s 9s Js Kh', { four: true }).includes('couleur'));
  assert(types('2h 7d 9h Jd Kh', { merge: true }).includes('couleur'));
  const gif = H('2h 7h 9h Jh Ks'); gif[4].x = 'gif';
  assert(candidates(gif).some(c => c.type === 'couleur'));
});
test('calcul d’un abattage à la main', () => {
  const run = mk(); run.phase = 'play';
  const [a, b, ...bd] = H('Ks Kh 2d 7c 9s');
  const s = bestScore(run, [a, b], bd, 0);
  // paire : (10 + 10 + 10) × 2 × vitesse 2
  assert.equal(s.type, 'paire'); assert.equal(s.total, 120);
  R.addExt(run, 'souris');
  assert.equal(bestScore(run, [a, b], bd, 0).total, 30 * 7 * 2);
  run.lv.paire = 2;
  assert.equal(bestScore(run, [a, b], bd, 0).total, 45 * 8 * 2);
});
test('l’ordre des extensions compte (+ avant ×)', () => {
  const run = mk(); run.phase = 'play';
  const [a, b, ...bd] = H('Ks Kh 2d 7c 9s');
  R.addExt(run, 'souris'); R.addExt(run, 'jumeaux');
  const plusPuisFois = bestScore(run, [a, b], bd, 2).total;
  R.moveExt(run, run.exts[0].uid, 1);
  const foisPuisPlus = bestScore(run, [a, b], bd, 2).total;
  assert.equal(plusPuisFois, 30 * (2 + 5) * 2); assert.equal(foisPuisPlus, 30 * (2 * 2 + 5));
});
test('raccourci copie sa gauche, kit multimédia recompte', () => {
  const run = mk(); run.phase = 'play';
  const [a, b, ...bd] = H('Ks Kh 2d 7c 9s');
  R.addExt(run, 'raccourci');
  assert.equal(bestScore(run, [a, b], bd, 2).total, 60, 'rien à gauche : sans effet');
  run.exts = []; R.addExt(run, 'souris'); R.addExt(run, 'raccourci');
  assert.equal(bestScore(run, [a, b], bd, 2).total, 30 * 12);
  run.exts = []; R.addExt(run, 'multimedia');
  assert.equal(bestScore(run, [a, b], bd, 2).total, 50 * 2);
});
test('même graine, même partie ; la reprise depuis une sauvegarde ne change rien', () => {
  const play = save => {
    let run = mk({ seed: 'GRAINE' }); const log = [];
    R.startLevel(run);
    for (let i = 0; i < 4 && run.phase === 'play'; i++) {
      if (save) run = JSON.parse(JSON.stringify(run));
      R.discard(run, run.hole.slice(0, 2)); R.nextStreet(run);
      log.push(R.showdown(run, run.hole.slice(0, 2)).total);
    }
    return log.concat(run.ko, run.score);
  };
  assert.deepEqual(play(false), play(true));
});
test('virus : chacun fait ce qu’il annonce', () => {
  const boss = id => { const r = mk(); r.level = 2; r.virus = { id, suit: 'h' }; return r; };
  let r = boss('gel'); R.startLevel(r); assert.equal(r.discards, 0);
  r = boss('troyen'); R.startLevel(r); assert.equal(r.hole.length, 5);
  r = boss('court'); R.startLevel(r); assert.equal(r.hands, 3);
  r = boss('latence'); R.startLevel(r); assert.deepEqual(speedOf(r), [1, 1, 1]);
  r = boss('cache'); R.startLevel(r); assert.equal(r.hidden, r.board[2]);
  r = boss('monochrome'); R.startLevel(r);
  const [a, b, ...bd] = H('Kh Kd 2s 7c 9s');
  assert.equal(bestScore(r, [a, b], bd, 2).total, (10 + 10) * 2, 'le roi de cœur ne rapporte rien');
  r = boss('doublon'); R.startLevel(r); r.usedTypes = ['paire'];
  assert.notEqual(bestScore(r, [a, b], bd, 2).type, 'paire', 'le jeu bascule sur une autre lecture');
  r = boss('gel'); R.addExt(r, 'antivirus'); R.startLevel(r); assert.equal(r.discards, 3, 'antivirus');
  r = boss('rootkit'); r.lv.paire = 6; R.startLevel(r);
  assert.equal(bestScore(r, [a, b], bd, 2).steps[0].lvl, 3);
  r = boss('ver'); R.addExt(r, 'souris'); R.startLevel(r); assert(r.exts[0].off);
});
test('un .TMP compte double puis disparaît du jeu', () => {
  const r = mk(); R.startLevel(r); r.target = 1e9;
  const c = r.deck.find(x => x.id === r.hole[0]); c.x = 'tmp';
  const best = r.hole.slice(1).map(o => [o, realScore(r, [c, r.deck.find(x => x.id === o)], R.boardCards(r), 0, rnd)]).find(([, s]) => s.cards.includes(c));
  if (best) { const n = r.deck.length; R.showdown(r, [c.id, best[0]]); assert.equal(r.deck.length, n - 1); }
});
test('onduleur : sauve une fois à mi-objectif', () => {
  const r = mk(); R.addExt(r, 'onduleur'); R.startLevel(r);
  r.hands = 1; r.target = 1e6; r.score = 6e5;
  const s = R.showdown(r, r.hole.slice(0, 2));
  assert.equal(s.status, 'cleared'); assert(s.saved); assert.equal(r.exts.length, 0);
});
test('utilitaires et matériel : tous s’appliquent sans casser le jeu', () => {
  for (const id of Object.keys(UTILS)) {
    const r = mk(); R.startLevel(r); R.openShop(Object.assign(r, { phase: 'result' })); r.ko = 50;
    const g = R.grant(r, { kind: 'outil', id });
    if (g.choose) assert(R.applyUtil(r, g.choose.cards.slice(0, UTILS[id].n)), id);
    assert.equal(new Set(r.deck.map(c => c.id)).size, r.deck.length, id);
  }
  const r = mk(); for (const h of Object.values(HARDWARE)) h.apply(r);
  assert.deepEqual([r.slots, r.base.hands, r.base.discards, r.base.hole], [6, 5, 4, 7]);
});
test('conseil : l’attente est évaluée sur les cartes réellement restantes', () => {
  const r = mk(); R.startLevel(r);
  const a = advise(r);
  assert.equal(a.left, 52 - 6 - 3); assert(a.wait > 0); assert.equal(a.pair.length, 2);
  R.nextStreet(r); R.nextStreet(r); assert.equal(advise(r).wait, null);
});
test('contenu : icônes, descriptions et conditions renseignées', () => {
  for (const [id, e] of Object.entries(EXTS)) {
    assert(e.nom && e.icon && e.prix > 0 && e.desc({ id }).length > 5, id);
    if (e.unlock) assert(e.unlock.stat && e.unlock.n && e.unlock.txt, id);
  }
  for (const v of Object.values(VIRUSES)) assert(v.desc({ suit: 'h' }));
  assert(Object.keys(EXTS).length >= 45);
});
for (const deck of Object.keys(DECKS)) test(`parties aléatoires (${deck}) : aucune erreur, aucune carte perdue`, () => {
  for (let g = 0; g < 25; g++) {
    const run = R.newRun({ seed: deck + g, deck, diff: g % 3 }); let a = g * 97 + 1;
    const rand = n => (a = (a * 16807) % 2147483647) % n;
    for (let guard = 0; guard < 60 && run.phase !== 'lost'; guard++) {
      R.startLevel(run);
      if (g % 2) run.target = 1; // progresse loin dans la partie pour couvrir tous les disques
      while (run.phase === 'play') {
        const all = [...run.draw, ...run.pile, ...run.hole, ...run.board];
        assert.equal(new Set(all).size, all.length, 'carte en double');
        assert(all.length === run.deck.length, `${all.length} cartes en jeu pour ${run.deck.length}`);
        if (rand(3) === 0) R.discard(run, run.hole.slice(0, 1 + rand(5)));
        if (rand(2)) R.nextStreet(run);
        const s = R.showdown(run, [run.hole[0], run.hole[run.hole.length - 1]]);
        assert(Number.isFinite(s.total) && s.total >= 0);
      }
      if (run.phase === 'won') R.goEndless(run);
      if (run.phase !== 'result') break;
      R.openShop(run); run.ko += 20;
      R.buyExt(run, rand(3)); R.buyHardware(run); if (rand(2)) R.reroll(run);
      const it = R.buyItem(run, rand(2)); if (it?.choose) R.applyUtil(run, run.choose.cards.slice(0, UTILS[run.choose.util].n));
      if (R.buyPack(run)) { const o = R.takeOffer(run, rand(3)); if (o.full) R.takeOffer(run, null); if (o.choose) R.applyUtil(run, run.choose.cards.slice(0, UTILS[run.choose.util].n)); }
      if (run.exts.length > 4) R.sellExt(run, run.exts[0].uid);
      if (run.deck.length < 14) break;
      R.leaveShop(run);
    }
    assert(HANDS.every(h => run.lv[h.id] >= 1));
  }
});
