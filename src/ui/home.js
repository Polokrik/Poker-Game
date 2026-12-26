// Les deux pages d'entrée : « Jouer », un jeu par ligne, et « Apprendre », la suite du parcours et ses quatre piles.
import { pc, tr } from '../lang.js';
import { TABLES } from '../poker/bots.js';
import { chip } from './art.js';
import { faceSVG, slotSVG } from './cardart.js';
import { cascade } from './cascade.js';
import { h, num } from './dom.js';
import { current } from './game.js';
import { nextStep, piles, playStats } from './progress.js';
import { pending } from './solitaire.js';
import { store } from './store.js';
import { ready } from './table.js';

const cards = list => list.map((c, i) => h('span.card.deal', { html: faceSVG(c), style: { '--d': i * 90 + 'ms' } }));

/* ---------- Jouer ---------- */
export function homeView(app) {
  const { g, table } = ready(), me = g.players[0], started = g.street !== 'preflop' || me.acted, r = current(), run = r && !['lost', 'won'].includes(r.phase), left = pending();
  const place = TABLES[table] ? tr(`${TABLES[table].name} table`, `Table ${TABLES[table].name}`) : tr('Custom table', 'Table sur mesure');
  const game = (to, art, name, state) => h('a.game', { href: to }, h('span.art', art), h('span', h('h2', name), h('p', state)));
  app.append(h('div.home',
    h('section.poker', h('a.two', { href: '#/play', tabindex: '-1', 'aria-hidden': 'true' }, cards(me.cards)),
      h('div', h('h1', 'Texas Hold’em'), h('p', started ? tr(`${place}, hand in progress.`, `${place}, main en cours.`) : tr(`${place}, ${num(me.stack + me.total)} chips.`, `${place}, ${num(me.stack + me.total)} jetons.`))),
      h('a.btn.go.big', { href: '#/play' }, started ? tr('Resume the hand', 'Reprendre la main') : tr('Sit down', 'S’asseoir'))),
    game('#/special', h('span', { html: chip(74) }), tr('Motherboard', 'Carte mère'), run ? tr('Run in progress.', 'Partie en cours.') : tr('Poker hands turned into a score chase.', 'Des mains de poker pour battre des scores.')),
    game('#/solitaire', h('span.trio', cards([{ r: 11, s: 's' }, { r: 10, s: 'h' }, { r: 9, s: 'c' }])), 'Solitaire', left ? tr(`Game in progress, ${left} move${left > 1 ? 's' : ''}.`, `Partie en cours, ${left} coup${left > 1 ? 's' : ''}.`) : tr('Every deal can be won.', 'Chaque donne peut être gagnée.'))));
}

/* ---------- Apprendre ---------- */
const pileRank = v => (v === 1 ? 12 : v - 2); // l'as d'abord, puis du deux au roi

export function progressView(app) {
  const L = piles(), todo = nextStep(), old = store.get('piles', [0, 0, 0, 0]), st = playStats(), total = st.ok + st.near + st.leak;
  store.set('piles', L.map(p => p.v));
  app.append(h('div.home.study',
    h('section', h('h1', tr('Learn', 'Apprendre')),
      h('a.todo', { href: todo.to }, h('span', h('small', tr('Next step', 'Pour continuer')), h('b', todo.t)), h('span.btn.go', todo.b))),
    h('nav.piles', { 'aria-label': tr('Progress', 'Progression') }, L.map((p, i) => h('a', { href: p.to, title: p.aide, 'aria-label': tr(`${p.nom}: ${p.v} of 13. ${p.aide}`, `${p.nom} : ${p.v} sur 13. ${p.aide}`) },
      h('span.card', { class: p.v > (old[i] || 0) ? 'land' : '', html: p.v ? faceSVG({ r: pileRank(p.v), s: p.s }) : slotSVG(p.s) }), h('b', p.nom)))),
    total ? h('p.soft', tr(`At the table: ${st.hands} hand${st.hands > 1 ? 's' : ''}, ${pc(Math.round(st.ok / total * 100))} good decisions.`, `À la table : ${st.hands} main${st.hands > 1 ? 's' : ''}, ${pc(Math.round(st.ok / total * 100))} de décisions correctes.`))
      : h('p.soft', tr('Each pile climbs from ace to king as you improve.', 'Chaque pile monte de l’as au roi à mesure que vous progressez.'))));

  // les quatre rois sont posés : la partie de solitaire est gagnée
  if (L.every(p => p.v === 13) && !store.get('fini', false)) { store.set('fini', true); const stop = cascade(); setTimeout(() => addEventListener('pointerdown', stop, { once: true })); return stop; }
}
