// Les joueurs : la fiche de chacun, vos propres habitudes vues par la table, et le choix de la table.
import { pc, tr } from '../lang.js';
import { PROFILES, TABLES } from '../poker/bots.js';
import { POS_NAMES, posOf } from '../poker/game.js';
import { REF } from '../poker/reads.js';
import { dialog } from './dialog.js';
import { fill, h } from './dom.js';
import { sfx } from './sfx.js';
import { store } from './store.js';

const ORDER = tr({ UTG: 'acts first before the flop', MP: 'acts after the first player', CO: 'acts just before the button', BTN: 'acts last after the flop, the best seat', SB: 'paid the small blind, acts first after the flop', BB: 'paid the big blind, acts last before the flop' }, { UTG: 'parle en premier avant le flop', MP: 'parle après le premier joueur', CO: 'parle juste avant le bouton', BTN: 'parle en dernier après le flop, la meilleure place', SB: 'a payé la petite blind, parle en premier après le flop', BB: 'a payé la grosse blind, parle en dernier avant le flop' });
const HABITS = [['vpip', 'n', tr('Plays a hand', 'Joue une main')], ['pfr', 'n', tr('Raises before the flop', 'Relance avant le flop')], ['bet', 'betN', tr('Bets when nobody has bet', 'Mise si personne n’a misé')], ['fold', 'foldN', tr('Folds to a bet', 'Se couche face à une mise')]];
const FERMER = [{ t: tr('Close', 'Fermer'), go: true }], part = x => pc(Math.round(x * 100));

/** Ce que la table a vu d'un joueur, à côté de ce que font les pros. En dessous de cinq occasions, on n'affiche rien. */
const habits = (st, who) => h('table.habits',
  h('tr', h('th', tr(`Over ${st.n} hand${st.n > 1 ? 's' : ''}`, `Sur ${st.n} main${st.n > 1 ? 's' : ''}`)), h('th', who), h('th', 'Pros')),
  HABITS.map(([k, n, t]) => h('tr', h('td', t), h('td', h('b', st[n] >= 5 ? part(st[k] / st[n]) : '–')), h('td', part(REF[k])))));

/** La fiche d'un adversaire : ses habitudes, puis son profil à deviner. */
export function seatSheet(T, i, keep) {
  const g = T.g, p = g.players[i], pos = posOf(g, p), F = PROFILES[p.type], out = h('div.profil');
  const reveal = txt => fill(out, h('p', txt ? `${txt} ` : null, h('b', tr(`Profile: ${F.nom.toLowerCase()}. `, `Profil : ${F.nom.toLowerCase()}. `)), F.but), h('p', h('b', tr('Against this player: ', 'Contre ce joueur : ')), F.contre));
  const guess = k => { T.seen[i] = 1; keep(); sfx(k === p.type ? 'points' : 'erreur', 4); reveal(k === p.type ? tr('Well spotted.', 'Bien vu.') : tr(`Not quite, this is not the ${PROFILES[k].nom.toLowerCase()} profile.`, `Raté, ce n’est pas le profil ${PROFILES[k].nom.toLowerCase()}.`)); };
  if (T.seen[i]) reveal(); else fill(out, h('h3', tr('Which profile is this?', 'Quel est son profil ?')), h('div.guess', Object.entries(PROFILES).map(([k, v]) => h('button.btn', { onclick: () => guess(k) }, v.nom))), g.stats[i].n < 30 ? h('p.mut', tr('Below 30 hands, these numbers are often misleading.', 'Sur moins de 30 mains, ces chiffres trompent souvent.')) : null);
  dialog({ title: p.name, w: 460, buttons: FERMER, body: h('div', h('p', tr(`${POS_NAMES[pos]}: ${ORDER[pos]}.${p.rage > 0.6 && p.type === 'tete' ? ' Just lost a big pot.' : ''}`, `${POS_NAMES[pos]} : ${ORDER[pos]}.${p.rage > 0.6 && p.type === 'tete' ? ' Vient de perdre un gros pot.' : ''}`)), habits(g.stats[i], p.name), out) });
}

/** L'écart le plus net entre vos habitudes et celles des pros. */
function reading(st) {
  const r = (k, n) => st[k] / Math.max(1, st[n]);
  if (st.n < 15) return tr('Play a few more hands: below fifteen or so, these numbers mean nothing.', 'Encore quelques mains : en dessous d’une quinzaine, ces chiffres ne veulent rien dire.');
  if (r('vpip', 'n') > 0.38) return tr('You play too many hands. Good players will wait for a real hand to make you pay.', 'Vous jouez trop de mains. Les bons joueurs attendront une vraie main pour vous faire payer.');
  if (r('vpip', 'n') < 0.15) return tr('You play very few hands: your raises scare everyone away.', 'Vous jouez très peu de mains : vos relances font fuir tout le monde.');
  if (r('pfr', 'n') < r('vpip', 'n') * 0.45) return tr('You call more than you raise. Before the flop, raising or folding is almost always better.', 'Vous suivez plus que vous ne relancez. Avant le flop, relancer ou se coucher vaut presque toujours mieux.');
  if (st.foldN > 7 && r('fold', 'foldN') > 0.65) return tr('You often fold to a bet: expect to be bluffed.', 'Vous vous couchez souvent face à une mise : attendez-vous à être bluffé.');
  if (st.foldN > 7 && r('fold', 'foldN') < 0.3) return tr('You call almost every bet. Nobody has a reason to bluff you, but the good hands of the others get paid well.', 'Vous payez presque toutes les mises. Personne n’a de raison de vous bluffer, mais les bonnes mains des autres sont bien payées.');
  return tr('Nothing stands out: your opponents will have a hard time reading you.', 'Rien de flagrant : vos adversaires auront du mal à vous lire.');
}
export function mySheet(T) {
  const st = T.g.stats[0];
  dialog({ title: tr('Your habits at this table', 'Vos habitudes à cette table'), w: 460, buttons: FERMER, body: h('div', habits(st, tr('You', 'Vous')), h('p', reading(st)), h('p.mut', tr('The semi-pro and the pro use these numbers against you.', 'Le semi-pro et le pro se servent de ces chiffres contre vous.'))) });
}

/** Choisir où s'asseoir. sit(table, sièges) installe les joueurs. */
export function tableDialog(T, sit) {
  const seats = store.get('perso', ['regulier', 'regulier', 'tete', 'semi', 'pro']);
  const go = (k, s) => () => { box.close(); sit(k, s); };
  const box = dialog({ title: tr('Choose a table', 'Choisir une table'), w: 460, buttons: [], body: h('div',
    h('div.levels', Object.entries(TABLES).map(([id, v]) => h('button', { 'aria-pressed': String(T.table === id), onclick: go(id) }, h('b', v.name), h('span', v.but)))),
    h('details.perso', { open: T.table === 'perso' }, h('summary', h('b', tr('Custom', 'Sur mesure')), h('span', tr('Pick your five opponents.', 'Choisissez vos cinq adversaires.'))),
      h('div.sieges', seats.map((k, i) => h('label', T.g.players[i + 1].name, h('select', { onchange: e => { seats[i] = e.target.value; store.set('perso', seats); } }, Object.entries(PROFILES).map(([id, v]) => h('option', { value: id, selected: id === k }, v.nom)))))),
      h('button.btn.go', { onclick: go('perso', seats) }, tr('Sit down', 'S’asseoir'))),
    h('p.mut', tr('Changing tables deals a new hand, with a fresh stack.', 'Changer de table distribue une nouvelle main, avec un tapis neuf.'))) });
}
