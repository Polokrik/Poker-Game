// Le coach de la table : un conseil avant de décider, un jugement après.
// Avant le flop, il compare aux décisions des pros. Après, il estime vos chances contre les mains que les autres peuvent avoir, vu leurs mises.
import { legal, live, posOf, pot, situation } from './game.js';
import { comboOf, idOf } from './model.js';
import { preflopAdvice } from './ranges.js';
import { equityRanges, infoOf, rangeOf, without } from './reads.js';

const pct = x => Math.round(x * 100);
/** Mise trop grosse pour s'en remettre aux habitudes : il faut comparer ses chances au prix. */
export const bigPrice = (g, p, L = legal(g, p)) => g.raises > 0 && (L.toCall > (p.stack + p.bet) * 0.22 || (g.raises === 1 && L.toCall > g.bb * 5.5));

/** Vos chances contre les ranges estimées, la cote du pot, et ce que montre le dernier à avoir misé. */
export function analyze(g, p, iters = 1500) {
  const pre = g.street === 'preflop', own = p.cards.map(idOf), L = legal(g, p), P = pot(g);
  const foes = live(g).filter(o => o !== p && (!pre || o.id === g.aggr || g.hist.some(h => h.i === o.id && h.a === 2))), R = foes.map(o => without(rangeOf(g, o.id), own));
  const eq = equityRanges(p.cards, g.board, R, iters), opps = live(g).length - 1, fair = 1 / (opps + 1);
  const a = { eq, opps, fair, rel: 0.5 + (eq - fair) * 0.5 / (1 - fair), toCall: L.toCall, pot: P, need: L.toCall ? L.toCall / (P + L.toCall) : 0, allin: L.toCall >= p.stack };
  if (!pre) {
    const info = infoOf(g.board), me = comboOf(...own), v = info.val[me], k = Math.max(0, foes.findIndex(o => o.id === g.aggr)), w = R[k];
    let up = 0, all = 0; for (let i = 0; i < w.length; i++) if (w[i]) { all += w[i]; if (info.val[i] > v) up += w[i]; }
    a.foe = foes[k].name; a.ahead = all ? up / all : 0.5; a.draw = !!(info.fd[me] || info.sd[me] === 2);
  }
  return a;
}
const besoin = a => a.need + (a.street === 'river' || a.allin ? 0 : a.draw ? 0 : 0.03);

/** Ce que le coach dit au joueur : { t: [phrases], act: 'fold' | 'check' | 'call' | 'raise' }. */
export function advice(g, p, a) {
  const pre = g.street === 'preflop', L = legal(g, p);
  if (pre && !(a && bigPrice(g, p, L))) {
    const r = preflopAdvice(situation(g, p), p.cards, L.canCheck);
    return { act: r.action, t: [`${r.label}, ${{ check: 'checkez', fold: 'couchez-vous', call: 'suivez', raise: 'relancez' }[r.action]}.`, r.text] };
  }
  const chances = `Vos chances : ${pct(a.eq)} % contre les mains que ${a.opps > 1 ? 'les autres peuvent' : `${a.foe || 'l’autre'} peut`} avoir, vu ${a.opps > 1 ? 'leurs' : 'ses'} mises.`;
  if (!a.toCall) {
    return a.rel > 0.6 ? { act: 'raise', t: [chances, 'Vous êtes sans doute devant : misez, des mains moins bonnes paieront.'] }
      : a.rel > 0.42 ? { act: 'check', t: [chances, 'Main moyenne : checkez, ou misez petit pour garder la main.'] }
        : { act: 'check', t: [chances, a.draw ? 'Vous avez un tirage : miser gagne de deux façons, s’ils se couchent ou si vous touchez. Checker est aussi correct.' : 'Main faible : checkez. Un bluff ne se tente qu’avec une raison, comme parler en dernier face à un seul joueur.'] };
  }
  const cote = `Suivre coûte ${a.toCall} pour un pot final de ${a.pot + a.toCall} : il faut ${pct(a.need)} %.`, bat = pre ? null : `D’après ses mises, ${a.foe} vous bat déjà ${pct(a.ahead) < 5 ? 'très rarement' : `dans ${pct(a.ahead)} % des cas`}.`, n = besoin({ ...a, street: g.street });
  const t = fin => ({ t: [chances, bat, cote, fin].filter(Boolean) });
  return a.eq > n + 0.03 ? (a.rel > 0.72 && L.canRaise ? { act: 'raise', ...t('Relancez pour vous faire payer.') } : { act: 'call', ...t('Suivre est rentable.') })
    : a.eq > n - 0.03 ? { act: 'call', ...t('C’est serré : suivre ou se coucher se défendent.') } : { act: 'fold', ...t('Ce n’est pas assez. Couchez-vous.') };
}

/** Photo d'une décision au moment où elle est prise, pour la revue de fin de main. */
export function snapshot(g, p, type, a) {
  const L = legal(g, p);
  return { street: g.street, pos: posOf(g, p), sit: g.street === 'preflop' ? situation(g, p) : null, free: L.canCheck, cards: p.cards.slice(), board: g.board.slice(), toCall: L.toCall, type, eq: a?.eq ?? null, rel: a?.rel ?? null, need: a?.need ?? null, draw: !!a?.draw };
}

/** v : ok, near (discutable) ou leak (erreur). ch : le chapitre du cours à relire. */
export function judge(d) {
  const mine = d.type === 'raise' ? 'raise' : d.type === 'fold' ? 'fold' : 'call', nom = { fold: 'se coucher', call: 'suivre', raise: 'relancer' };
  if (d.street === 'preflop' && d.eq == null) {
    const { label, action, mix } = preflopAdvice(d.sit, d.cards, d.free), want = action === 'check' ? 'call' : action, p = mix[{ fold: 0, call: 1, raise: 2 }[mine]];
    if (mine === want) return { v: 'ok', t: `${label} : ${action === 'check' ? 'checker était gratuit' : `${nom[want]}, comme les pros`}.` };
    if (d.free) return mine === 'fold' ? { v: 'leak', ch: 1, t: 'Couché alors que checker était gratuit.' } : p > 0.3 ? { v: 'ok', t: `${label} : assez forte pour relancer.` } : { v: 'near', ch: 2, t: `${label} : checker était gratuit, relancer grossit le pot avec une main moyenne.` };
    if (p >= 0.3) return { v: 'ok', t: `${label} : les pros hésitent aussi entre ${nom[mine]} et ${nom[want]}.` };
    if (p >= 0.1) return { v: 'near', ch: 2, t: `${label} : ${nom[want]} est plus courant, ${nom[mine]} se défend.` };
    if (d.sit[0] === 'o' && mine === 'call') return { v: 'leak', ch: 2, t: `${label} : suivre la grosse blind sans relancer est presque toujours une erreur. Il fallait ${nom[want]}.` };
    return { v: 'leak', ch: 2, t: `${label} : il fallait ${nom[want]}, pas ${nom[mine]}.` };
  }
  if (d.eq == null) return { v: 'near', t: 'Décision prise avant la fin du calcul, non évaluée.' };
  const e = pct(d.eq), n = pct(d.need || 0);
  if (d.toCall > 0) {
    if (mine === 'fold' && d.eq > d.need + 0.1) return { v: 'leak', ch: 4, t: `Couché avec ${e} % de chances de gagner, alors que ${n} % suffisaient.` };
    if (mine === 'raise' && d.eq < d.need - 0.04) return { v: 'near', ch: 3, t: `Relance avec ${e} % de chances de gagner : un bluff, rentable seulement si l’autre se couche assez.` };
    if (mine === 'call' && d.eq < d.need - (d.draw ? 0.12 : 0.07)) return { v: 'leak', ch: 4, t: `Payé avec ${e} % de chances de gagner, alors qu’il en fallait ${n} %.` };
    if (mine === 'call' && d.rel > 0.85) return { v: 'near', ch: 3, t: `Suivi avec ${e} % de chances de gagner : une relance aurait fait grossir le pot.` };
    return { v: 'ok', t: `${e} % de chances de gagner pour ${n} % nécessaires : décision cohérente.` };
  }
  if (mine === 'fold') return { v: 'leak', ch: 1, t: 'Couché alors que checker était gratuit.' };
  if (mine === 'call' && d.rel > 0.75) return { v: 'near', ch: 3, t: `Check avec ${e} % de chances de gagner : une mise aurait été payée.` };
  if (mine === 'raise' && d.rel < 0.35 && !d.draw) return { v: 'near', ch: 3, t: `Mise avec ${e} % de chances de gagner : un bluff, rentable seulement si les autres se couchent assez.` };
  return { v: 'ok', t: `${e} % de chances de gagner : choix raisonnable.` };
}
