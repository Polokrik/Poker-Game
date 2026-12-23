// Que faire avant le flop : les décisions des pros, tirées des mains de Pluribus (data.js), et leur explication.
import { tr } from '../lang.js';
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

export const ACTION_NAMES = { raise: tr('Raise', 'Relancer'), call: tr('Call', 'Suivre'), fold: tr('Fold', 'Se coucher') };
const OU = {
  oUTG: tr('Under the gun', 'Premier à parler'), oMP: tr('In middle position', 'En milieu de table'), oCO: tr('In the cutoff', 'Juste avant le bouton'), oBTN: tr('On the button', 'Au bouton'), oSB: tr('From the small blind', 'De la petite blind'),
  BBvE: tr('From the big blind, against an early position raise', 'De la grosse blind, face à un joueur qui a parlé tôt'), BBvCO: tr('From the big blind, against the cutoff', 'De la grosse blind, face au cutoff'), BBvBTN: tr('From the big blind, against the button', 'De la grosse blind, face au bouton'), BBvSB: tr('From the big blind, against the small blind', 'De la grosse blind, face à la petite'),
  SBvE: tr('From the small blind, against an early position raise', 'De la petite blind, face à un joueur qui a parlé tôt'), SBvCO: tr('From the small blind, against the cutoff', 'De la petite blind, face au cutoff'), SBvBTN: tr('From the small blind, against the button', 'De la petite blind, face au bouton'), SBvBB: tr('From the small blind, raised by the big blind', 'De la petite blind, relancé par la grosse'),
  IPvE: tr('Against an early position raise', 'Face à un joueur qui a parlé tôt'), BTNvE: tr('On the button, against an early position raise', 'Au bouton, face à un joueur qui a parlé tôt'), BTNvCO: tr('On the button, against the cutoff', 'Au bouton, face au cutoff'),
  '3bO': tr('Facing a 3-bet after opening', 'Sur-relancé après avoir ouvert'), '3bX': tr('When two players have already raised', 'Quand deux joueurs ont déjà relancé'), '4b': tr('After three raises', 'Après trois relances')
};
const sample = l => { const a = RANKS.indexOf(l[0]), b = RANKS.indexOf(l[1]); return [{ r: a, s: 's' }, { r: b, s: l[2] === 's' ? 's' : 'h' }]; };
/** « A9o » se lit « A-9 dépareillés », « 88 » se lit « Paire de huit ». */
export const labelText = l => (l[2] ? `${l[0]}-${l[1]}`.replace('T', '10') + (l[2] === 's' ? tr(' suited', ' assortis') : tr(' offsuit', ' dépareillés')) : handText(score(sample(l))));
/** « 7 fois sur 10 », « presque toujours ». */
export const often = p => (p >= 0.95 ? tr('almost always', 'presque toujours') : p <= 0.05 ? tr('almost never', 'presque jamais') : p > 0.45 && p < 0.55 ? tr('half the time', 'une fois sur deux') : tr(`${Math.round(p * 10)} times out of 10`, `${Math.round(p * 10)} fois sur 10`));

function why(sit, label, action) {
  const pair = label.length === 2, k = rankOf(label), petitAs = label[0] === 'A' && label[2] === 's' && RANKS.indexOf(label[1]) < 4;
  if (sit[0] === 'o') {
    if (action === 'raise') return tr('Raise to 2.5 times the big blind: just calling would let the others see the flop for almost nothing.', 'On relance à 2,5 fois la grosse blind : se contenter de suivre laisserait les autres voir le flop pour rien.');
    if (action === 'call') return tr('This is the only seat where pros often call without raising: half of the bet is already paid.', 'C’est la seule place où les pros suivent souvent sans relancer : la moitié de la mise est déjà payée.');
    return sit === 'oBTN' || sit === 'oSB' ? tr('Too weak, even from this seat.', 'Trop faible, même à cette place.') : tr('The earlier you act, the more players are left behind you who may hold something better.', 'Plus on parle tôt, plus il reste de joueurs derrière qui peuvent avoir mieux.');
  }
  if (action === 'raise') return petitAs ? tr('This is a well-chosen bluff: your ace makes a pair of aces less likely on the other side, and you can still make a flush.', 'C’est un bluff choisi : votre as rend une paire d’as moins probable en face, et la couleur reste possible.') : k < 0.05 ? tr('This is a strong hand: raise to build the pot.', 'C’est une main forte : on relance pour faire grossir le pot.') : tr('Raising applies pressure and avoids a multiway flop.', 'Relancer met la pression et évite de jouer un flop à plusieurs.');
  if (action === 'call') return pair ? tr('The main goal is to flop a set, about one time in eight.', 'On cherche surtout le brelan au flop, environ une fois sur huit.') : sit.startsWith('BB') ? tr('You have already paid the big blind: seeing the flop is cheap.', 'Vous avez déjà payé la grosse blind : voir le flop ne coûte pas cher.') : tr('Good enough to see the flop, not good enough to raise.', 'Assez bonne pour voir le flop, pas assez pour relancer.');
  return sit[0] === '3' || sit[0] === '4' ? tr('This many raises means a very strong hand on the other side.', 'Autant de relances annoncent une main très forte en face.') : tr('Against a raise, you need a clearly better hand than you would to open.', 'Face à une relance, il faut une main nettement meilleure que pour ouvrir.');
}
export function explainRange(sit, label) {
  const [f, c, r] = mixOf(sit, label), a = rangeAction(sit, label), p = { fold: f, call: c, raise: r }[a], verbe = tr({ fold: 'fold', call: 'call', raise: 'raise' }, { fold: 'se couchent', call: 'suivent', raise: 'relancent' });
  return tr(`${OU[sit]}, pros ${verbe[a]} this hand ${often(p)}. ${why(sit, label, a)}`, `${OU[sit]}, les pros ${verbe[a]} ${often(p)} avec cette main. ${why(sit, label, a)}`);
}
/** Conseil avant le flop. free : personne n'a relancé et la grosse blind peut checker. */
export function preflopAdvice(sit, cards, free = false) {
  const label = handLabel(cards[0], cards[1]);
  if (free) return { label: labelText(label), action: 'check', mix: [0, 1, rankOf(label) < 0.25 ? 1 : 0.1], text: tr('It is free: check, or raise with a very good hand.', 'C’est gratuit : checkez, ou relancez avec une très bonne main.') };
  return { label: labelText(label), action: rangeAction(sit, label), mix: mixOf(sit, label), text: explainRange(sit, label) };
}
