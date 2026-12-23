// Le cours, le quiz et les légendes.
import { CHAPTERS, EXPERTS, LEGENDS, QUESTIONS } from '../poker/content.js';
import { shuffle } from '../poker/engine.js';
import { $, $$, h } from './dom.js';
import { mini, rich, esc } from './rich.js';
import { sfx } from './sfx.js';
import { store } from './store.js';

const RANK = 'A23456789TJQK';
/** Une colonne de cartes qui se chevauchent, comme au solitaire : la carte n est le chapitre n. */
export const column = (suit, rows) => h('nav.column', rows.map((r, i) => h('a.strip', { href: r.to, class: r.done ? 'done' : '' }, h('span', { html: mini(RANK[i] + suit) }), h('span', h('b', r.t), r.d ? h('small', r.d) : null), r.r ? h('i.right', r.r) : null)));

export function learnView(app, id) {
  const read = store.get('read', {}), ch = CHAPTERS.find(c => c.id === +id);
  if (!ch) {
    app.append(h('div.page', h('h1', 'Cours'), h('p.soft', 'Six chapitres courts, dans l’ordre. Lisez-en un, faites son quiz, puis jouez quelques mains.'),
      column('h', CHAPTERS.map(c => ({ to: `#/learn/${c.id}`, t: c.title, d: c.lessons.map(l => l.t).join(', '), done: read[c.id], r: read[c.id] ? 'Lu' : '' }))),
      h('h2', 'Pour le plaisir'), column('c', [{ to: '#/legends', t: 'Légendes et idées des experts', d: 'Six histoires vraies, et ce que chacune apprend.' }])));
    return;
  }
  const done = h('button.btn.go', { onclick: () => { read[ch.id] = true; store.set('read', read); sfx('carte'); location.hash = `#/quiz/${ch.id}`; } }, read[ch.id] ? 'Refaire le quiz' : 'J’ai lu, passer au quiz');
  app.append(h('div.page', h('a.up', { href: '#/learn' }, '← Cours'), h('article.sheet', h('h1', `${ch.id}. ${ch.title}`),
    ch.lessons.map(l => h('section.lesson', h('h2', l.t), h('div', { html: rich(l.h) }))), h('div.end', done, CHAPTERS[ch.id] ? h('a', { href: `#/learn/${ch.id + 1}` }, `Chapitre ${ch.id + 1} : ${CHAPTERS[ch.id].title}`) : null))));
  $$('.sheet table', app).forEach(t => { const w = h('div.scroll'); t.replaceWith(w); w.append(t); });
}

export function legendsView(app) {
  const story = (t, meta, body, k, key) => h('section.lesson', h('h2', { html: rich(t) }), h('p.mut', { html: meta }), h('p', { html: rich(body) }), h('p.key', { html: `<b>${k}</b> ${rich(key)}` }));
  app.append(h('div.page', h('a.up', { href: '#/learn' }, '← Cours'), h('article.sheet', h('h1', 'Légendes du poker'),
    LEGENDS.map(l => story(l.n, `${l.y}, ${l.who}`, l.s, 'Leçon :', l.l))), h('article.sheet', h('h1', 'Les idées des experts'), EXPERTS.map(x => story(x.n, x.d, x.i, 'À appliquer :', x.a)))));
}

/* ---------- Quiz ---------- */
const LV = [['', 'Tous'], ['beginner', 'Débutant'], ['intermediate', 'Intermédiaire'], ['advanced', 'Avancé']];
let level = '';
export function quizView(app, id) {
  const ch = CHAPTERS.find(c => c.id === +id), scores = store.get('scores', {});
  if (id === 'tout' || ch) return run(app, ch);
  const seg = h('div.seg', { role: 'radiogroup', 'aria-label': 'Niveau des questions' }, LV.map(([k, t]) => h('button', { role: 'radio', 'aria-checked': String(level === k), onclick: e => { level = k; sfx('clic'); $$('button', seg).forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); } }, t)));
  app.append(h('div.page', h('h1', 'Quiz'), h('p.soft', 'La bonne réponse est expliquée à chaque question. Seul le meilleur score est gardé.'), seg,
    column('c', [...CHAPTERS.map(c => ({ to: `#/quiz/${c.id}`, t: c.title, d: `${QUESTIONS.filter(q => q.c === c.id).length} questions`, done: scores[c.id] >= 60, r: scores[c.id] != null ? `${scores[c.id]} %` : '' })), { to: '#/quiz/tout', t: 'Tout mélangé', d: 'Douze questions au hasard' }])));
}
function run(app, ch) {
  let pool = QUESTIONS.filter(q => (!ch || q.c === ch.id) && (!level || q.d === level));
  if (!pool.length) pool = QUESTIONS.filter(q => !ch || q.c === ch.id);
  const list = shuffle(pool).slice(0, 12), by = {}, box = h('div.page'); let i = 0, good = 0;
  app.append(box); ask();

  function ask() {
    if (i === list.length) return result();
    const q = list[i], fb = h('div', { 'aria-live': 'polite' }), picks = [];
    const items = q.type === 'mc' ? shuffle(q.o.map((t, v) => ({ v, t }))) : q.type === 'tf' ? [{ v: true, t: 'Vrai' }, { v: false, t: 'Faux' }] : shuffle(q.items).map(t => ({ v: t, t }));
    const btns = items.map(o => h('button.ans', { onclick: () => pick(o, btns[items.indexOf(o)]), html: rich(esc(o.t).replace(/&amp;/g, '&')) }));
    box.replaceChildren(h('div.qhead', h('a.up', { href: '#/quiz' }, '← Quiz'), h('span', `${i + 1} sur ${list.length}`)), h('div.bar', h('i', { style: { width: i / list.length * 100 + '%' } })),
      h('section.sheet', h('h2', { html: rich(q.q) }), q.type === 'ordering' ? h('p.mut', 'Touchez les réponses dans l’ordre, de la plus forte à la plus faible.') : null, h('div.answers', { class: q.type === 'tf' ? 'two' : '' }, btns), fb));
    function pick(o, b) {
      if (q.type === 'ordering') {
        picks.push(o.v); b.disabled = true; b.prepend(h('b', `${picks.length}. `));
        if (picks.length < items.length) return void sfx('choisir');
        return end(picks.join() === q.items.join(), `Ordre exact : ${q.items.join(', ')}. `);
      }
      btns.forEach((x, k) => { x.disabled = true; if (items[k].v === q.a) x.classList.add('good'); });
      if (o.v !== q.a) b.classList.add('bad');
      end(o.v === q.a);
    }
    function end(ok, more = '') {
      if (ok) good++;
      const c = (by[q.c] ||= { ok: 0, n: 0 }); c.n++; c.ok += ok;
      fb.replaceChildren(verdict(ok, (ok ? '' : more) + q.e), h('div.end', h('button.btn.go', { onclick: () => { i++; sfx('clic'); ask(); } }, i + 1 === list.length ? 'Voir le résultat' : 'Question suivante')));
      $('.btn', fb).focus({ preventScroll: true }); fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
  function result() {
    const pct = Math.round(good / list.length * 100), scores = store.get('scores', {}), old = ch && scores[ch.id];
    if (ch && !(old >= pct)) { scores[ch.id] = pct; store.set('scores', scores); } // un chapitre se valide sur son propre quiz, pas sur une question croisée au hasard
    sfx(pct >= 60 ? 'gagne' : 'poser');
    box.replaceChildren(h('a.up', { href: '#/quiz' }, '← Quiz'), h('section.sheet', h('h1', ch ? ch.title : 'Quiz mélangé'), h('p.big', `${good} sur ${list.length}`),
      h('p', pct >= 60 ? 'C’est acquis. Passez à la suite.' : 'Relisez le chapitre, puis recommencez : visez 60 %.'),
      ch ? null : h('table.tab', h('tbody', Object.entries(by).map(([c, v]) => h('tr', h('td', `${c}. ${CHAPTERS[c - 1].title}`), h('td', `${v.ok} sur ${v.n}`))))),
      h('div.end', pct >= 60 || !ch ? h('a.btn.go', { href: '#/home' }, 'Continuer') : h('a.btn.go', { href: `#/learn/${ch.id}` }, 'Relire le chapitre'), h('button.btn', { onclick: () => { box.remove(); run(app, ch); } }, 'Recommencer'))));
  }
}
export const verdict = (ok, html) => { sfx(ok ? 'points' : 'erreur', 4); return h('div.verdict', { class: ok ? 'ok' : 'leak' }, h('b', ok ? 'Correct' : 'Incorrect'), h('p', { html: rich(html) })); };
