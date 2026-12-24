// La version anglaise, celle qui s'affiche par défaut : complète, sans reste de français, et d'accord avec la version française.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANG } from '../src/lang.js';
import * as cards from '../src/core/cards.js';
import * as ext from '../src/core/extensions.js';
import * as items from '../src/core/items.js';
import * as R from '../src/core/run.js';
import * as bots from '../src/poker/bots.js';
import { advice, judge, snapshot } from '../src/poker/coach.js';
import { analyze } from '../src/poker/theory.js';
import * as content from '../src/poker/content.js';
import * as en from '../src/poker/content.en.js';
import * as fr from '../src/poker/content.fr.js';
import * as E from '../src/poker/engine.js';
import * as G from '../src/poker/game.js';
import * as M from '../src/poker/model.js';
import * as ranges from '../src/poker/ranges.js';
import * as situations from '../src/poker/situations.js';

const FRENCH = /[àâçéèêëîïôûùœÀÉÈÊ«»]|\s[:;?!%]|\d,\d(?!\d\d)|\b(le|la|les|des|une|du|vous|votre|vos|avec|pour|dans|sur|est|sont|et|ou|qui|que|carte|cartes|niveau|partie|jeu|mise|Ko)\b/;
/** Toutes les chaînes d'un objet, y compris celles que renvoient ses fonctions desc(). */
function texts(x, at = '', out = []) {
  if (typeof x === 'string') out.push([at, x]);
  else if (x && typeof x === 'object' && !ArrayBuffer.isView(x)) for (const [k, v] of Object.entries(x)) if (!['id', 'dos', 'icon', 'stat', 'seats'].includes(k)) texts(v, `${at}.${k}`, out);
  return out;
}
const english = (t, at) => assert(!FRENCH.test(t.replace(/<\/li>|<\/p>/g, '\n').replace(/<[^>]+>/g, '').replace(/Chloé/g, 'Chloe')), `${at} : ${t}`);
const h = E.parseCards;

test('l’anglais est la langue par défaut', () => {
  assert.equal(LANG, 'en');
  assert.equal(content.CHAPTERS, en.CHAPTERS);
});
test('noms des mains en anglais', () => {
  const t = s => E.handText(E.score(h(s)));
  assert.equal(t('As Kd 3c 4h 9s'), 'Ace high');
  assert.equal(t('6s 6d 3c 4h 9s'), 'Pair of sixes');
  assert.equal(t('Ks Kd 8c 8h 9s'), 'Two pair, kings and eights');
  assert.equal(t('7s 7d 7c 8h 9s'), 'Three of a kind, sevens');
  assert.equal(t('Qs Qd Qc 5h 5s'), 'Full house, queens over fives');
  assert.equal(t('2s 9s 5s Qs 7s'), 'Flush, queen high');
  assert.equal(t('As 2d 3c 4h 5s'), 'Straight, five high');
  assert.equal(t('As Ks Qs Js Ts'), 'Royal flush');
  assert.equal(cards.cardName({ r: 11, s: 's' }), 'King of spades');
});
test('aucun reste de français dans les données', () => {
  for (const [name, m] of Object.entries({ cards, ext: { EXTS: ext.EXTS, RARITY: ext.RARITY }, items, bots: { PROFILES: bots.PROFILES, TABLES: bots.TABLES }, content, situations, names: ranges.ACTION_NAMES, pos: G.POS_NAMES })) for (const [at, t] of texts(m, name)) english(t, at);
  for (const [id, x] of Object.entries(ext.EXTS)) english(x.desc({ id, n: 2 }), id);
  for (const [id, v] of Object.entries(items.VIRUSES)) for (const suit of cards.SUITS) english(v.desc({ id, suit }), id);
  for (const sit of M.SITS) for (const row of ranges.rangeGrid(sit)) for (const c of row) english(ranges.explainRange(sit, c.label) + ranges.labelText(c.label), sit + c.label);
});
test('le cours a la même structure dans les deux langues', () => {
  const cardsIn = t => (t.match(/\[[2-9TJQKA][shdc]\]/g) || []).join(), numbers = t => (t.replace(/<[^>]+>/g, ' ').match(/\d+/g) || []).sort().join();
  assert.deepEqual(en.CHAPTERS.map(c => [c.id, c.lessons.length]), fr.CHAPTERS.map(c => [c.id, c.lessons.length]));
  en.CHAPTERS.forEach((c, i) => c.lessons.forEach((l, j) => {
    const f = fr.CHAPTERS[i].lessons[j];
    assert.equal(cardsIn(l.h), cardsIn(f.h), l.t); assert.equal(numbers(l.h.replace(/,(?=\d{3})/g, '')), numbers(f.h.replace(/(\d)\s(?=\d{3})/g, '$1')), l.t);
    assert.equal((l.h.match(/<li>/g) || []).length, (f.h.match(/<li>/g) || []).length, l.t);
  }));
  assert.equal(en.QUESTIONS.length, fr.QUESTIONS.length);
  en.QUESTIONS.forEach((q, i) => { const f = fr.QUESTIONS[i]; assert.deepEqual([q.c, q.d, q.type, q.a, q.o?.length, q.items?.length, cardsIn(q.q)], [f.c, f.d, f.type, f.a, f.o?.length, f.items?.length, cardsIn(f.q)], q.q); });
  for (const k of ['LEGENDS', 'EXPERTS']) assert.deepEqual(en[k].map(x => Object.keys(x)), fr[k].map(x => Object.keys(x)));
});
test('le cours anglais donne les mêmes chiffres que la grille', () => {
  const t = en.CHAPTERS[1].lessons.find(l => l.t === 'Which hands to open').h;
  for (const [n, sit] of [['UTG', 'oUTG'], ['MP', 'oMP'], ['CO', 'oCO'], ['BTN', 'oBTN']]) assert(t.includes(`<b>${n}</b>, ${Math.round(ranges.rangePct(sit))}%`), n);
});
test('une partie ne garde aucun texte : ni journal, ni actions, ni main gagnante', () => {
  const g = G.newGame(['novice', 'prudent', 'tete', 'regulier', 'novice']), codes = new Set(['', 'fold', 'check', 'call', 'bet', 'raise', 'allin']), seen = new Set();
  for (let i = 0; i < 60; i++) {
    G.startHand(g);
    while (!g.over) {
      const p = g.players[g.toAct];
      if (!p.human) { G.act(g, p, ...bots.botDecide(g, p, true)); continue; }
      const a = analyze(g, p, true), c = advice(a, p.cards);
      c.t.forEach(t => english(t, 'conseil'));
      for (const type of ['fold', 'call', 'raise']) { const j = judge(snapshot(g, p, type, G.legal(g, p).minTo, a)); [j.t, ...j.why].forEach(t => english(t, 'revue')); }
      G.act(g, p, i % 3 ? c.act : 'call', G.legal(g, p).minTo);
    }
    bots.afterHand(g);
    for (const p of g.players) assert(codes.has(p.last), p.last);
    for (const w of g.result.winners) assert(w.hand === null || typeof w.hand === 'number');
    for (const e of g.log) { seen.add(e[0]); const t = G.logText(g, e); assert(t && !/undefined|NaN/.test(t), JSON.stringify(e)); english(t, 'journal'); }
  }
  assert.deepEqual([...seen].sort(), ['back', 'bet', 'blinds', 'board', 'call', 'check', 'fold', 'raise', 'steal', 'win']);
});
test('mode spécial : la sauvegarde ne garde aucun texte', () => {
  const run = R.newRun({ seed: 'LANG' }); R.startLevel(run); run.target = 1;
  R.showdown(run, run.hole.slice(0, 2));
  assert.equal(run.phase, 'result');
  assert(run.lastGains.every(x => x.k && !x.txt));
  for (const [at, t] of texts(run)) assert(!/\s/.test(t), `${at} : ${t}`);
});
