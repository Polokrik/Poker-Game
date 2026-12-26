// Le coach de la table : ce que veut la théorie, et pourquoi. La place d'abord, puis le rôle de la main, puis le prix.
// Il ne parle jamais des habitudes des adversaires : elles sont sur leur fiche. Les nombres viennent de theory.js.
import { pc, tr } from '../lang.js';
import { handLabel } from './engine.js';
import { SEAT, habit, handWhy, labelText, often } from './ranges.js';
import { choice } from './theory.js';

const pct = x => pc(Math.round(x * 100)), low = s => s[0].toLowerCase() + s.slice(1), cap = s => s[0].toUpperCase() + s.slice(1);
const part = (a, x) => x.to / a.pot, SIZE = k => (k < 0.42 ? tr('a third of the pot', 'un tiers du pot') : k < 0.58 ? tr('half the pot', 'la moitié du pot') : k < 0.8 ? tr('two thirds of the pot', 'deux tiers du pot') : k < 1.15 ? tr('the pot', 'le pot') : tr('more than the pot', 'plus que le pot'));
/** « Misez un tiers du pot (50). », « Relancez à 240. » */
function order(a, x) {
  if (x.type === 'fold') return tr('Fold.', 'Couchez-vous.');
  if (x.type === 'check') return tr('Check.', 'Checkez.');
  if (x.type === 'call') return tr(`Call ${a.toCall}.`, `Suivez ${a.toCall}.`);
  if (x.allin) return tr('Go all-in.', 'Faites tapis.');
  return a.street && !a.facing ? tr(`Bet ${SIZE(part(a, x))} (${x.to}).`, `Misez ${SIZE(part(a, x))} (${x.to}).`) : tr(`Raise to ${x.to}.`, `Relancez à ${x.to}.`);
}
const VERB = a => tr({ fold: 'folding', check: 'checking', call: 'calling', raise: a.street && !a.facing ? 'betting' : 'raising' }, { fold: 'se coucher', check: 'checker', call: 'suivre', raise: a.street && !a.facing ? 'miser' : 'relancer' });
/** L'autre action que la théorie choisit souvent aussi. */
function other(a, x) {
  const [t, p] = Object.entries(x.by).filter(([k]) => k !== x.type).sort((m, n) => n[1] - m[1])[0] || ['', 0];
  return p < 0.25 ? '' : ' ' + tr(`${cap(VERB(a)[t])} is also right, ${often(p)}.`, `${cap(VERB(a)[t])} est aussi correct, ${often(p)}.`);
}

/* ---------- Avant le flop ---------- */
function preflop(a, x, cards) {
  const label = handLabel(...cards), head = `${labelText(label)}${tr(':', ' :')} ${low(order(a, x))}`;
  if (a.kind === 'price') return [head,
    a.allin ? tr('There is no betting left after this: position no longer matters, only your chances against the price.', 'Il n’y a plus d’enchères après : la position ne compte plus, seulement vos chances face au prix.') : tr('This raise is too big to call just to see the flop: compare your chances with the price.', 'Cette relance est trop grosse pour suivre juste « pour voir » : comparez vos chances au prix.'),
    price(a, x.type === 'fold')];
  if (a.free) return [head, tr('Nobody raised, so checking is free.', 'Personne n’a relancé : checker est gratuit.'), x.type === 'raise' ? tr('But the others only called, which usually means average hands: raise your best hands to make them pay.', 'Mais les autres ont seulement suivi, souvent avec des mains moyennes : relancez vos meilleures mains pour les faire payer.') : a.ip ? tr('You will act last after the flop: no need to build the pot now with an average hand.', 'Vous parlerez en dernier après le flop : inutile de faire grossir le pot maintenant avec une main moyenne.') : tr('You will act among the first after the flop: keep the pot small unless your hand is among the best.', 'Vous parlerez parmi les premiers après le flop : gardez un petit pot, sauf avec vos meilleures mains.')];
  if (!a.raises && a.limps) return [head,
    tr(`${a.limps > 1 ? `${a.limps} players have` : 'One player has'} only called. The ideal choice is to raise bigger, to play against ${a.limps > 1 ? 'as few of them as possible' : 'them alone'}, but with fewer hands than if nobody had entered.`, `${a.limps > 1 ? `${a.limps} joueurs ont` : 'Un joueur a'} seulement suivi. Le choix idéal est de relancer plus gros, pour ${a.limps > 1 ? 'en garder le moins possible' : 'jouer seul contre lui'}, mais avec moins de mains que si personne n’était entré.`),
    x.type === 'raise' ? tr('This hand is strong enough. Add one big blind to your raise for each player who called.', 'Cette main est assez forte. Ajoutez une grosse blind à votre relance par joueur qui a suivi.') : handWhy(a.sit, label, x.type)];
  const seat = a.limped ? tr('You called without raising and now face a raise. That is why calling first is not the ideal choice: continue only with hands that play well.', 'Vous avez suivi sans relancer, et on vous relance. C’est pour cela que suivre en premier n’est pas le choix idéal : ne continuez qu’avec une main qui se joue bien.') : SEAT[a.sit]();
  return [head, seat, `${other(a, x) ? '' : habit(x.type, x.p) + ' '}${handWhy(a.sit, label, x.type)}`];
}

/* ---------- Après le flop ---------- */
/** Rôle de la main : v (forte), m (moyenne), d (tirage), a (rien). Miser demande moins de force que relancer ou piéger. */
export function role(a, bet) {
  const fort = a.facing ? 0.7 : bet ? 0.6 : 0.75;
  return a.outs >= 4 && a.ahead < fort ? 'd' : a.ahead >= fort ? 'v' : a.ahead >= 0.35 ? 'm' : 'a';
}
const beats = a => tr(`Your hand beats about ${pct(a.ahead)} of the hands ${a.opps > 1 ? 'they can all hold' : 'your opponent can hold'} here`, a.opps > 1 ? `Votre main bat tous les autres environ ${pct(a.ahead)} du temps` : `Votre main bat environ ${pct(a.ahead)} des mains que l’adversaire peut avoir ici`);

/** Ce que la place et l'initiative imposent. La phrase s'accorde avec l'action conseillée. */
function place(a, type) {
  const bet = type === 'raise', fold = type === 'fold', solo = a.opps < 2;
  const many = solo ? '' : a.facing ? tr(` With ${a.opps} opponents, you need a better hand to continue.`, ` Face à ${a.opps} joueurs, il faut une main plus solide pour continuer.`) : tr(` With ${a.opps} opponents, bluff less: one of them often has a real hand.`, ` Face à ${a.opps} joueurs, bluffez moins : l’un d’eux a souvent une vraie main.`);
  if (a.facing) return (a.allin ? tr('There is no betting left after this: only your chances and the price count.', 'Il n’y a plus d’enchères après : seuls comptent vos chances et le prix.')
    : a.street === 5 ? tr('On the river, no card can save you: either your hand beats enough of the hands that bet, or it does not.', 'À la river, plus aucune carte ne peut vous sauver : soit votre main bat assez de celles qui misent, soit non.')
      : a.ip ? (fold ? tr('You act last, which helps average hands, but position is not enough to save this one.', 'Vous parlez en dernier, ce qui aide les mains moyennes, mais la position ne suffit pas à sauver celle-ci.') : tr('You act last on every round: you will always see what they do before deciding, so you can continue a little more often.', 'Vous parlez en dernier à chaque tour : vous verrez toujours ce que font les autres avant de décider, vous pouvez donc continuer un peu plus souvent.'))
        : (solo ? tr('You will act first on the next rounds, which makes average hands harder to play:', 'Vous parlerez en premier aux tours suivants, ce qui complique les mains moyennes :') : tr('You will not act last on the next rounds, which makes average hands harder to play:', 'Vous ne parlerez pas en dernier aux tours suivants, ce qui complique les mains moyennes :')) + (fold ? tr(' give up a little more often.', ' abandonnez un peu plus souvent.') : tr(' only continue when the price is right. It is here.', ' ne continuez que si le prix est bon. Il l’est ici.'))) + many;
  if (a.init) {
    const board = a.kind !== 'duel' ? '' : bet && a.adv > 0.53 ? tr(' This board also suits your hands better than theirs.', ' En plus, ce board convient mieux à vos mains qu’aux siennes.') : !bet && a.adv < 0.47 ? tr(' This board suits their hands better than yours.', ' Ce board convient mieux à ses mains qu’aux vôtres.') : '';
    return (!a.ip ? (solo ? tr('You raised last, but you act first:', 'Vous avez relancé en dernier, mais vous parlez en premier :') : tr('You raised last, but others act after you:', 'Vous avez relancé en dernier, mais d’autres parlent après vous :')) + (bet ? tr(' bet less often than you would in position. This hand is good enough.', ' misez moins souvent qu’en position. Cette main s’y prête.') : tr(' check more often than you would in position.', ' checkez plus souvent qu’en position.'))
      : bet ? tr('You raised last and you act last: this is the best spot to keep betting.', 'Vous avez relancé en dernier et vous parlez en dernier : c’est la meilleure place pour continuer à miser.') : tr('You raised last and you act last: a good spot to bet, but not with every hand.', 'Vous avez relancé en dernier et vous parlez en dernier : une bonne place pour miser, mais pas avec toutes les mains.')) + board + many;
  }
  if (!a.foe) return (a.ip ? tr('Nobody has the initiative, and you act last: everyone has already checked.', 'Personne n’a l’initiative, et vous parlez en dernier : tout le monde a déjà checké.') : tr('Nobody has the initiative, and players act after you: you know nothing about their hands.', 'Personne n’a l’initiative, et des joueurs parlent après vous : vous ne savez rien de leurs mains.')) + many;
  if (a.passed) return (bet ? tr('Nobody bet on the previous round: the player who raised has probably given up, so you can take the lead.', 'Personne n’a misé au tour précédent : celui qui avait relancé a sans doute abandonné, vous pouvez prendre la main.') : tr('Nobody bet on the previous round: betting is an option here, but not with every hand.', 'Personne n’a misé au tour précédent : miser devient possible, mais pas avec toutes les mains.')) + many;
  if (a.ip) return (bet ? tr('The player who raised has just checked, and you act last: strong hands usually bet, so you can attack.', 'Celui qui avait relancé vient de checker, et vous parlez en dernier : une main forte aurait souvent misé, vous pouvez attaquer.') : tr('The player who raised has just checked, and you act last: you could attack, but not with every hand.', 'Celui qui avait relancé vient de checker, et vous parlez en dernier : vous pourriez attaquer, mais pas avec toutes les mains.')) + many;
  if (a.spoke) return (bet ? tr('The player who raised has already checked: you can attack, even with players still to act after you.', 'Celui qui avait relancé a déjà checké : vous pouvez attaquer, même si d’autres parlent après vous.') : tr('The player who raised has already checked, but others still act after you: do not bet with every hand.', 'Celui qui avait relancé a déjà checké, mais d’autres parlent encore après vous : ne misez pas avec toutes les mains.')) + many;
  return (bet ? tr('Checking to the player who raised is the norm when they act after you. This hand is one of the exceptions.', 'Checker vers celui qui a relancé est la règle quand il parle après vous. Cette main est une des exceptions.') : tr('The player who raised acts after you: check and let them speak first. It is the ideal choice with almost every hand.', 'Celui qui a relancé parle après vous : checkez et laissez-le parler. C’est le choix idéal avec presque toutes les mains.')) + many;
}

/** Le prix : ce qu'il faut, ce qu'on a. */
function price(a, fold) {
  const have = tr(`You need ${pct(a.need)} to call, and your hand has about ${pct(a.eq)}`, `Il faut ${pct(a.need)} de chances pour suivre, et votre main en a environ ${pct(a.eq)}`), more = Math.round(a.eq * 100) - Math.round(a.need * 100);
  if (!fold) return more >= 0 ? have + '.' : a.outs ? have + tr(', but you will win more when your draw comes in.', ', mais vous gagnerez davantage quand le tirage rentrera.') : have + tr(': it is very close.', ' : c’est très serré.');
  return more < 0 ? have + '.' : a.allin || a.street === 5 ? have + tr(': it is very close.', ' : c’est très serré.') : have + tr(' on paper. With more bets to come, it will not get to use them all.', ' sur le papier. Avec d’autres mises à venir, elle ne pourra pas toutes les utiliser.');
}

function why(a, x) {
  const r = role(a, x.type === 'raise'), river = a.street === 5, k = part(a, x), big = x.allin || k > 0.45, solo = a.opps < 2, they = tr(solo ? 'they fold' : 'everyone folds', solo ? 'l’autre se couche' : 'tous se couchent'), outs = tr(`${a.outs} cards complete it`, `${a.outs} cartes le complètent`);
  if (!a.facing && x.type === 'raise') {
    if (r === 'v') return `${beats(a)}${tr(':', ' :')} ` + (big ? tr('bet for value', 'misez pour vous faire payer') + (a.wet && !river ? tr(', and make the draws pay.', ', et faites payer les tirages.') : tr(', and build the pot.', ', et faites grossir le pot.')) : tr('bet for value, small enough to be called by weaker hands.', 'misez pour vous faire payer, assez petit pour que de moins bonnes suivent.'));
    if (r === 'd') return tr(`Your draw makes a good semi-bluff: you win if ${they}, and also if it comes in (${outs}).`, `Votre tirage fait un bon semi-bluff : vous gagnez si ${they}, et aussi s’il rentre (${outs}).`);
    if (r === 'm') return `${beats(a)}${tr(':', ' :')} ` + (river ? tr('a bet can still be called by slightly worse ones.', 'une mise peut encore être payée par des mains un peu moins bonnes.') : tr('betting makes weaker hands pay to see the next card.', 'miser fait payer la carte suivante aux mains moins bonnes.'));
    return tr(`This hand rarely wins at showdown, which makes it a good bluff. At this size, the bluff pays if ${they} more than ${pct(k / (1 + k))} of the time.`, `Cette main gagne rarement à l’abattage, c’est ce qui en fait un bon bluff. À cette taille, il rapporte si ${they} plus de ${pct(k / (1 + k))} du temps.`);
  }
  if (!a.facing) {
    if (r === 'v') return a.ip && river ? tr('Your hand is good, but few weaker hands would pay a bet: checking takes you straight to the showdown.', 'Votre main est bonne, mais peu de moins bonnes paieraient une mise : checker mène droit à l’abattage.') : a.ip ? tr('Your hand is good, but checking some good hands keeps your checks from looking weak.', 'Votre main est bonne, mais checker parfois une bonne main évite que vos checks aient l’air faibles.') : tr(`Your hand is good: check anyway, ${solo ? 'your opponent' : 'the others'} will often bet for you, and you can call or raise.`, `Votre main est bonne : checkez quand même, ${solo ? 'l’autre misera' : 'les autres miseront'} souvent à votre place, et vous pourrez suivre ou relancer.`);
    if (r === 'd') return a.ip ? tr(`Checking shows you the next card for free: your draw needs it (${outs}).`, `Checker montre la carte suivante gratuitement : votre tirage en a besoin (${outs}).`) : tr(`You have a draw (${outs}): check, then call if the price is right.`, `Vous avez un tirage (${outs}) : checkez, puis suivez si le prix est bon.`);
    if (r === 'm') return tr('Average hand: a bet would make worse hands fold and better ones call. Check and try to reach the showdown cheaply.', 'Main moyenne : une mise ferait coucher les moins bonnes et payer les meilleures. Checkez, et essayez d’aller à l’abattage pour pas cher.');
    return river ? tr('This hand beats almost nothing, but it is not among the best bluffs either: give up.', 'Cette main ne bat presque rien, sans être parmi les meilleurs bluffs : abandonnez.') : tr('This hand has little to hope for. The ideal choice is to keep your bluffs for draws: check, and give up if they bet.', 'Cette main a peu d’espoir. Le choix idéal est de garder vos bluffs pour les tirages : checkez, et abandonnez si l’autre mise.');
  }
  // face à une mise
  if (x.type === 'fold') return price(a, true);
  if (x.type === 'raise') return r === 'v' ? `${beats(a)}${tr(', even after this bet: raise for value.', ', même après cette mise : relancez pour vous faire payer.')}` : r === 'd' ? tr(`Your draw makes a good bluff-raise: you win if ${they}, and also if it comes in (${outs}).`, `Votre tirage fait une bonne relance en bluff : vous gagnez si ${they}, et aussi s’il rentre (${outs}).`) : tr('The ideal choice is to raise some hands of this kind, so that your raises are not only strong hands.', 'Le choix idéal est de relancer quelques mains de ce genre, pour que vos relances ne soient pas toutes des mains fortes.');
  const mdf = a.kind === 'duel' && !a.raised && a.mdf < 0.8 ? tr(` At this size, if you fold more than ${pct(1 - a.mdf)} of your hands, any bluff makes money.`, ` À cette taille, si vous couchez plus de ${pct(1 - a.mdf)} de vos mains, n’importe quel bluff rapporte.`) : '';
  return (a.allin ? '' : r === 'v' ? (river ? tr('Strong hand, but only better ones would call a raise. ', 'Main forte, mais seules de meilleures mains paieraient une relance. ') : tr('Strong hand, but raising would mostly make the weaker ones fold: call and let them keep betting. ', 'Main forte, mais relancer ferait surtout coucher les moins bonnes : suivez et laissez l’autre continuer. ')) : r === 'd' ? tr(`You have a draw (${outs}). `, `Vous avez un tirage (${outs}). `) : r === 'm' ? tr('Your hand beats the bluffs and loses to the strong bets: call, do not raise. ', 'Votre main bat les bluffs et perd contre les vraies mains : suivez, ne relancez pas. ') : '') + price(a, false) + (r === 'm' || r === 'a' ? mdf : '');
}

/** Ce que le coach dit au joueur : { act: 'fold' | 'check' | 'call' | 'raise', to, t: [l'action, la place, la raison] }. */
export function advice(a, cards) {
  const x = choice(a), t = a.street ? [order(a, x), place(a, x.type), why(a, x)] : preflop(a, x, cards);
  t[0] += other(a, x);
  return { act: x.type, to: x.to, t };
}

/* ---------- Revue ---------- */
/** Photo d'une décision au moment où elle est prise. to : montant total misé. */
export const snapshot = (g, p, type, to, a) => ({ street: g.street, cards: p.cards.slice(), board: g.board.slice(), type: type === 'call' && a.acts.some(x => x.type === 'check') ? 'check' : type, to: type === 'raise' ? to : 0, a });

/** v : ok, near (discutable) ou leak (erreur). t : le verdict ; why : la raison ; ch : le chapitre du cours à relire. */
export function judge(d) {
  const { a } = d, x = choice(a), { act, t } = advice(a, d.cards), why = t.slice(1), p = x.by[d.type] || 0, V = VERB(a);
  const mine = a.acts.filter(y => y.type === d.type).sort((y, z) => Math.abs(Math.log((y.to || 1) / (d.to || 1))) - Math.abs(Math.log((z.to || 1) / (d.to || 1))))[0], loss = Math.max(0, mine?.loss ?? 1);
  const ch = d.street === 'preflop' ? 2 : a.facing ? 4 : 3, want = low(order(a, x)).replace(/\.$/, '');
  if (d.type === 'fold' && a.acts.some(y => y.type === 'check')) return { v: 'leak', ch: 1, t: tr('You folded when checking was free.', 'Couché alors que checker était gratuit.'), why };
  const best = a.acts.filter(y => y.type === 'raise').sort((y, z) => z.p - y.p)[0];
  if (d.type === 'raise' && p >= 0.2 && !best.allin && (d.to > best.to * 2.2 || d.to < best.to / 2.2) && loss > 0.03) return { v: 'near', ch, t: tr(`${cap(V.raise)} is right, but not this size. The ideal choice: ${best.to}.`, `${cap(V.raise)} est correct, mais pas à cette taille. Le choix idéal : ${best.to}.`), why };
  if (d.type === act) {
    return { v: 'ok', t: tr(`${cap(V[act])}: the ideal choice.`, `${cap(V[act])} : le choix idéal.`), why };
  }
  if (a.sit?.[0] === 'o' && a.sit !== 'oSB' && !a.limps && d.type === 'call') return { v: 'leak', ch, t: tr(`Calling first is almost never right: raise or fold. The ideal choice: ${want}.`, `Suivre en premier n’est presque jamais bon : relancez ou couchez-vous. Le choix idéal : ${want}.`), why };
  if (p >= 0.2 || (p >= 0.05 && loss < 0.02)) return { v: 'ok', t: tr(`${cap(V[d.type])} is fine ${often(p)}. The ideal choice: ${want}.`, `${cap(V[d.type])} se défend ${often(p)}. Le choix idéal : ${want}.`), why };
  if (p >= 0.08 || loss < 0.06) return { v: 'near', ch, t: tr(`This is rarely right here. The ideal choice: ${want}.`, `C’est rarement bon ici. Le choix idéal : ${want}.`), why };
  return { v: 'leak', ch, t: tr(`Not the right move here. The ideal choice: ${want}.`, `Ce n’est pas le bon coup ici. Le choix idéal : ${want}.`), why };
}
