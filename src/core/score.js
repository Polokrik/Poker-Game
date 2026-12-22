// Calcul d'un abattage. Fonction pure : elle renvoie le détail pas à pas, que l'interface rejoue en animation.
import { candidates, cardPoints } from './cards.js';
import { EXTS } from './extensions.js';
import { VIRUSES, handLevel } from './items.js';

// Un raccourci agit comme l'extension située à sa gauche (en chaîne)
export function resolveExt(run, i) {
  let k = i;
  while (k >= 0 && run.exts[k].id === 'raccourci') k--;
  return k < 0 ? null : run.exts[k];
}

export function evalOpts(run) {
  const o = {};
  run.exts.forEach((e, i) => { const s = resolveExt(run, i); if (s && !e.off) Object.assign(o, EXTS[s.id].opts); });
  if (run.virusOn && VIRUSES[run.virus.id].bad) o.bad = c => isBad(run, c);
  return o;
}

export function speedOf(run) {
  if (run.virusOn) { const f = VIRUSES[run.virus.id].speed; if (f) return f(run); }
  return run.speed;
}

export const isBad = (run, c) => !!(run.virusOn && VIRUSES[run.virus.id].bad?.(c, run.virus));

function scoreOne(run, cand, pair, board, street, exp, rnd) {
  const steps = [], base = handLevel(run, cand.type);
  let pts = base.pts, mult = base.mult, ko = 0;
  steps.push({ k: 'base', type: cand.type, lvl: base.lvl, pts, mult });
  const x = { run, type: cand.type, scoring: cand.cards, pair, board, street, exp, ...rnd };
  const zero = run.virusOn && VIRUSES[run.virus.id].zero?.(cand.type, run);
  if (zero) { steps.push({ k: 'zero' }); return { type: cand.type, cards: cand.cards, steps, total: 0, pts: 0, mult: 0, ko: 0, x }; }
  const add = (eff, step) => {
    if (!eff) return;
    if (eff.pts) pts += eff.pts;
    if (eff.mult) mult += eff.mult;
    if (eff.x) mult *= eff.x;
    if (eff.ko) ko += eff.ko;
    steps.push({ ...step, eff, pts, mult });
  };
  const active = run.exts.map((e, i) => (e.off ? null : resolveExt(run, i))).map((s, i) => s && { s, d: EXTS[s.id], i });
  for (const c of cand.cards) {
    if (isBad(run, c)) { steps.push({ k: 'bad', id: c.id, pts, mult }); continue; }
    let times = 1; const by = [];
    for (const a of active) if (a?.d.again) { const n = a.d.again(c, x, a.s); for (let j = 0; j < n; j++) { times++; by.push(a.i); } }
    for (let t = 0; t < times; t++) {
      if (t > 0) steps.push({ k: 'again', i: by[t - 1], id: c.id, pts, mult });
      add({ pts: cardPoints(c) }, { k: 'card', id: c.id });
      if (c.x === 'zip') add({ pts: 40 }, { k: 'card', id: c.id });
      if (c.x === 'exe') add({ mult: 6 }, { k: 'card', id: c.id });
      if (c.x === 'dat') add({ ko: 2 }, { k: 'card', id: c.id });
      if (c.x === 'tmp') add({ x: 2 }, { k: 'card', id: c.id });
      for (const a of active) if (a?.d.card) add(a.d.card(c, x, a.s), { k: 'ext', i: a.i, id: c.id });
    }
  }
  for (const a of active) if (a?.d.hand) add(a.d.hand(x, a.s), { k: 'ext', i: a.i });
  const speed = speedOf(run)[street];
  steps.push({ k: 'speed', x: speed, street, pts, mult });
  return { type: cand.type, cards: cand.cards, steps, pts, mult, speed, ko, total: Math.floor(pts * mult * speed), x };
}

const EXPECT = { int: () => 0, chance: () => false };

/** Meilleure lecture possible (en espérance) de ces deux cartes avec ce board. */
export function bestScore(run, pair, board, street) {
  let top = null;
  for (const c of candidates(pair.concat(board), evalOpts(run))) {
    const s = scoreOne(run, c, pair, board, street, true, EXPECT);
    if (!top || s.total > top.total) top = s;
  }
  return top;
}

/** Score réel : même combinaison que l'aperçu, mais les effets aléatoires sont tirés. */
export function realScore(run, pair, board, street, rnd) {
  const b = bestScore(run, pair, board, street);
  return scoreOne(run, { type: b.type, cards: b.cards }, pair, board, street, false, rnd);
}

export function allPairs(cards) {
  const out = [];
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) out.push([cards[i], cards[j]]);
  return out;
}
export function bestPair(run, hole, board, street) {
  let top = null;
  for (const p of allPairs(hole)) { const s = bestScore(run, p, board, street); if (!top || s.total > top.total) top = { ...s, pair: p }; }
  return top;
}
