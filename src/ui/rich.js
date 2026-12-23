// Petites cartes dans le texte : [As] devient un as de pique.
import { RANKS, SUIT, cardName } from '../core/cards.js';
import { parseCard } from '../poker/engine.js';
import { suitSVG } from './cardart.js';

export function mini(c, cls = '') {
  if (typeof c === 'string') c = parseCard(c);
  return `<span class="mc ${cls}" role="img" aria-label="${cardName(c)}" style="color:${SUIT[c.s].rouge ? 'var(--red)' : 'var(--ink)'}">${RANKS[c.r]}${suitSVG(c.s, 13)}</span>`;
}
export const minis = (cs, cls) => `<span class="mcs">${(typeof cs === 'string' ? cs.split(' ') : cs).map(c => mini(c, cls)).join('')}</span>`;
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const rich = html => html.replace(/<span class="cards( sm)?">/g, '<span class="mcs">').replace(/\[([2-9TJQKA][shdc])\]/g, (_, t) => mini(t));
