// Le conseil : abattre maintenant ou attendre ? Calcul exact sur les cartes qui restent dans le jeu.
import { allPairs, bestPair, bestScore, speedOf } from './score.js';
import { boardCards, drawCards, holeCards } from './run.js';
import { candidates } from './cards.js';
import { HAND_INDEX } from './cards.js';

/** Espérance de la main si on retourne une carte de plus puis qu'on abat, contre abattre tout de suite. */
export function advise(run, pairIds = null) {
  const hole = holeCards(run), board = boardCards(run), unseen = drawCards(run);
  if (run.hidden) unseen.push(board.find(c => c.id === run.hidden));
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

/** Probabilité (approchée) du score nécessaire : utile au simulateur d'équilibrage. */
export const needPerHand = run => Math.max(0, run.target - run.score) / Math.max(1, run.hands);
export { allPairs, candidates, speedOf };
