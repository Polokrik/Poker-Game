// Dessins : la marque, l'emblème du mode spécial, et le coach Trèfle.
const CLUB = 'M0-10A4.6 4.6 0 0 1 4.2-3.6 4.6 4.6 0 1 1 1.2 4C1.4 7 2 9 3.6 10H-3.6C-2 9-1.4 7-1.2 4A4.6 4.6 0 1 1-4.2-3.6 4.6 4.6 0 0 1 0-10Z';
/**
 * Trèfle, le coach. Humeurs : calme, surpris, content, malin, inquiet, ko.
 */
export function trefle(mood = 'calme') {
  const eye = (x, inner) => `<ellipse cx="${x}" cy="-1.6" rx="2.5" ry="3" fill="#fff" stroke="#0d2a12" stroke-width=".6"/>${inner}`;
  const dot = (x, y, r = 1.25) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0d1a10"/>`;
  const EY = {
    calme: eye(-3, dot(-2.6, -1.4)) + eye(3, dot(3.4, -1.4)),
    surpris: eye(-3, dot(-3, -1.8, 0.95)) + eye(3, dot(3, -1.8, 0.95)),
    content: '<path d="M-5.4-1Q-3-4.6-.7-1M.7-1Q3-4.6 5.4-1" fill="none" stroke="#0d1a10" stroke-width="1.3" stroke-linecap="round"/>',
    malin: '<path d="M-7-3.6H7L5.8.6Q3.4 1.6 1 .4L0-1.6-1 .4Q-3.4 1.6-5.8.6Z" fill="#0d1a10"/><path d="M-5-2.8l1.6 2M2-2.8l1.6 2" stroke="#fff" stroke-width=".8"/>',
    inquiet: eye(-3, dot(-3.2, -0.6)) + eye(3, dot(2.8, -0.6)) + '<path d="M-6-5.6l3.4-1M6-5.6l-3.4-1" stroke="#0d2a12" stroke-width="1" stroke-linecap="round"/>',
    ko: '<path d="M-4.8-3.4l3.6 3.6M-1.2-3.4l-3.6 3.6M1.2-3.4l3.6 3.6M4.8-3.4l-3.6 3.6" stroke="#0d1a10" stroke-width="1.2" stroke-linecap="round"/>'
  }[mood];
  const MO = {
    calme: 'M-1.8 3.4Q0 4.6 1.8 3.4', content: 'M-2.4 2.8Q0 6 2.4 2.8Z', malin: 'M-1.6 3.6Q.6 4.4 2.2 2.8', inquiet: 'M-1.8 4.2Q0 3 1.8 4.2', ko: 'M-1.8 4.4Q0 3 1.8 4.4', surpris: 'M-.9 3.6a.9 1.1 0 1 0 1.8 0a.9 1.1 0 1 0-1.8 0Z'
  }[mood];
  return `<svg viewBox="-11.5 -11.5 23 23" aria-hidden="true"><defs><radialGradient id="tG" cx=".38" cy=".28" r=".85"><stop stop-color="#a6e27a"/><stop offset=".55" stop-color="#4aa53a"/><stop offset="1" stop-color="#1f6a27"/></radialGradient></defs>
  <path d="${CLUB}" fill="url(#tG)" stroke="#12401a" stroke-width=".9" stroke-linejoin="round"/>${EY}<path d="${MO}" fill="${mood === 'content' || mood === 'surpris' ? '#5b1420' : 'none'}" stroke="#0d1a10" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

const GLYPHS = {
  son: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  muet: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  reglages: '<path d="M4 7.5h7M17 7.5h3M4 16.5h3M13 16.5h7"/><circle cx="14" cy="7.5" r="2.6"/><circle cx="10" cy="16.5" r="2.6"/>',
  menu: '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>'
};
/** Pictogrammes des barres : son, son coupé, réglages, menu. */
export const glyph = k => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPHS[k]}</svg>`;

/** Emblème de « Carte mère » : une puce électronique frappée d'un trèfle. */
export function chip(size = 64) {
  const pins = [18, 27, 36, 45].map(v => `<path d="M${v} 2v10M${v} 52v10M2 ${v}h10M52 ${v}h10"/>`).join('');
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><g stroke="#e0b23c" stroke-width="4" stroke-linecap="round">${pins}</g><rect x="9" y="9" width="46" height="46" rx="4" fill="#23272f" stroke="#0a0c10"/><path d="${CLUB}" transform="translate(32 32) scale(1.55)" fill="#8fdc5c"/></svg>`;
}

const SPADE = 'M0-10C3-6 9.2-2 9.2 3 9.2 6 7 7.6 4.8 7.6 3.2 7.6 1.9 6.9 1.1 5.6 1.3 7.6 2 9 3.4 10H-3.4C-2 9-1.3 7.6-1.1 5.6-1.9 6.9-3.2 7.6-4.8 7.6-7 7.6-9.2 6-9.2 3-9.2-2-3-6 0-10Z';
/** La marque : un as de pique posé sur une carte retournée. */
export function mark(size = 64) {
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><g transform="rotate(-10 24 34)"><rect x="8" y="9" width="33" height="46" rx="4" fill="#fff" stroke="#16181d" stroke-width="1.6"/><rect x="11.5" y="12.5" width="26" height="39" rx="1.5" fill="#1d4fb8"/></g><g transform="rotate(7 40 34)"><rect x="23" y="9" width="33" height="46" rx="4" fill="#fff" stroke="#16181d" stroke-width="1.6"/><path d="${SPADE}" transform="translate(39.5 32) scale(1.15)" fill="#16181d"/></g></svg>`;
}
