// Cartes dessinées dans une boîte 71 × 96, le format des cartes de solitaire de l'époque.
import { tr } from '../lang.js';
import { RANKS, SUIT, cardName } from '../core/cards.js';

const INK = { s: '#16181d', c: '#16181d', h: '#d01324', d: '#d01324' };
// Tracés des enseignes, centrés sur 0,0 et inscrits dans ±10
const SUIT_PATH = {
  h: 'M0 9.5C-3 6-9.5 2-9.5-3.6-9.5-7-7-9-4.6-9-2.4-9-.8-7.7 0-5.8.8-7.7 2.4-9 4.6-9 7-9 9.5-7 9.5-3.6 9.5 2 3 6 0 9.5Z',
  d: 'M0-10C2-6 5-2.6 7.6 0 5 2.6 2 6 0 10-2 6-5 2.6-7.6 0-5-2.6-2-6 0-10Z',
  s: 'M0-10C3-6 9.2-2 9.2 3 9.2 6 7 7.6 4.8 7.6 3.2 7.6 1.9 6.9 1.1 5.6 1.3 7.6 2 9 3.4 10H-3.4C-2 9-1.3 7.6-1.1 5.6-1.9 6.9-3.2 7.6-4.8 7.6-7 7.6-9.2 6-9.2 3-9.2-2-3-6 0-10Z',
  c: 'M0-10A4.6 4.6 0 0 1 4.2-3.6 4.6 4.6 0 1 1 1.2 4C1.4 7 2 9 3.6 10H-3.6C-2 9-1.4 7-1.2 4A4.6 4.6 0 1 1-4.2-3.6 4.6 4.6 0 0 1 0-10Z'
};
export const suitSVG = (s, size = 14, color) => `<svg viewBox="-10.5 -10.5 21 21" width="${size}" height="${size}" aria-hidden="true"><path d="${SUIT_PATH[s]}" fill="${color || INK[s]}"/></svg>`;
const pip = (s, x, y, k, flip) => `<path d="${SUIT_PATH[s]}" transform="translate(${x} ${y}) scale(${flip ? -k : k})" fill="${INK[s]}"/>`;

// Un seul index, en haut à gauche : lisible quand les cartes se chevauchent. Le motif est centré sur l'espace restant.
const L = 28.5, M = 43, Rr = 57.5;
const PIPS = {
  0: [[M, 26], [M, 74]], 1: [[M, 25], [M, 50], [M, 75]], 2: [[L, 26], [Rr, 26], [L, 74], [Rr, 74]],
  3: [[L, 26], [Rr, 26], [M, 50], [L, 74], [Rr, 74]], 4: [[L, 25], [Rr, 25], [L, 50], [Rr, 50], [L, 75], [Rr, 75]],
  5: [[L, 25], [Rr, 25], [M, 37], [L, 50], [Rr, 50], [L, 75], [Rr, 75]],
  6: [[L, 25], [Rr, 25], [M, 37], [L, 50], [Rr, 50], [M, 63], [L, 75], [Rr, 75]],
  7: [[L, 22], [Rr, 22], [L, 40.5], [Rr, 40.5], [M, 50], [L, 59.5], [Rr, 59.5], [L, 78], [Rr, 78]],
  8: [[L, 22], [Rr, 22], [M, 31], [L, 40.5], [Rr, 40.5], [L, 59.5], [Rr, 59.5], [M, 69], [L, 78], [Rr, 78]]
};

// Figures en pixels : une moitié de buste, colonne de gauche → axe. Le reste vient par symétrie.
const COURT = {
  9: ['.......', '...rrrr', '..rrrrr', '.krrrrr', '.kyyyyy', '..hssss', '..hsksn', '..hsssn', '..hssss', '..hhskk', '...hsss', '..rwwss', '.rryyww', 'rryrryy'],
  10: ['....y.y', '...yyyy', '..hyryr', '.hhhhhh', '.hhssss', '.hsbssn', '.hssssn', '.hhssss', '.hhssmm', '.hhhsss', '.hwwsss', 'rrywwss', 'rryrrww', 'ryrryrr'],
  11: ['..y...y', '..yy.yy', '..yryyr', '..yyyyy', '..kkkkk', '..hssss', '..hsksn', '..hsssn', '..hhsss', '..hhhkk', '..hhhhh', '.rryhhh', 'rryrrhh', 'ryrryrr']
};
function court(r, s) {
  const red = SUIT[s].rouge;
  const pal = {
    k: '#1b1b22', s: '#f6cfa6', n: '#e0a877', y: '#f2b92c', w: '#fff', m: '#c22b3a', b: '#2a5fb5',
    r: red ? '#c81d2c' : '#20409a', h: { s: '#3a2a20', h: '#c98a2e', d: '#8a3f1c', c: '#26262c' }[s]
  };
  const P = 3, rows = COURT[r], x0 = 43 - 6.5 * P, y0 = 50 - rows.length * P;
  let half = '';
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    const y = y0 + j * P, a = x0 + i * P, b = x0 + (12 - i) * P;
    half += `<path fill="${pal[ch]}" d="M${a} ${y}h${P + 0.15}v${P + 0.15}h-${P + 0.15}z${i < 6 ? `M${b} ${y}h${P + 0.15}v${P + 0.15}h-${P + 0.15}z` : ''}"/>`;
  }));
  const frame = `<rect x="21" y="6.5" width="44" height="87" fill="${red ? '#fff6ea' : '#eef3fb'}" stroke="${red ? '#c81d2c' : '#20409a'}" stroke-width=".8"/>`;
  return `${frame}<g shape-rendering="crispEdges">${half}<g transform="rotate(180 43 50)">${half}</g></g>`;
}

const cache = {};
/** SVG d'une carte (r, s, x). */
export function faceSVG(c) {
  const key = c.r + c.s;
  if (!cache[key]) {
    const lab = RANKS[c.r], ink = INK[c.s];
    const corner = `<text x="9.6" y="17.5" text-anchor="middle" font-size="${lab === '10' ? 15 : 17}" ${lab === '10' ? 'letter-spacing="-1.4"' : ''} font-weight="700" fill="${ink}">${lab}</text>${pip(c.s, 9.6, 26, 0.62)}`;
    let mid = '';
    if (c.r === 12) mid = pip(c.s, 42, 52, c.s === 's' ? 2.3 : 1.9);
    else if (c.r >= 9) mid = court(c.r, c.s);
    else mid = PIPS[c.r].map(([x, y]) => pip(c.s, x, y, 0.74, y > 50)).join('');
    cache[key] = `<rect x=".5" y=".5" width="70" height="99" rx="4" fill="#fff" stroke="#1a1a1a"/>${mid}${corner}`;
  }
  return `<svg viewBox="0 0 71 100" class="face" role="img" aria-label="${cardName(c)}">${cache[key]}</svg>`;
}

/** Emplacement vide, marqué de son enseigne, comme les bases d'un solitaire. */
export const slotSVG = s => `<svg viewBox="0 0 71 100" class="face" aria-hidden="true"><rect x="1.5" y="1.5" width="68" height="97" rx="4" fill="#0003" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/><path d="${SUIT_PATH[s]}" transform="translate(35.5 50) scale(1.5)" fill="#fff" fill-opacity=".5"/></svg>`;

export const BACKS = { bleu: ['#1d4fb8', '#7fb0ff'], rouge: ['#b02135', '#ffb0b0'], noir: ['#23262e', '#9aa3b5'], gris: ['#6d7480', '#e3e7ee'], orange: ['#d4660d', '#ffe08a'], beige: ['#c9bd98', '#6e6240'] };
/** Dos : des pistes de circuit imprimé. */
export function backSVG(kind = 'bleu') {
  const [a, b] = BACKS[kind] || BACKS.bleu;
  const t = (d, x, y) => `<path d="${d}" fill="none" stroke="${b}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="2.1" fill="${a}" stroke="${b}" stroke-width="1.4"/>`;
  const q = t('M35.5 36V22L26 13', 26, 13) + t('M29 36V26L16 14V12', 16, 12) + t('M22 43H15L11 38V24', 11, 24) + t('M42 36V28L47 23V13', 47, 13) + t('M22 50H11', 11, 50) + t('M49 40H56L60 35V13', 60, 13);
  return `<svg viewBox="0 0 71 100" class="face" role="img" aria-label="${tr('Face-down card', 'Carte face cachée')}"><rect x=".5" y=".5" width="70" height="99" rx="4" fill="#fff" stroke="#1a1a1a"/><rect x="4.5" y="4.5" width="62" height="91" rx="2" fill="${a}"/>${q}<g transform="rotate(180 35.5 50)">${q}</g><rect x="22" y="36.5" width="27" height="27" rx="2" fill="${a}" stroke="${b}" stroke-width="1.6"/>${`<path d="${SUIT_PATH.c}" transform="translate(35.5 50) scale(.95)" fill="${b}"/>`}</svg>`;
}
