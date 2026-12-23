// Moteur de partie Texas Hold'em à 6 joueurs (cash game, rebuy automatique des bots).
// Aucune dépendance au DOM : testable sous Node.
import { tr } from '../lang.js';
import { cardKey, fullDeck, handText, score, shuffle } from './engine.js';
import { sitOf } from './model.js';
import { newStats } from './reads.js';

const POS_BY_OFFSET = ['BTN', 'SB', 'BB', 'UTG', 'MP', 'CO'];
export const POS_NAMES = tr(
  { BTN: 'Button', SB: 'Small blind', BB: 'Big blind', UTG: 'Under the gun', MP: 'Middle position', CO: 'Cutoff' },
  { BTN: 'Bouton', SB: 'Petite blind', BB: 'Grosse blind', UTG: 'Premier à parler', MP: 'Milieu', CO: 'Avant le bouton' });
const BOT_NAMES = ['Alice', 'Bruno', 'Chloé', 'Dan', 'Eva'];

/** types : le profil des cinq adversaires, dans l'ordre des places (voir PROFILES dans bots.js). */
export function newGame(types = [], stack = 2000, bb = 20) {
  const players = [{ id: 0, name: '', human: true }].concat(
    BOT_NAMES.map((n, i) => ({ id: i + 1, name: n, human: false, type: types[i] || 'novice' })));
  players.forEach(p => { p.stack = stack; p.cards = []; p.bet = 0; p.total = 0; p.folded = false; p.allin = false; p.acted = false; });
  return { bb, sb: bb / 2, startStack: stack, players, button: Math.floor(Math.random() * 6), hand: 0, board: [], street: 'idle', over: true, log: [], currentBet: 0, minRaise: bb, toAct: -1, result: null, hist: [], stats: players.map(newStats) };
}

const seatAt = (g, i) => g.players[((i % 6) + 6) % 6];
export const posOf = (g, p) => POS_BY_OFFSET[(p.id - g.button + 6) % 6];
export const pot = g => g.players.reduce((s, p) => s + p.total, 0);
export const live = g => g.players.filter(p => !p.folded);
const canAct = g => g.players.filter(p => !p.folded && !p.allin);

/* ---------- Ce qui s'est passé, en mots ----------
   La partie ne garde que des codes (p.last, g.log, la valeur des mains) : elle se relit dans les deux langues. */
const say = (g, ...e) => { g.log.push(e); };
export const nameOf = p => (p.human ? tr('You', 'Vous') : p.name);
const DID = tr({ fold: 'Folded', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All-in' }, { fold: 'Couché', check: 'Check', call: 'Suit', bet: 'Mise', raise: 'Relance', allin: 'Tapis' });
export const lastText = p => DID[p.last] ?? p.last.replace(/ \d+$/, ''); // du texte : sauvegarde de la version 2.0
export const winText = hand => (typeof hand === 'number' ? handText(hand) : hand); // du texte : sauvegarde de la version 2.0
/** Une ligne du journal. Le verbe s'accorde : « Alice calls », « You call ». */
export function logText(g, e) {
  if (typeof e === 'string') return e;
  const [k, i, n, x, y] = e, p = g.players[i], who = (they, you, il, vous) => `${nameOf(p)} ${p.human ? tr(you, vous) : tr(they, il)}`, all = x ? tr(' (all-in)', ' (tapis)') : '';
  switch (k) {
    case 'blinds': { const o = g.players[x], bb = o.human ? tr('you', 'vous') : o.name; return who('posts', 'post', 'poste', 'postez') + tr(` the small blind (${n}), ${bb} the big blind (${y}).`, ` la petite blind (${n}), ${bb} la grosse (${y}).`); }
    case 'board': return `${['Flop', 'Turn', 'River'][i]}${tr(':', ' :')} ${n.map(c => `[${c}]`).join(' ')}`;
    case 'fold': return who('folds', 'fold', 'se couche', 'vous couchez') + '.';
    case 'check': return who('checks', 'check', 'checke', 'checkez') + '.';
    case 'call': return `${who('calls', 'call', 'suit', 'suivez')} ${n}${all}.`;
    case 'bet': return `${who('bets', 'bet', 'mise', 'misez')} ${n}${all}.`;
    case 'raise': return `${who('raises to', 'raise to', 'relance à', 'relancez à')} ${n}${all}.`;
    case 'back': return `${who('takes back', 'take back', 'reprend', 'reprenez')} ${n}${tr(', which nobody called.', ', que personne n’a suivi.')}`;
    case 'steal': return `${who('wins', 'win', 'remporte', 'remportez')} ${n}${tr(' without a showdown.', ' sans abattage.')}`;
    case 'win': return `${who('wins', 'win', 'gagne', 'gagnez')} ${n}${tr(':', ' :')} ${handText(x).toLowerCase()}.`;
  }
}

function post(g, p, amt) {
  amt = Math.min(amt, p.stack);
  p.stack -= amt; p.bet += amt; p.total += amt;
  if (p.stack === 0) p.allin = true;
  return amt;
}

export function startHand(g, deck = shuffle(fullDeck())) {
  g.hand++;
  g.players.forEach(p => {
    if (p.stack <= 0) { p.stack = g.startStack; p.rebuys = (p.rebuys || 0) + 1; }
    p.cards = []; p.bet = 0; p.total = 0; p.folded = false; p.allin = false; p.acted = false; p.shown = false; p.last = '';
  });
  g.button = (g.button + 1) % 6;
  g.deck = deck.slice();
  g.board = []; g.result = null; g.over = false; g.log = []; g.hist = []; g.opener = -1; g.limps = 0; g.aggr = -1;
  g.stats.forEach(s => { s.n++; });
  g.street = 'preflop';
  const sb = seatAt(g, g.button + 1), bb = seatAt(g, g.button + 2);
  post(g, sb, g.sb); post(g, bb, g.bb);
  say(g, 'blinds', sb.id, sb.bet, bb.id, bb.bet);
  for (let r = 0; r < 2; r++) for (let i = 1; i <= 6; i++) seatAt(g, g.button + i).cards.push(g.deck.pop());
  g.players.forEach(p => p.cards.sort((a, b) => b.r - a.r));
  g.currentBet = g.bb; g.minRaise = g.bb; g.raises = 0;
  g.toAct = seatAt(g, g.button + 3).id;
  if (g.players[g.toAct].allin) nextActor(g, g.toAct);
  return g;
}

export function legal(g, p) {
  const toCall = Math.min(g.currentBet - p.bet, p.stack);
  const others = canAct(g).filter(o => o !== p).length;
  const canRaise = p.stack > g.currentBet - p.bet && others > 0;
  const maxTo = p.bet + p.stack;
  const minTo = Math.min(g.currentBet + g.minRaise, maxTo);
  return { toCall, canCheck: toCall === 0, canRaise, minTo, maxTo };
}

// type: 'fold' | 'check' | 'call' | 'raise' (amount = montant total de la mise sur ce tour)
export function act(g, p, type, amount) {
  if (g.over || g.toAct !== p.id) throw new Error('act: not this player’s turn');
  const L = legal(g, p);
  if (type === 'check' && !L.canCheck) type = 'call';
  if (type === 'raise' && !L.canRaise) type = L.canCheck ? 'check' : 'call';
  if (type === 'call' && L.toCall === 0) type = 'check';
  record(g, p, type, amount, L);
  if (type === 'fold') { p.folded = true; p.last = 'fold'; say(g, 'fold', p.id); }
  else if (type === 'check') { p.last = 'check'; say(g, 'check', p.id); }
  else if (type === 'call') {
    const paid = post(g, p, L.toCall);
    p.last = p.allin ? 'allin' : 'call';
    say(g, 'call', p.id, paid, p.allin);
  } else if (type === 'raise') {
    let to = Math.max(L.minTo, Math.min(Math.round(amount), L.maxTo));
    const size = to - g.currentBet;
    const verb = g.currentBet === 0 ? 'bet' : 'raise';
    post(g, p, to - p.bet); g.raises++;
    p.last = p.allin ? 'allin' : verb;
    const full = size >= g.minRaise;
    if (full) g.minRaise = size;
    g.currentBet = Math.max(g.currentBet, p.bet);
    g.players.forEach(o => { if (o !== p && !o.folded && !o.allin && (full || o.bet < g.currentBet)) o.acted = false; });
    say(g, verb, p.id, p.bet, p.allin);
  }
  p.acted = true;
  g.trail = { id: p.id, last: p.last, bet: p.bet }; // ce que l’écran montre avant de ramasser les mises
  return advance(g, p);
}

/** Ce que la table voit d'un joueur au moment où il parle après le flop : voir features() dans model.js. */
export function context(g, p) {
  const others = live(g).filter(o => o !== p), P = pot(g), order = o => (o.id - g.button + 5) % 6;
  return { size: Math.max(0, g.currentBet - p.bet) / P, ip: +others.every(o => order(o) < order(p)), init: +(g.aggr === p.id), opps: others.length, spr: Math.min(p.stack, Math.max(...others.map(o => o.stack))) / P };
}
export const situation = (g, p) => sitOf(posOf(g, p), g.raises, g.opener < 0 ? null : posOf(g, g.players[g.opener]), g.opener === p.id);

/** Journal public de la main (g.hist) et habitudes de chacun (g.stats) : c'est tout ce dont les adversaires se servent. */
function record(g, p, type, amount, L) {
  const s = g.stats[p.id], h = { i: p.id, s: g.street, a: type === 'fold' ? 0 : type === 'raise' ? 2 : 1 };
  if (g.street === 'preflop') {
    h.k = situation(g, p);
    if (type === 'check') h.f = 1; else if (type === 'call' && !g.raises && posOf(g, p) !== 'SB') { h.lim = 1; }
    const deja = g.hist.filter(x => x.i === p.id && !x.f && x.a);
    if (h.a && !h.f && !deja.length) s.vpip++;
    if (h.a === 2 && !deja.some(x => x.a === 2)) s.pfr++;
    if (type === 'call' && !g.raises) g.limps++;
    if (type === 'raise' && !g.raises) g.opener = p.id;
  } else {
    h.x = context(g, p);
    if (h.x.size) { s.foldN++; if (type === 'fold') s.fold++; } else {
      s.betN++; if (type === 'raise') s.bet++;
      h.a = type !== 'raise' ? 0 : Math.max(L.minTo, Math.min(amount, L.maxTo)) / pot(g) < 0.5 ? 1 : 2;
    }
  }
  if (type === 'raise') g.aggr = p.id;
  g.hist.push(h);
}

function nextActor(g, from) {
  for (let i = 1; i <= 6; i++) {
    const o = seatAt(g, from + i);
    if (!o.folded && !o.allin && (!o.acted || o.bet < g.currentBet)) { g.toAct = o.id; return true; }
  }
  return false;
}

function advance(g, last) {
  if (live(g).length === 1) return finishUncontested(g);
  if (nextActor(g, last.id)) return 'continue';
  // tour d'enchères terminé
  g.players.forEach(p => { p.bet = 0; p.acted = false; if (!p.folded && !p.allin) p.last = ''; });
  g.currentBet = 0; g.minRaise = g.bb; g.raises = 0;
  while (true) {
    if (g.street === 'river') return showdown(g);
    const next = { preflop: 'flop', flop: 'turn', turn: 'river' }[g.street];
    g.street = next;
    const n = next === 'flop' ? 3 : 1;
    for (let i = 0; i < n; i++) g.board.push(g.deck.pop());
    say(g, 'board', g.board.length - 3, g.board.map(cardKey));
    if (canAct(g).length >= 2) {
      g.toAct = -1;
      const start = g.button;
      for (let i = 1; i <= 6; i++) { const o = seatAt(g, start + i); if (!o.folded && !o.allin) { g.toAct = o.id; break; } }
      return 'continue';
    }
    // tout le monde (sauf éventuellement un joueur) est à tapis : on déroule le board
  }
}

export function sidePots(players) {
  const levels = [...new Set(players.filter(p => p.total > 0).map(p => p.total))].sort((a, b) => a - b);
  const pots = []; let prev = 0;
  for (const L of levels) {
    const amount = players.reduce((s, p) => s + Math.max(0, Math.min(p.total, L) - prev), 0);
    const eligible = players.filter(p => !p.folded && p.total >= L);
    if (amount > 0) { if (eligible.length) pots.push({ amount, eligible }); else if (pots.length) pots[pots.length - 1].amount += amount; }
    prev = L;
  }
  return pots;
}

/** La part d'une mise que personne n'a suivie revient à son auteur : elle ne fait pas partie du pot. */
function refund(g) {
  const [a, b] = g.players.slice().sort((x, y) => y.total - x.total), extra = a.total - b.total;
  if (extra <= 0 || a.folded) return;
  a.stack += extra; a.total -= extra;
  if (g.street !== 'preflop' || extra > g.bb) say(g, 'back', a.id, extra);
}

function finishUncontested(g) {
  refund(g);
  const w = live(g)[0], amount = pot(g);
  w.stack += amount;
  g.players.forEach(p => { p.bet = 0; });
  g.over = true; g.street = 'done'; g.toAct = -1;
  g.result = { showdown: false, winners: [{ id: w.id, amount, hand: null }], pots: [amount] };
  say(g, 'steal', w.id, amount);
  return 'over';
}

function showdown(g) {
  refund(g);
  const contenders = live(g);
  const vals = {};
  contenders.forEach(p => { vals[p.id] = score(p.cards.concat(g.board)); p.shown = true; });
  const pots = sidePots(g.players);
  const won = {};
  for (const sp of pots) {
    let top = null, ws = [];
    sp.eligible.forEach(p => {
      if (top === null || vals[p.id] > top) { top = vals[p.id]; ws = [p]; } else if (vals[p.id] === top) ws.push(p);
    });
    const share = Math.floor(sp.amount / ws.length);
    let rest = sp.amount - share * ws.length;
    ws.sort((a, b) => ((a.id - g.button + 6) % 6) - ((b.id - g.button + 6) % 6));
    ws.forEach(p => { const extra = rest > 0 ? 1 : 0; rest -= extra; won[p.id] = (won[p.id] || 0) + share + extra; });
  }
  g.players.forEach(p => { p.bet = 0; });
  const winners = Object.entries(won).map(([id, amount]) => ({ id: +id, amount, hand: vals[id] }));
  winners.forEach(w => { g.players[w.id].stack += w.amount; say(g, 'win', w.id, w.amount, w.hand); });
  g.over = true; g.street = 'done'; g.toAct = -1;
  g.result = { showdown: true, winners, pots: pots.map(p => p.amount), hands: Object.fromEntries(contenders.map(p => [p.id, vals[p.id]])) };
  return 'over';
}
