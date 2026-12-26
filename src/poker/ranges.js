// Que faire avant le flop : les décisions des pros, tirées des mains de Pluribus (data.js), et leur explication.
import { pc, tr } from '../lang.js';
import { RANKS, handText, score } from './engine.js';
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
const part = sit => pc(Math.round(rangePct(sit)));
/** Ce que la place impose, avant même de regarder ses cartes. */
export const SEAT = {
  oUTG: () => tr(`Under the gun, five players are still to act: open only ${part('oUTG')} of hands.`, `Premier à parler, cinq joueurs décident encore après vous : n’ouvrez que ${part('oUTG')} des mains.`),
  oMP: () => tr(`In middle position, four players are still to act: open ${part('oMP')} of hands.`, `En milieu de table, quatre joueurs décident encore après vous : ouvrez ${part('oMP')} des mains.`),
  oCO: () => tr(`In the cutoff, only the button can act after you on every street: open ${part('oCO')} of hands.`, `Juste avant le bouton, lui seul pourra parler après vous à chaque tour : ouvrez ${part('oCO')} des mains.`),
  oBTN: () => tr(`On the button, only the blinds are left and you will act last after the flop: open ${part('oBTN')} of hands.`, `Au bouton, il ne reste que les blinds, et vous parlerez en dernier après le flop : ouvrez ${part('oBTN')} des mains.`),
  oSB: () => tr(`From the small blind, only the big blind is left, but you will act first after the flop: play ${part('oSB')} of hands, mixing raises and calls.`, `De la petite blind, il ne reste que la grosse, mais vous parlerez en premier après le flop : jouez ${part('oSB')} des mains, en relançant ou en suivant.`),
  BBvE: () => tr(`From the big blind, the call is discounted, but you will act first after the flop and the raiser opened from early position with few hands (about 20%). Defend ${part('BBvE')} of hands.`, `De la grosse blind, suivre coûte moins cher, mais vous parlerez en premier après le flop, et le relanceur a ouvert tôt, avec peu de mains (environ 20 %). Défendez ${part('BBvE')} des mains.`),
  BBvCO: () => tr(`From the big blind, the call is discounted, but you will act first after the flop. The cutoff opens ${part('oCO')} of hands: defend ${part('BBvCO')}.`, `De la grosse blind, suivre coûte moins cher, mais vous parlerez en premier après le flop. Le cutoff ouvre ${part('oCO')} des mains : défendez-en ${part('BBvCO')}.`),
  BBvBTN: () => tr(`From the big blind, the call is discounted, but you will act first after the flop. The button opens wide, ${part('oBTN')} of hands: defend ${part('BBvBTN')}.`, `De la grosse blind, suivre coûte moins cher, mais vous parlerez en premier après le flop. Le bouton ouvre large, ${part('oBTN')} des mains : défendez-en ${part('BBvBTN')}.`),
  BBvSB: () => tr(`Against the small blind, you will act last after the flop and the call is discounted: defend ${part('BBvSB')} of hands.`, `Face à la petite blind, vous parlerez en dernier après le flop et suivre coûte moins cher : défendez ${part('BBvSB')} des mains.`),
  SBvE: () => tr(`The small blind is the worst seat: you will act first after the flop, and the big blind can still raise. Against an early raise, continue with only ${part('SBvE')} of hands.`, `La petite blind est la pire place : vous parlerez en premier après le flop, et la grosse blind peut encore relancer. Face à un joueur qui a ouvert tôt, ne continuez qu’avec ${part('SBvE')} des mains.`),
  SBvCO: () => tr(`The small blind is the worst seat: you will act first after the flop, and the big blind can still raise. Continue with ${part('SBvCO')} of hands, more often by reraising than by calling.`, `La petite blind est la pire place : vous parlerez en premier après le flop, et la grosse blind peut encore relancer. Continuez avec ${part('SBvCO')} des mains, plus souvent en sur-relançant qu’en suivant.`),
  SBvBTN: () => tr(`The small blind is the worst seat: you will act first after the flop, and the big blind can still raise. Continue with ${part('SBvBTN')} of hands, more often by reraising than by calling.`, `La petite blind est la pire place : vous parlerez en premier après le flop, et la grosse blind peut encore relancer. Continuez avec ${part('SBvBTN')} des mains, plus souvent en sur-relançant qu’en suivant.`),
  SBvBB: () => tr(`The big blind raised your call and will act last after the flop: continue with ${part('SBvBB')} of hands.`, `La grosse blind a relancé et parlera en dernier après le flop : continuez avec ${part('SBvBB')} des mains.`),
  IPvE: () => tr(`The raiser opened from early position, with few hands (about 20%), and players are left behind you: continue with only ${part('IPvE')} of hands.`, `Le relanceur a ouvert tôt, avec peu de mains (environ 20 %), et des joueurs décident encore après vous : ne continuez qu’avec ${part('IPvE')} des mains.`),
  BTNvE: () => tr(`You will act last after the flop, but the raiser opened from early position, with few hands (about 20%): continue with ${part('BTNvE')} of hands.`, `Vous parlerez en dernier après le flop, mais le relanceur a ouvert tôt, avec peu de mains (environ 20 %) : continuez avec ${part('BTNvE')} des mains.`),
  BTNvCO: () => tr(`You will act last after the flop, and the cutoff opens ${part('oCO')} of hands: continue with ${part('BTNvCO')}.`, `Vous parlerez en dernier après le flop, et le cutoff ouvre ${part('oCO')} des mains : continuez avec ${part('BTNvCO')} des mains.`),
  '3bO': () => tr('You opened and got reraised: their hands are now much stronger than yours on average. Fold the weakest part of what you opened, call with what plays well, reraise the best.', 'Vous avez ouvert et on vous sur-relance : ses mains sont maintenant bien plus fortes que les vôtres en moyenne. Couchez le bas de vos ouvertures, suivez avec ce qui se joue bien, relancez le meilleur.'),
  '3bX': () => tr(`Two players have already raised: continue with only ${part('3bX')} of hands.`, `Deux joueurs ont déjà relancé : ne continuez qu’avec ${part('3bX')} des mains.`),
  '4b': () => tr('After three raises, only the very best hands are left, plus a few bluffs.', 'Après trois relances, il ne reste que les toutes meilleures mains et quelques bluffs.')
};
const sample = l => { const a = RANKS.indexOf(l[0]), b = RANKS.indexOf(l[1]); return [{ r: a, s: 's' }, { r: b, s: l[2] === 's' ? 's' : 'h' }]; };
/** « A9o » se lit « A-9 dépareillés », « 88 » se lit « Paire de huit ». */
export const labelText = l => (l[2] ? `${l[0]}-${l[1]}`.replace('T', '10') + (l[2] === 's' ? tr(' suited', ' assortis') : tr(' offsuit', ' dépareillés')) : handText(score(sample(l))));
/** « 7 fois sur 10 », « presque toujours ». */
export const often = p => (p >= 0.95 ? tr('almost always', 'presque toujours') : p <= 0.05 ? tr('almost never', 'presque jamais') : p > 0.45 && p < 0.55 ? tr('half the time', 'une fois sur deux') : tr(`${Math.round(p * 10)} time${Math.round(p * 10) === 1 ? '' : 's'} out of 10`, `${Math.round(p * 10)} fois sur 10`));

/** Ce que la main elle-même apporte : domination, couleur, brelan, cartes bloquées. */
export function handWhy(sit, label, action) {
  const [a, b] = [RANKS.indexOf(label[0]), RANKS.indexOf(label[1])], pair = a === b, suited = label[2] === 's', k = rankOf(label), open = sit[0] === 'o', close = a - b <= 2, dix = RANKS.indexOf('T');
  if (action === 'fold') {
    if (pair) return tr(`A small pair mostly wins by flopping a set, about one time in eight: too rare to ${open ? 'open from this seat' : 'pay for it here'}.`, `Une petite paire gagne surtout en touchant un brelan au flop, environ une fois sur huit : trop rare pour ${open ? 'ouvrir à cette place' : 'payer ici'}.`);
    if (a === 12 && !suited) return tr('This ace is often dominated: when an ace falls, someone may well hold the same ace with a better kicker.', 'Cet as est souvent dominé : quand un as tombe, un autre joueur peut l’avoir avec une meilleure carte à côté.');
    if (suited) return tr('Two suited cards only add 2 to 4 points of chances: not enough to save this hand.', 'Deux cartes assorties n’ajoutent que 2 à 4 points de chances : pas assez pour sauver cette main.');
    if (b >= dix) return tr('It is often dominated: better hands make the same pair with a better second card.', 'Elle est souvent dominée : de meilleures mains donnent la même paire, mieux accompagnée.');
    if (a >= 9) return tr('It mostly makes a pair with a weak second card, and loses to the same pair with a better one.', 'Elle donne surtout une paire avec une petite carte à côté, battue par la même paire mieux accompagnée.');
    return tr('It rarely makes the best pair, and straights are too rare to make up for it.', 'Elle donne rarement la meilleure paire, et les quintes sont trop rares pour compenser.');
  }
  if (action === 'raise') {
    if (k < 0.05) return tr('This is one of the best hands: raise to build the pot.', 'C’est une des meilleures mains : relancez pour faire grossir le pot.');
    if (!open && a === 12 && suited && b < 4) return tr('A well-chosen bluff: your ace makes AA and AK less likely on the other side, and the hand can still make a flush or a straight.', 'Un bluff bien choisi : votre as rend AA et AK moins probables en face, et la main peut encore donner une couleur ou une quinte.');
    if (!open) return tr('Reraising often wins the pot at once. If you are called, you have the initiative.', 'Sur-relancer gagne souvent le pot tout de suite. Si on vous suit, vous avez l’initiative.');
    if (pair) return tr('Raising often wins the blinds at once; if you are called, you can still flop a set.', 'Relancer gagne souvent les blinds tout de suite ; si on vous suit, il reste le brelan au flop.');
    if (suited && (close || b >= dix - 1 || a === 12)) return tr('It plays well after the flop: strong pairs, straights and flushes.', 'Elle se joue bien après le flop : bonnes paires, quintes et couleurs.');
    if (b >= dix) return tr('It makes top pairs with a good second card.', 'Elle donne de belles paires, avec une bonne carte à côté.');
    return tr('It is good enough to attack the blinds, because few players are left.', 'Elle suffit pour attaquer les blinds, parce qu’il reste peu de joueurs.');
  }
  if (sit === 'oSB') return tr('Too good to fold, but calling keeps the pot small while you are out of position.', 'Trop bonne pour se coucher, mais suivre garde le pot petit quand on parlera en premier.');
  if (pair) return a >= dix ? tr('A strong hand, but reraising would mostly be called by better ones: calling keeps the weaker hands in.', 'Une main forte, mais sur-relancer ferait surtout payer de meilleures mains : suivre garde les moins bonnes dans le coup.') : tr('You are mostly looking for a set, about one time in eight. If it does not come, giving up is easy.', 'Vous cherchez surtout le brelan, environ une fois sur huit. S’il ne vient pas, il est facile d’abandonner.');
  if (suited) return close || a === 12 || b >= dix - 1 ? tr('It can make straights and flushes, and folds easily when it misses.', 'Elle peut donner une quinte ou une couleur, et s’abandonne facilement quand elle rate.') : tr('Being suited is enough at this price, not for a reraise.', 'La couleur possible suffit à ce prix, pas pour sur-relancer.');
  return b >= dix - 1 ? tr('It makes good pairs, but better hands dominate it in a big pot: calling keeps the pot small.', 'Elle donne de bonnes paires, mais de meilleures mains la dominent dans un gros pot : suivre le garde petit.') : tr('It is worth a look at this price. If the flop does not help, give up.', 'À ce prix, elle vaut un coup d’œil. Si le flop n’aide pas, abandonnez.');
}
/** « les pros relancent 8 fois sur 10 avec cette main ». */
export const habit = (action, p) => { const v = tr({ fold: 'fold', call: 'call', raise: 'raise', check: 'check' }, { fold: 'se couchent', call: 'suivent', raise: 'relancent', check: 'checkent' })[action]; return tr(`With this hand, pros ${v} ${often(p)}.`, `Avec cette main, les pros ${v} ${often(p)}.`); };
export function explainRange(sit, label) {
  const [f, c, r] = mixOf(sit, label), a = rangeAction(sit, label);
  return `${SEAT[sit]()} ${habit(a, { fold: f, call: c, raise: r }[a])} ${handWhy(sit, label, a)}`;
}
