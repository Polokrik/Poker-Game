// Le conseil : abattre maintenant ou attendre ? Calcul exact sur les cartes qui restent dans le jeu.
import { HAND_INDEX } from './cards.js';
import { boardCards, drawCards, holeCards } from './run.js';
import { bestPair, bestScore } from './score.js';

/** Espérance de la main si on retourne une carte de plus puis qu'on abat, contre abattre tout de suite. */
export function advise(run, pairIds = null) {
  // la carte cachée par le virus reste inconnue du conseiller aussi : elle rejoint les cartes à venir
  const hole = holeCards(run), all = boardCards(run), board = all.filter(c => c.id !== run.hidden);
  const unseen = drawCards(run).concat(all.filter(c => c.id === run.hidden));
  const chosen = pairIds && pairIds.length === 2 ? hole.filter(c => pairIds.includes(c.id)) : null;
  const best = (b, st) => (chosen ? bestScore(run, chosen, b, st) : bestPair(run, hole, b, st));
  const now = best(board, run.street);
  const out = { now: now.total, type: now.type, pair: (now.pair || chosen).map(c => c.id), wait: null, improve: 0, outs: 0, left: unseen.length };
  if (run.street < 2 && unseen.length) {
    let sum = 0;
    for (const c of unseen) {
      const n = best(board.concat(c), run.street + 1);
      sum += n.total;
      if (HAND_INDEX[n.type] > HAND_INDEX[now.type]) out.outs++;
    }
    out.wait = sum / unseen.length;
    out.improve = out.outs / unseen.length;
  }
  return out;
}

/** Ce qu'il faut marquer en moyenne par main restante. */
export const needPerHand = run => Math.max(0, run.target - run.score) / Math.max(1, run.hands);
