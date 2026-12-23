// La progression, rangée comme les quatre piles d'un solitaire : de l'as au roi dans chaque couleur.
import { tr } from '../lang.js';
import { CHAPTERS } from '../poker/content.js';
import { store } from './store.js';

const bilan = () => store.get('play', { hands: 0, net: 0, ok: 0, near: 0, leak: 0 });
export const playStats = bilan;

/** v : hauteur de la pile, de 0 à 13. */
export function piles() {
  const read = Object.keys(store.get('read', {})).length, scores = Object.values(store.get('scores', {})), train = store.get('train', { ok: 0 });
  return [
    { s: 's', nom: 'Table', to: '#/play', v: bilan().ok / 10, aide: tr('One card for every 10 good decisions at the table.', 'Une carte toutes les 10 décisions correctes à la table.') },
    { s: 'h', nom: tr('Course', 'Cours'), to: '#/learn', v: read / CHAPTERS.length * 13, aide: tr('The pile grows with every chapter you read.', 'La pile monte à chaque chapitre lu.') },
    { s: 'd', nom: tr('Practice', 'Exercices'), to: '#/train', v: train.ok / 10, aide: tr('One card for every 10 right answers.', 'Une carte toutes les 10 bonnes réponses.') },
    { s: 'c', nom: 'Quiz', to: '#/quiz', v: scores.reduce((a, b) => a + b, 0) / (CHAPTERS.length * 100) * 13, aide: tr('The total of your best scores, chapter by chapter.', 'La somme de vos meilleurs scores, chapitre par chapitre.') }
  ].map(p => ({ ...p, v: Math.min(13, Math.floor(p.v + 1e-9)) }));
}

/** La prochaine chose utile : lire, vérifier, s'exercer, puis jouer. */
export function nextStep() {
  const read = store.get('read', {}), scores = store.get('scores', {}), train = store.get('train', {});
  for (const c of CHAPTERS) {
    if (!read[c.id]) return { to: `#/learn/${c.id}`, t: tr(`Chapter ${c.id}: ${c.title.toLowerCase()}`, `Chapitre ${c.id} : ${c.title.toLowerCase()}`), b: tr('Read', 'Lire') };
    if ((scores[c.id] || 0) < 60) return { to: `#/quiz/${c.id}`, t: tr(`Chapter ${c.id} quiz${scores[c.id] ? `: ${scores[c.id]}%, aim for 60%` : ''}`, `Quiz du chapitre ${c.id}${scores[c.id] ? ` : ${scores[c.id]} %, visez 60 %` : ''}`), b: tr('Answer', 'Répondre') };
    if (c.id === 2 && (train.pre || 0) < 10) return { to: '#/pre', t: tr(`Starting hands: ${train.pre || 0} right answers out of 10`, `Mains de départ : ${train.pre || 0} bonnes réponses sur 10`), b: tr('Practice', 'S’exercer') };
    if (c.id === 4 && (train.drill || 0) < 10) return { to: '#/drill', t: tr(`Math drills: ${train.drill || 0} right answers out of 10`, `Calculs : ${train.drill || 0} bonnes réponses sur 10`), b: tr('Practice', 'S’exercer') };
  }
  return { to: '#/play', t: tr('Course finished: move up a level at the table', 'Cours terminé : montez d’un niveau à la table'), b: tr('Play', 'Jouer') };
}
export function trained(kind) { const t = store.get('train', { ok: 0 }); t.ok = (t.ok || 0) + 1; t[kind] = (t[kind] || 0) + 1; store.set('train', t); }
