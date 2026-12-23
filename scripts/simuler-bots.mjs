// Fait jouer les adversaires entre eux et mesure leur niveau.
//   node scripts/simuler-bots.mjs <mains> <profil,profil,...> (six profils)
//   --vite : calcul allégé du Pro ; --heros : compte à part le premier siège, pour comparer les tables
// Donne en double : la même donne est rejouée six fois en tournant le bouton, chacun reçoit donc les mêmes cartes à chaque place.
// Le résultat est en grosses blinds gagnées pour 100 mains, avec sa marge d'erreur à 95 %.
import { PROFILES, afterHand, botDecide } from '../src/poker/bots.js';
import { fullDeck, shuffle } from '../src/poker/engine.js';
import { act, newGame, startHand } from '../src/poker/game.js';

const hands = +process.argv[2] || 2000, types = (process.argv[3] || 'novice,prudent,tete,regulier,semi,pro').split(',');
const S = {}, add = (k, v) => { const s = S[k] ||= { n: 0, x: 0, xx: 0, ms: 0, d: 0, st: { n: 0, vpip: 0, pfr: 0, bet: 0, betN: 0, fold: 0, foldN: 0, show: 0, showN: 0 } }; if (v !== undefined) { s.n++; s.x += v; s.xx += v * v; } return s; };
let g, deck, sum = {}; const vite = process.argv.includes('--vite'), hero = process.argv.includes('--heros'), nom = p => (hero && !p.id ? 'heros' : p.type), noms = types.map((t, i) => (hero && !i ? 'heros' : t));
for (let h = 0; h < hands; h++) {
  if (h % 180 === 0) { if (g) g.players.forEach(p => { for (const k in g.stats[p.id]) add(nom(p)).st[k] += g.stats[p.id][k]; }); g = newGame(types.slice(1)); g.players[0].type = types[0]; }
  g.players.forEach(p => { p.stack = 2000; });
  if (h % 6 === 0) { deck = shuffle(fullDeck()); sum = {}; }
  startHand(g, deck);
  while (!g.over) { const p = g.players[g.toAct], t = performance.now(), a = botDecide(g, p, vite); const s = add(nom(p)); s.ms += performance.now() - t; s.d++; act(g, p, ...a); }
  afterHand(g);
  g.players.forEach(p => { sum[nom(p)] = (sum[nom(p)] || 0) + (p.stack - 2000) / g.bb / 6 / noms.filter(t => t === nom(p)).length; });
  if (h % 6 === 5) for (const t in sum) add(t, sum[t]);
}
g.players.forEach(p => { for (const k in g.stats[p.id]) add(nom(p)).st[k] += g.stats[p.id][k]; });
console.log(JSON.stringify(Object.fromEntries(Object.entries(S).map(([k, s]) => [k, s]))));
