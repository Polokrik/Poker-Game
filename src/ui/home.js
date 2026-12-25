// L'accueil : la main qui vous attend à la table, et les quatre piles de votre progression.
import { tr } from '../lang.js';
import { TABLES } from '../poker/bots.js';
import { POS_NAMES, posOf } from '../poker/game.js';
import { chip } from './art.js';
import { backSVG, faceSVG, slotSVG } from './cardart.js';
import { cascade } from './cascade.js';
import { $, h, num } from './dom.js';
import { P as profil } from './profile.js';
import { nextStep, piles, playStats } from './progress.js';
import { sfx } from './sfx.js';
import { pending } from './solitaire.js';
import { store } from './store.js';
import { ready, setTable } from './table.js';

const pileRank = v => (v === 1 ? 12 : v - 2); // l'as d'abord, puis du deux au roi

export function homeView(app) {
  const left = pending();
  const { g, table } = ready(), me = g.players[0], st = playStats(), P = piles(), todo = nextStep();
  const total = st.ok + st.near + st.leak, started = g.street !== 'preflop' || me.acted;
  const sit = k => () => { if (k === table) return; setTable(k); sfx('carte'); app.replaceChildren(); homeView(app); $('.seg [aria-checked=true]', app).focus(); };
  const seg = h('div.seg', { role: 'radiogroup', 'aria-label': 'Table' }, Object.entries(TABLES).map(([k, v]) => h('button', { role: 'radio', 'aria-checked': String(table === k), onclick: sit(k) }, v.name)));

  const old = store.get('piles', [0, 0, 0, 0]);
  store.set('piles', P.map(p => p.v));
  app.append(h('div.home',
    h('section.next', { 'aria-label': 'Table' },
      h('a.two', { href: '#/play', 'aria-label': tr('Open the table', 'Ouvrir la table') }, me.cards.map((c, i) => h('span.card.deal', { html: faceSVG(c), style: { '--d': i * 90 + 'ms' } }))),
      h('div.what', h('h1', tr(started ? 'Hand in progress' : 'Your hand', started ? 'Main en cours' : 'Votre main')),
        h('p', tr(`${POS_NAMES[posOf(g, me)]}, ${num(me.stack + me.total)} chips.`, `${POS_NAMES[posOf(g, me)]}, ${num(me.stack + me.total)} jetons.`)), seg,
        h('p.but', TABLES[table]?.but || tr('Custom table, with the opponents you picked.', 'Table sur mesure, avec les adversaires que vous avez choisis.')),
        h('a.btn.go.big', { href: '#/play' }, tr(started ? 'Resume the hand' : 'Play this hand', started ? 'Reprendre la main' : 'Jouer cette main')),
        st.hands ? h('p.soft', tr(`${st.hands} hand${st.hands > 1 ? 's' : ''} · ${st.net >= 0 ? '+' : '−'}${num(Math.abs(st.net))} chips${total ? ` · ${Math.round(st.ok / total * 100)}% good decisions` : ''}`, `${st.hands} main${st.hands > 1 ? 's' : ''} · ${st.net >= 0 ? '+' : '−'}${num(Math.abs(st.net))} jetons${total ? ` · ${Math.round(st.ok / total * 100)} % de décisions correctes` : ''}`)) : null)),
    h('section.path', { 'aria-label': tr('Progress', 'Progression') }, h('h2', tr('Your progress', 'Votre progression')),
      h('div.piles', P.map((p, i) => h('a', { href: p.to, title: p.aide, 'aria-label': tr(`${p.nom}: ${p.v} of 13. ${p.aide}`, `${p.nom} : ${p.v} sur 13. ${p.aide}`) },
        h('span.card', { class: p.v > (old[i] || 0) ? 'land' : '', html: p.v ? faceSVG({ r: pileRank(p.v), s: p.s }) : slotSVG(p.s) }), h('b', p.nom)))),
      h('a.todo', { href: todo.to }, h('span', h('small', tr('Next step', 'Pour continuer')), h('b', todo.t)), h('span.btn', todo.b))),
    h('a.extra', { href: '#/solitaire' }, h('span.card.mini', { html: backSVG(profil.set.dos) }), h('span', h('b', 'Solitaire'), h('small', left ? tr(`Game in progress, ${left} move${left > 1 ? 's' : ''} played.`, `Partie en cours, ${left} coup${left > 1 ? 's' : ''} joué${left > 1 ? 's' : ''}.`) : tr('The classic patience game. Every deal can be won.', 'La patience classique. Chaque donne peut être gagnée.')))),
    h('a.extra', { href: '#/special' }, h('span', { html: chip(52) }), h('span', h('b', tr('Special mode: Motherboard', 'Mode spécial : Carte mère')), h('small', tr('A poker roguelike: scores, add-ons, viruses.', 'Un roguelike de poker : des scores, des extensions, des virus.'))))));

  // les quatre rois sont posés : la partie de solitaire est gagnée
  if (P.every(p => p.v === 13) && !store.get('fini', false)) { store.set('fini', true); const stop = cascade(); setTimeout(() => addEventListener('pointerdown', stop, { once: true })); return stop; }
}
