// Cartes et combinaisons. r : 0 (deux) à 12 (as). s : pique, cœur, carreau, trèfle.
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R', 'A'];
export const RANK_NAMES = ['Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Valet', 'Dame', 'Roi', 'As'];
export const SUITS = ['s', 'h', 'd', 'c'];
export const SUIT = {
  s: { sym: '♠', nom: 'pique', pl: 'piques', rouge: false },
  h: { sym: '♥', nom: 'cœur', pl: 'cœurs', rouge: true },
  d: { sym: '♦', nom: 'carreau', pl: 'carreaux', rouge: true },
  c: { sym: '♣', nom: 'trèfle', pl: 'trèfles', rouge: false }
};
export const isFace = c => c.r >= 9 && c.r <= 11;
export const cardPoints = c => (c.r === 12 ? 11 : c.r >= 9 ? 10 : c.r + 2);
export const cardName = c => `${RANK_NAMES[c.r]} de ${SUIT[c.s].nom}`;

// Points et mult de base, puis gain par niveau. L'ordre du tableau est l'ordre de force.
export const HANDS = [
  { id: 'haute',    nom: 'Carte haute',   pts: 5,   mult: 1,  lp: 10, lm: 1 },
  { id: 'paire',    nom: 'Paire',         pts: 10,  mult: 2,  lp: 15, lm: 1 },
  { id: 'double',   nom: 'Double paire',  pts: 20,  mult: 2,  lp: 20, lm: 1 },
  { id: 'brelan',   nom: 'Brelan',        pts: 30,  mult: 4,  lp: 20, lm: 2 },
  { id: 'quinte',   nom: 'Quinte',        pts: 50,  mult: 6,  lp: 30, lm: 2 },
  { id: 'couleur',  nom: 'Couleur',       pts: 55,  mult: 6,  lp: 30, lm: 2 },
  { id: 'full',     nom: 'Full',          pts: 60,  mult: 7,  lp: 30, lm: 2 },
  { id: 'carre',    nom: 'Carré',         pts: 80,  mult: 10,  lp: 35, lm: 3 },
  { id: 'qflush',   nom: 'Quinte flush',  pts: 120, mult: 14, lp: 45, lm: 4 },
  { id: 'royale',   nom: 'Quinte royale', pts: 150, mult: 18, lp: 50, lm: 5 },
  { id: 'cinq',     nom: 'Quintuplé',     pts: 150, mult: 18, lp: 50, lm: 5, secret: true }
];
export const HAND_INDEX = Object.fromEntries(HANDS.map((h, i) => [h.id, i]));

// À rang égal, on préfère les cartes modifiées (elles rapportent plus), jamais les infectées.
const worthOf = bad => c => cardPoints(c) + (c.x ? 50 : 0) - (bad?.(c) ? 100 : 0);

function straightIn(cards, need, worth) {
  const at = new Array(14).fill(null); // at[0] = as bas, at[1] = deux ... at[13] = as haut
  for (const c of cards) {
    if (!at[c.r + 1] || worth(c) > worth(at[c.r + 1])) at[c.r + 1] = c;
  }
  at[0] = at[13];
  for (let hi = 13; hi >= need - 1; hi--) {
    let n = 0;
    while (n < 5 && hi - n >= 0 && at[hi - n]) n++;
    // un as ne peut pas compter deux fois (cas 4 cartes : A-2-3-4 est valable)
    if (n >= need) return { cards: at.slice(hi - n + 1, hi + 1), hi };
  }
  return null;
}

/**
 * Toutes les combinaisons réalisables avec 5 à 7 cartes, la meilleure sélection pour chaque type.
 * opts.four : quintes et couleurs possibles avec 4 cartes ; opts.merge : rouges ensemble, noirs ensemble.
 */
export function candidates(cards, opts = {}) {
  const need = opts.four ? 4 : 5, out = [], worth = worthOf(opts.bad);
  const byRank = {};
  for (const c of cards) (byRank[c.r] ||= []).push(c);
  const groups = Object.values(byRank);
  for (const g of groups) if (g.length > 1) g.sort((a, b) => worth(b) - worth(a));
  groups.sort((a, b) => b[0].r - a[0].r);
  const push = (type, cs) => out.push({ type, cards: cs });

  const five = groups.find(g => g.length >= 5), quads = groups.find(g => g.length >= 4);
  const trips = groups.find(g => g.length >= 3), pairs = groups.filter(g => g.length >= 2);
  if (five) push('cinq', five.slice(0, 5));
  if (quads) push('carre', quads.slice(0, 4));
  if (trips) {
    const other = pairs.find(g => g !== trips);
    if (other) push('full', trips.slice(0, 3).concat(other.slice(0, 2)));
    push('brelan', trips.slice(0, 3));
  }
  if (pairs.length >= 2) push('double', pairs[0].slice(0, 2).concat(pairs[1].slice(0, 2)));
  if (pairs.length) push('paire', pairs[0].slice(0, 2));

  const suitKeys = opts.merge ? [['h', 'd'], ['s', 'c']] : [['s'], ['h'], ['d'], ['c']];
  for (const ks of suitKeys) {
    const suited = cards.filter(c => c.x === 'gif' || ks.includes(c.s));
    if (suited.length < need) continue;
    const top = suited.slice().sort((a, b) => worth(b) - worth(a)).slice(0, 5);
    push('couleur', top);
    const sf = straightIn(suited, need, worth);
    if (sf) push(sf.hi === 13 && sf.cards.length === 5 ? 'royale' : 'qflush', sf.cards);
  }
  const st = straightIn(cards, need, worth);
  if (st) push('quinte', st.cards);
  push('haute', [cards.reduce((a, b) => (worth(b) > worth(a) ? b : a))]);
  return out;
}

// Ce que contient une main (pour les extensions « si la main contient une paire »)
const CONTAINS = {
  paire: ['paire', 'double', 'brelan', 'full', 'carre', 'cinq'],
  double: ['double', 'full'],
  brelan: ['brelan', 'full', 'carre', 'cinq'],
  quinte: ['quinte', 'qflush', 'royale'],
  couleur: ['couleur', 'qflush', 'royale']
};
export const contains = (type, what) => CONTAINS[what].includes(type);
