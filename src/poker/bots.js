// Les adversaires : six profils, du novice au pro. Chacun décide avec ses cartes et ce que la table a vu, rien d'autre.
//  - avant le flop : les fréquences des pros (data.js), déformées par le caractère du joueur ;
//  - après : le modèle appris sur Pluribus, là aussi déformé ; le semi-pro y ajoute la lecture de la main adverse ;
//  - le pro, à deux, calcule l'équilibre du tour d'enchères (solver.js) et penche vers les défauts qu'il a observés.
import { tr } from '../lang.js';
import { bigPrice } from './coach.js';
import { POST } from './data.js';
import { context, legal, live, pot, posOf, situation } from './game.js';
import { CLASS, comboOf, ctxOf, features, idOf, softmax } from './model.js';
import { RANK, REF, equityRanges, infoOf, preflopMix, rangeOf, rate, remember, styleOf, without } from './reads.js';
import { SLOPE, solve } from './solver.js';

/** pr, pc : goût pour la relance et le suivi avant le flop (1 = pro). net : 1 garde les hésitations des pros, plus haut tranche. */
export const PROFILES = {
  novice: { nom: tr('Beginner', 'Novice'), but: tr('Plays too many hands, calls with almost anything, rarely raises.', 'Joue trop de mains, suit avec presque tout, relance rarement.'), contre: tr('Do not bluff them: they will call. Bet your good hands big, and believe their rare raises.', 'Ne le bluffez pas : il suivra. Misez gros vos bonnes mains, et croyez ses rares relances.') },
  prudent: { nom: tr('Cautious', 'Prudent'), pr: 0.42, pc: 0.35, net: 2, marge: 0.08, but: tr('Waits for good cards and gives up quickly.', 'Attend les bonnes cartes et abandonne vite.'), contre: tr('Steal their blinds and small pots. If they raise or keep betting, fold.', 'Volez ses blinds et ses petits pots. S’il relance ou insiste, couchez-vous.') },
  tete: { nom: tr('Hothead', 'Tête brûlée'), pr: 5, pc: 3, net: 1, marge: -0.05, but: tr('Raises nonstop and bluffs a lot. Timid players crack; losing a big pot makes them even wilder.', 'Relance sans arrêt et bluffe beaucoup. Il fait craquer les joueurs timides ; un gros pot perdu l’énerve encore plus.'), contre: tr('Let them bet for you: check your good hands and call more often than usual.', 'Laissez-le miser à votre place : checkez vos bonnes mains et suivez plus souvent que d’habitude.') },
  regulier: { nom: tr('Regular', 'Régulier'), pr: 0.65, pc: 0.6, net: 2, marge: 0.04, but: tr('Plays few hands and plays them well, but always the same way.', 'Joue peu de mains et les joue bien, mais toujours de la même façon.'), contre: tr('They almost always bet the flop after raising, then slow down. Call once, then take the pot away.', 'Il mise presque toujours le flop après avoir relancé, puis ralentit. Suivez un tour, reprenez le pot ensuite.') },
  semi: { nom: 'Semi-pro', pr: 1, pc: 1, net: 1.5, marge: 0.03, but: tr('Opens like the pros and guesses your hand from your bets.', 'Ouvre comme les pros et devine votre main d’après vos mises.'), contre: tr('Tell a consistent story: your bluffs should look like your good hands.', 'Racontez une histoire cohérente : vos bluffs doivent ressembler à vos bonnes mains.') },
  pro: { nom: 'Pro', pr: 1, pc: 1, net: 1.5, marge: 0.03, but: tr('Calculates how often to bluff and exploits your habits.', 'Dose ses bluffs par le calcul et exploite vos habitudes.'), contre: tr('Mix up your play. If you fold too much, they will bluff; if you call too much, they will only bet their good hands.', 'Variez votre jeu. Si vous vous couchez trop, il bluffera ; si vous suivez trop, il ne misera que ses bonnes mains.') }
};
export const TABLES = {
  decouverte: { name: tr('Starter', 'Découverte'), seats: ['novice', 'novice', 'novice', 'novice', 'prudent'], but: tr('Players who call too much. The place to learn to bet your good hands.', 'Des joueurs qui suivent trop. Pour apprendre à miser vos bonnes mains.') },
  club: { name: 'Club', seats: ['novice', 'prudent', 'tete', 'regulier', 'regulier'], but: tr('Very different characters, like in a real club. It is up to you to spot them.', 'Des caractères très différents, comme dans un vrai club. À vous de les reconnaître.') },
  semi: { name: 'Semi-pro', seats: ['tete', 'regulier', 'regulier', 'semi', 'semi'], but: tr('Few mistakes on the other side. Your own leaks start to cost you.', 'Peu d’erreurs en face. Vos propres fuites commencent à coûter.') },
  pro: { name: 'Pro', seats: ['semi', 'semi', 'pro', 'pro', 'pro'], but: tr('They read your bets and adapt to you. Breaking even is already a good result.', 'Ils lisent vos mises et s’adaptent à vous. Rester à l’équilibre est déjà un bon résultat.') }
};

const R = () => Math.random(), idsOf = p => p.cards.map(idOf);
const pick = q => { const t = q.reduce((a, b) => a + b, 0); let u = R() * t; for (let i = 0; i < q.length; i++) if ((u -= q[i]) < 0) return i; return q.length - 1; };
const tilt = (p, m) => p * m / (p * m + 1 - p);

/** Décision d'un adversaire : [action, montant]. vite : calcul allégé, quand personne ne regarde. */
export function botDecide(g, p, vite = false) {
  const T = PROFILES[p.type], L = legal(g, p);
  const to = x => ['raise', x >= L.maxTo * 0.8 ? L.maxTo : Math.max(L.minTo, Math.min(Math.round(x / g.sb) * g.sb, L.maxTo))];
  return g.street === 'preflop' ? preflop(g, p, T, L, to) : postflop(g, p, T, L, to, vite);
}
/** Énervement de la tête brûlée : 1 juste après un gros pot perdu, puis retombe. */
const rage = p => (p.type === 'tete' ? p.rage || 0 : 0);
/** À appeler en fin de main. */
export function afterHand(g) {
  remember(g);
  for (const p of g.players) { const lost = p.total - (g.result.winners.find(w => w.id === p.id)?.amount || 0); p.rage = lost > g.bb * 25 ? 1 : (p.rage || 0) * 0.7; }
}

function preflop(g, p, T, L, to) {
  const cls = CLASS[comboOf(...idsOf(p))], k = RANK[cls], pos = posOf(g, p), n = g.raises, free = L.canCheck, price = L.toCall / g.bb, no = () => [free ? 'check' : 'fold'];
  if (p.type === 'novice') {
    if (!n) return k < 0.05 && R() < 0.6 ? to(g.bb * (3 + Math.round(R() * 2) + g.limps)) : free ? ['check'] : k < 0.5 || R() < 0.06 ? ['call'] : ['fold'];
    if (k < 0.02 && R() < 0.5 && L.canRaise) return to(g.currentBet * 3);
    return k < (n > 1 ? 0.14 : 0.44) - Math.min(0.36, Math.max(0, price - 2) * 0.022) ? ['call'] : ['fold'];
  }
  let [, c, r] = preflopMix(situation(g, p), cls);
  if (bigPrice(g, p, L)) { // prix inhabituel : on compare ses chances à ce que coûte le suivi
    const foes = live(g).filter(o => o !== p && g.hist.some(h => h.i === o.id && h.a === 2)), own = idsOf(p);
    const eq = equityRanges(p.cards, [], foes.map(o => without(rangeOf(g, o.id), own)), 500), need = L.toCall / (pot(g) + L.toCall), deep = L.toCall < p.stack ? 0.04 : 0;
    if (eq > need + T.marge + deep) return L.canRaise && (k < 0.018 || eq > 0.68) ? to(g.currentBet * 2.4) : ['call'];
    return no();
  }
  const foe = n && g.aggr >= 0 ? styleOf(g.stats[g.aggr]) : null, m = !foe || p.type === 'prudent' || p.type === 'tete' ? 1 : foe.r ** (p.type === 'pro' ? 0.5 : 0.35);
  r = tilt(r, T.pr * m * (1 + 2 * rage(p))) ** T.net; c = tilt(c, T.pc * m) ** T.net;
  if (p.type === 'tete' && !n) r = Math.max(r, k < 0.55 ? 0.75 : 0.12);
  const f = Math.max(0, 1 - r - c) ** (p.type === 'tete' ? 1 : T.net), a = pick([f, c, r]);
  if (a === 2 && L.canRaise) {
    if (!n) return to(g.bb * ({ tete: 3 + R() * 2, prudent: 3, regulier: 2.5 + (R() < 0.3 ? 0.5 : 0) }[p.type] || 2.5) + g.limps * g.bb);
    const x = n === 1 ? (pos === 'SB' || pos === 'BB' ? 3.8 : 3.1) : 2.3, y = g.currentBet * x;
    return to(y > p.stack * 0.4 ? L.maxTo : y);
  }
  return a === 0 ? no() : [free ? 'check' : 'call'];
}

function postflop(g, p, T, L, to, vite) {
  const info = infoOf(g.board), i = comboOf(...idsOf(p)), x = context(g, p), s = info.pct[i], P = pot(g), facing = L.toCall > 0;
  const draw = info.fd[i] || info.sd[i] === 2, foes = live(g).filter(o => o !== p), river = g.street === 'river';
  const bet = k => to(P * k), raise = k => to(g.currentBet + (P + L.toCall) * k), no = () => [facing ? 'fold' : 'check'], go = () => [facing ? 'call' : 'check'];
  const act = (a, small = 0.33, big = 0.7) => (a === 0 ? no() : facing ? (a === 1 || !L.canRaise ? go() : raise(big)) : bet(a === 1 ? small : big));

  if (p.type === 'novice') { // suit avec n'importe quelle paire ; la taille de ses mises trahit sa main
    if (facing) return s > 0.96 && L.canRaise && R() < 0.7 ? raise(0.6) : s > 0.48 + 0.1 * Math.min(1.5, x.size) || draw || (info.sd[i] && x.size < 0.4) ? go() : R() < 0.12 ? go() : no();
    return s > 0.93 && R() < 0.75 ? bet(0.7 + R() * 0.4) : s > 0.8 && R() < 0.5 ? bet(0.3 + R() * 0.2) : R() < 0.06 ? bet(0.25) : ['check'];
  }
  const W = POST[ctxOf(g.street, facing)], f = features(info, i, x);
  if (p.type === 'prudent') {
    const a = pick(softmax(W, f, facing ? [-0.7, -0.6] : [-0.2, -0.3]));
    return a && !facing && s < 0.62 && !draw ? ['check'] : a === 2 && facing && s < 0.9 ? go() : act(a);
  }
  if (p.type === 'tete') {
    const e = 1 + rage(p), a = pick(softmax(W, f, facing ? [0.6 * e, 1.3 * e] : [0.7 * e, 1.7 * e]));
    return x.spr < 1.2 && a === 2 && L.canRaise ? to(L.maxTo) : act(a, 0.5, 0.7 + R() * 0.6);
  }
  if (p.type === 'regulier') {
    // il mise le flop par réflexe, lâche ensuite, et ne bluffe presque jamais la river ; il suit un peu plus ceux qui misent tout le temps
    const e = 0.8 * Math.log(Math.max(1, styleOf(g.stats[g.aggr]).b)), flop = g.street === 'flop';
    const a = pick(softmax(W, f, facing ? [e - (flop ? 0.45 : 0.95), e - (flop ? 0.6 : 1.4)] : flop && x.init ? [1.3, 0.9] : [-0.3, -0.4]).map(q => q ** 1.3));
    return a && river && !facing && s < 0.6 ? ['check'] : act(a);
  }

  // semi-pro et pro : que peuvent avoir les autres ?
  const own = idsOf(p), ranges = foes.map(o => without(rangeOf(g, o.id), own));
  if (p.type === 'pro' && foes.length === 1) {
    const q = foes[0], me = x.ip, st = g.stats[q.id], pair = (a, b) => (me ? [b, a] : [a, b]);
    const r = solve({ board: g.board, info, pot: P, bets: pair(p.bet, q.bet), stacks: pair(p.stack, q.stack), ranges: pair(rangeOf(g, p.id), ranges[0]), turn: me, hand: i, raises: g.raises,
      iters: vite ? 40 : 90, hands: vite ? 36 : 56, runs: vite ? 24 : 40, exploit: { fold: rate(st.fold, st.foldN, REF.fold, 6), p: 0.5 * st.foldN / (st.foldN + 12) } });
    if (r) {
      const best = Math.max(...r.acts.map(a => a.ev)), a = r.acts[pick(r.acts.map(a => (a.p < 0.08 || a.ev < best - 0.05 * P ? 0 : a.p)).map((v, j) => v || (r.acts[j].ev === best ? 0.01 : 0)))];
      return a.type === 'raise' ? (a.allin ? to(L.maxTo) : to(p.bet + a.amt)) : [a.type];
    }
  }
  const eq = equityRanges(p.cards, g.board, ranges, vite ? 250 : 700), q = softmax(W, f);
  if (facing) {
    const fair = 1 / (foes.length + 1), real = fair + (eq - fair) * (L.toCall >= p.stack ? 1 : SLOPE[g.board.length]) + (draw && x.spr > 2 ? 0.03 : 0) - L.toCall / (P + L.toCall);
    if (real > 0.06) q[0] = 0; else if (real < -0.02) { q[1] = 0; q[2] *= 0.4; }
    if (eq > 0.72) q[2] = Math.max(q[2], 0.5); else if (eq < 0.6 && eq > 0.35) q[2] *= 0.4;
  } else if (eq > 0.7) { q[0] = Math.min(q[0], 0.3); q[2] = Math.max(q[2], q[1]); } else if (eq > 0.38 && eq < 0.55) { q[1] *= 0.6; q[2] *= 0.35; }
  return act(pick(q), 0.35, river ? 0.75 : 0.66);
}
