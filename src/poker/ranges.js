// Que faire avant le flop : les décisions des pros, tirées des mains de Pluribus (data.js), et leur explication.
import { RANKS, handLabel, handText, score } from './engine.js';
import { RANK, preflopMix } from './reads.js';

const GRID = RANKS.split('').reverse(); // A K Q … 2
/** « AKs », « A9o », « 88 » → case de la grille 13 × 13. */
const cls = l => { const a = RANKS.indexOf(l[0]), b = RANKS.indexOf(l[1]); return l[2] === 'o' ? b * 13 + a : a * 13 + b; };
const combos = l => (l.length === 2 ? 6 : l[2] === 's' ? 4 : 12);

/** [se coucher, suivre, relancer] : la part des pros qui choisit chaque action. */
export const mixOf = (sit, label) => preflopMix(sit, cls(label));
/** Place de la main parmi les 1 326, de 0 (la meilleure) à 1. */
export const rankOf = label => RANK[cls(label)];
export function rangeAction(sit, label) {
  const [f, c, r] = mixOf(sit, label);
  return f > 0.5 ? 'fold' : r >= c ? 'raise' : 'call';
}
export function rangeGrid(sit) {
  return GRID.map((a, i) => GRID.map((b, j) => { const label = i === j ? a + b : i < j ? a + b + 's' : b + a + 'o'; return { label, action: rangeAction(sit, label), mix: mixOf(sit, label) }; }));
}
/** Part des mains jouées par les pros dans cette situation. */
export const rangePct = sit => rangeGrid(sit).flat().reduce((s, c) => s + (1 - c.mix[0]) * combos(c.label), 0) / 13.26;

export const ACTION_NAMES = { raise: 'Relancer', call: 'Suivre', fold: 'Se coucher' };
const OU = {
  oUTG: 'Premier à parler', oMP: 'En milieu de table', oCO: 'Juste avant le bouton', oBTN: 'Au bouton', oSB: 'De la petite blind',
  BBvE: 'De la grosse blind, face à un joueur qui a parlé tôt', BBvCO: 'De la grosse blind, face au cutoff', BBvBTN: 'De la grosse blind, face au bouton', BBvSB: 'De la grosse blind, face à la petite',
  SBvE: 'De la petite blind, face à un joueur qui a parlé tôt', SBvCO: 'De la petite blind, face au cutoff', SBvBTN: 'De la petite blind, face au bouton', SBvBB: 'De la petite blind, relancé par la grosse',
  IPvE: 'Face à un joueur qui a parlé tôt', BTNvE: 'Au bouton, face à un joueur qui a parlé tôt', BTNvCO: 'Au bouton, face au cutoff',
  '3bO': 'Sur-relancé après avoir ouvert', '3bX': 'Quand deux joueurs ont déjà relancé', '4b': 'Après trois relances'
};
const sample = l => { const a = RANKS.indexOf(l[0]), b = RANKS.indexOf(l[1]); return [{ r: a, s: 's' }, { r: b, s: l[2] === 's' ? 's' : 'h' }]; };
/** « A9o » se lit « A-9 dépareillés », « 88 » se lit « Paire de huit ». */
export const labelText = l => (l[2] ? `${l[0]}-${l[1]}`.replace('T', '10') + (l[2] === 's' ? ' assortis' : ' dépareillés') : handText(score(sample(l))));
/** « 7 fois sur 10 », « presque toujours ». */
export const often = p => (p >= 0.95 ? 'presque toujours' : p <= 0.05 ? 'presque jamais' : p > 0.45 && p < 0.55 ? 'une fois sur deux' : `${Math.round(p * 10)} fois sur 10`);

function why(sit, label, action) {
  const pair = label.length === 2, k = rankOf(label), petitAs = label[0] === 'A' && label[2] === 's' && RANKS.indexOf(label[1]) < 4;
  if (sit[0] === 'o') {
    if (action === 'raise') return 'On relance à 2,5 fois la grosse blind : se contenter de suivre laisserait les autres voir le flop pour rien.';
    if (action === 'call') return 'C’est la seule place où les pros suivent souvent sans relancer : la moitié de la mise est déjà payée.';
    return sit === 'oBTN' || sit === 'oSB' ? 'Trop faible, même à cette place.' : 'Plus on parle tôt, plus il reste de joueurs derrière qui peuvent avoir mieux.';
  }
  if (action === 'raise') return petitAs ? 'C’est un bluff choisi : votre as rend une paire d’as moins probable en face, et la couleur reste possible.' : k < 0.05 ? 'C’est une main forte : on relance pour faire grossir le pot.' : 'Relancer met la pression et évite de jouer un flop à plusieurs.';
  if (action === 'call') return pair ? 'On cherche surtout le brelan au flop, environ une fois sur huit.' : sit.startsWith('BB') ? 'Vous avez déjà payé la grosse blind : voir le flop ne coûte pas cher.' : 'Assez bonne pour voir le flop, pas assez pour relancer.';
  return sit[0] === '3' || sit[0] === '4' ? 'Autant de relances annoncent une main très forte en face.' : 'Face à une relance, il faut une main nettement meilleure que pour ouvrir.';
}
export function explainRange(sit, label) {
  const [f, c, r] = mixOf(sit, label), a = rangeAction(sit, label), p = { fold: f, call: c, raise: r }[a], verbe = { fold: 'se couchent', call: 'suivent', raise: 'relancent' };
  return `${OU[sit]}, les pros ${verbe[a]} ${often(p)} avec cette main. ${why(sit, label, a)}`;
}
/** Conseil avant le flop. free : personne n'a relancé et la grosse blind peut checker. */
export function preflopAdvice(sit, cards, free = false) {
  const label = handLabel(cards[0], cards[1]);
  if (free) return { label: labelText(label), action: 'check', mix: [0, 1, rankOf(label) < 0.25 ? 1 : 0.1], text: 'C’est gratuit : checkez, ou relancez avec une très bonne main.' };
  return { label: labelText(label), action: rangeAction(sit, label), mix: mixOf(sit, label), text: explainRange(sit, label) };
}
