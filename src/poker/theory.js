// Ce que la théorie recommande : la fréquence de chaque action, et les faits qui l'expliquent (coach.js les met en mots).
// Les adversaires sont supposés « standard » : leurs mains sont celles des pros à la même place, jamais celles que suggèrent leurs habitudes.
//  - avant le flop : les fréquences des pros, resserrées quand la relance est plus grosse que la leur ;
//  - à deux : l'équilibre du tour d'enchères (solver.js), tempéré par ce que les pros font dans la même situation.
//    Un tour isolé ne voit pas toute la suite du coup : à valeur égale, l'habitude des pros départage. (Même idée que piKL, Jacob et al., 2022.)
//  - à trois ou plus, aucun équilibre n'est calculé : l'habitude des pros, corrigée par les chances et la cote.
import { POST } from './data.js';
import { catOf, fullDeck, cardKey, score } from './engine.js';
import { context, legal, live, posOf, pot, situation } from './game.js';
import { CLASS, comboOf, ctxOf, features, idOf, softmax } from './model.js';
import { RANK, equityRanges, infoOf, newStats, preflopMix, rangeOf, without } from './reads.js';
import { SLOPE, solve } from './solver.js';

const STD = newStats(), LAMBDA = 0.04;
/** Mise trop grosse pour s'en remettre aux habitudes : il faut comparer ses chances au prix. */
export const bigPrice = (g, p, L = legal(g, p)) => g.raises > 0 && (L.toCall > (p.stack + p.bet) * 0.22 || (g.raises === 1 && L.toCall > g.bb * 5.5));

/** Corrige les fréquences des pros q = [checker ou se coucher, petite mise ou suivre, grosse mise ou relancer] par les chances de gagner. real : ce que suivre rapporte, en part du pot final. */
export function temper(q, eq, facing, real) {
  if (facing) {
    if (real > 0.06) q[0] = 0; else if (real < -0.02) { q[1] = 0; q[2] *= 0.4; }
    if (eq > 0.72) q[2] = Math.max(q[2], 0.5); else if (eq < 0.6 && eq > 0.35) q[2] *= 0.4;
  } else if (eq > 0.7) { q[0] = Math.min(q[0], 0.3); q[2] = Math.max(q[2], q[1]); } else if (eq > 0.38 && eq < 0.55) { q[1] *= 0.6; q[2] *= 0.35; }
  return q;
}
/** Ce que suivre rapporte une fois compté le reste du coup : une main favorite gagne plus que son équité, une main dominée moins. */
export const realized = (eq, opps, L, P, p, street, draw, spr) => { const fair = 1 / (opps + 1); return fair + (eq - fair) * (L.toCall >= p.stack ? 1 : SLOPE[street]) + (draw && spr > 2 ? 0.03 : 0) - L.toCall / (P + L.toCall); };

const norm = acts => { const s = acts.reduce((t, a) => t + a.p, 0) || 1; acts.forEach(a => { a.p /= s; }); return acts; };

/**
 * L'analyse d'une décision, faite de nombres et de codes : elle se sauvegarde et se relit dans les deux langues.
 * kind : 'chart' (fréquences des pros), 'price' (grosse relance avant le flop), 'duel' ou 'multi' (après le flop).
 * acts : [{ type, p, to, k, allin, loss }]. p : fréquence ; to : montant total de la mise ; k : taille en part du pot ; loss : ce que l'action coûte, en part du pot.
 */
export function analyze(g, p, vite = false) {
  const L = legal(g, p), P = pot(g), pos = posOf(g, p), cls = CLASS[comboOf(...p.cards.map(idOf))], k = RANK[cls];
  const to = x => (x >= L.maxTo * 0.8 ? L.maxTo : Math.max(L.minTo, Math.min(Math.round(x / g.sb) * g.sb, L.maxTo)));
  const base = { pos, pot: P, toCall: L.toCall, need: L.toCall ? L.toCall / (P + L.toCall) : 0, allin: L.toCall >= p.stack || live(g).every(o => o === p || o.allin) };
  if (g.street !== 'preflop') return postflop(g, p, L, P, base, to, vite);

  const blind = pos === 'SB' || pos === 'BB', y = g.raises ? g.currentBet * (g.raises > 1 ? 2.3 : blind ? 4 : 3) : g.bb * ((blind ? 3 : 2.5) + g.limps), size = to(g.raises && y > (p.stack + p.bet) * 0.4 ? L.maxTo : y);
  const raise = q => (L.canRaise ? [{ type: 'raise', p: q, to: size, allin: size >= L.maxTo }] : []);
  Object.assign(base, { sit: situation(g, p), raises: g.raises, limps: g.limps, limped: g.hist.some(h => h.i === p.id && h.lim), ip: live(g).every(o => o === p || posOf(g, o) === 'SB') });
  if (L.canCheck) { const r = k < 0.15 ? 1 : k < 0.28 ? 0.35 : 0.1; return { ...base, kind: 'chart', free: true, acts: norm([{ type: 'check', p: 1 - r }, ...raise(r)]) }; }
  if (!g.raises && g.limps) {
    // des joueurs ont seulement suivi : on relance plus gros, avec les mains qu'on ouvrirait un siège plus tôt par joueur entré ; derrière eux, une main qui se joue bien peut suivre
    const seats = ['oUTG', 'oMP', 'oCO', 'oBTN'], i = pos === 'SB' ? 2 : seats.indexOf(base.sit), [, c0, r0] = preflopMix(base.sit, cls), r = preflopMix(seats[Math.max(0, i - g.limps)], cls)[2];
    const [a, b] = p.cards, c = pos === 'SB' ? 1 : i > 1 && (a.r === b.r || a.s === b.s) ? 0.8 : 0, part = c && k > 0.04 ? 0.35 : 0, call = Math.max(0, c0 + r0 - r) * c + r * part;
    return { ...base, kind: 'chart', acts: norm([{ type: 'fold', p: Math.max(0, 1 - r - call + r * part) }, { type: 'call', p: call }, ...raise(r * (1 - part))]) };
  }
  if (!bigPrice(g, p, L)) {
    // les pros de l'échantillon relancent à 2,25 ou 2,5 blinds : plus c'est cher, moins on suit
    const cher = g.raises === 1 ? Math.min(1, (2.75 * g.bb / g.currentBet) ** 2) : 1, [, c0, r0] = preflopMix(base.sit, cls), t = (q, m) => q * m / (q * m + 1 - q), c = t(c0, cher), r = r0 * (0.5 + cher / 2);
    return { ...base, kind: 'chart', acts: norm([{ type: 'fold', p: Math.max(0, 1 - c - r) }, { type: 'call', p: c }, ...raise(r)]) };
  }
  const own = p.cards.map(idOf), foes = live(g).filter(o => o !== p && g.hist.some(h => h.i === o.id && h.a === 2));
  const eq = equityRanges(p.cards, [], foes.map(o => without(rangeOf(g, o.id, STD), own)), vite ? 500 : 2000), gain = eq - base.need - (base.allin ? 0 : 0.04), q = 1 / (1 + Math.exp(-gain / 0.015)), fort = L.canRaise && !base.allin && (k < 0.018 || eq > 0.68) ? 0.8 : 0;
  const loss = gain * (P + L.toCall) / P;
  return { ...base, kind: 'price', eq, acts: norm([{ type: 'fold', p: 1 - q, loss: Math.max(0, loss) }, { type: 'call', p: q * (1 - fort), loss: Math.max(0, -loss) }, ...raise(q * fort)]) };
}

/** Quand suivre met fin aux enchères, il n'y a plus d'habitude qui tienne : seulement les chances et le prix. */
function closing(a) {
  const f = a.acts.find(x => x.type === 'fold'), c = a.acts.find(x => x.type === 'call');
  if (!a.facing || !(a.allin || (a.street === 5 && a.kind === 'duel'))) return a;
  const s = f.p + c.p, gain = a.eq - a.need, q = 1 / (1 + Math.exp(-gain / 0.02)), v = gain * (a.pot + a.toCall) / a.pot;
  f.p = s * (1 - q); c.p = s * q; f.loss = Math.max(0, v); c.loss = Math.max(0, -v);
  return a;
}
function postflop(g, p, L, P, base, to, vite) {
  const own = p.cards.map(idOf), me = comboOf(...own), info = infoOf(g.board), x = context(g, p), facing = L.toCall > 0, foes = live(g).filter(o => o !== p), n = g.board.length;
  const R = foes.map(o => without(rangeOf(g, o.id, STD), own)), eq = equityRanges(p.cards, g.board, R, vite ? 300 : 1200), aggr = foes.find(o => o.id === g.aggr);
  // part des mains adverses déjà battues ; à plusieurs, il faut les battre tous
  const ahead = R.reduce((t, w) => { let s = 0, a = 0; for (let i = 0; i < w.length; i++) if (w[i]) { a += w[i]; s += w[i] * (info.val[i] < info.val[me] ? 1 : info.val[i] === info.val[me] ? 0.5 : 0); } return t * (a ? s / a : 0.5); }, 1);
  const prev = { 4: 'flop', 5: 'turn' }[n], outs = n < 5 && (info.fd[me] || info.sd[me]) ? countOuts(p.cards, g.board) : 0;
  const f = { ...base, eq, ahead, outs, opps: x.opps, ip: x.ip, init: x.init, foe: aggr ? 1 : 0, spoke: aggr && g.hist.some(h => h.i === aggr.id && h.s === g.street) ? 1 : 0, spr: x.spr, street: n, facing, raised: g.raises > 1,
    passed: !!prev && !g.hist.some(h => h.s === prev && h.a > 0), wet: +(info.mono || new Set(g.board.map(c => c.s)).size < n), mdf: facing ? Math.max(0, 1 - foes.reduce((m, o) => Math.max(m, o.bet), 0) / P) : null };
  const raw = softmax(POST[ctxOf(g.street, facing)], features(info, me, x)), real = facing ? realized(eq, foes.length, L, P, p, n, outs > 7, x.spr) : 0, raise = k => g.currentBet + (P + L.toCall) * k;
  if (foes.length === 1) {
    // face à une mise, le prix corrige d'abord l'habitude des pros : bien payé, on ne se couche pas
    const prior = (facing ? temper(raw, eq, true, real) : raw).map(v => v + 0.005), q = foes[0], pair = (a, b) => (x.ip ? [b, a] : [a, b]);
    const s = solve({ board: g.board, info, pot: P, bets: pair(p.bet, q.bet), stacks: pair(p.stack, q.stack), ranges: pair(rangeOf(g, p.id, STD), R[0]), turn: x.ip, hand: me, raises: g.raises,
      iters: vite ? 40 : 100, hands: vite ? 40 : 100, runs: vite ? 24 : 120, sizes: { bet: n === 5 ? [1 / 3, 2 / 3, 1] : [1 / 3, 2 / 3], raise: [2 / 3] } });
    if (s) {
      const best = Math.max(...s.acts.map(a => a.ev)), group = a => (a.type === 'raise' ? (facing || a.k >= 0.5 ? 2 : 1) : a.type === 'call' ? 1 : 0), sum = [0, 0, 0], many = [0, 0, 0];
      s.acts.forEach(a => { sum[group(a)] += a.p; many[group(a)]++; });
      const acts = s.acts.map(a => { const i = group(a), part = (a.p + 0.05) / (sum[i] + 0.05 * many[i]), loss = (best - a.ev) / P; return { type: a.type, k: a.k, allin: a.allin, to: a.type === 'raise' ? (a.allin ? L.maxTo : to(p.bet + a.amt)) : undefined, loss, p: prior[i] * part * Math.exp(-loss / LAMBDA) }; });
      return closing({ ...f, kind: 'duel', adv: s.adv(), acts: norm(acts) });
    }
  }
  const q = temper(raw, eq, facing, real), cost = real * (P + L.toCall) / P, bet = (k, w) => ({ type: 'raise', k, p: w, to: to(raise(k)), allin: to(raise(k)) >= L.maxTo });
  return closing({ ...f, kind: 'multi', acts: norm(facing ? [{ type: 'fold', p: q[0], loss: Math.max(0, cost) }, { type: 'call', p: q[1] + (L.canRaise ? 0 : q[2]), loss: Math.max(0, -cost) }, ...(L.canRaise ? [bet(2 / 3, q[2])] : [])] : [{ type: 'check', p: q[0] }, ...(L.canRaise ? [bet(1 / 3, q[1]), bet(2 / 3, q[2])] : [])]) });
}

/** Cartes qui complètent une quinte ou une couleur, sans que le board la donne à tout le monde. */
function countOuts(cards, board) {
  const seen = new Set([...cards, ...board].map(cardKey)), now = catOf(score([...cards, ...board]));
  return fullDeck().filter(c => { if (seen.has(cardKey(c))) return false; const v = score([...cards, ...board, c]), k = catOf(v); return (k === 4 || k === 5 || k === 8) && k > now && (board.length < 4 || v > score([...board, c])); }).length;
}

/** L'action retenue : la plus fréquente, puis sa taille la plus fréquente. */
export function choice(a) {
  const by = {}; for (const x of a.acts) by[x.type] = (by[x.type] || 0) + x.p;
  const [type, p] = Object.entries(by).sort((x, y) => y[1] - x[1])[0], act = a.acts.filter(x => x.type === type).sort((x, y) => y.p - x.p)[0];
  return { ...act, p, by };
}
