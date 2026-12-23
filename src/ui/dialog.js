// Dialogues, messages brefs et infobulles : des cartes blanches posées sur le tapis.
import { tr } from '../lang.js';
import { $, h, icon } from './dom.js';
import { sfx } from './sfx.js';

/** Dialogue modal. Renvoie une promesse avec la valeur du bouton choisi (null si on le ferme) ; sa méthode close() le ferme. */
export function dialog({ title, body, buttons = [{ t: 'OK', v: true, go: true }], w, closable = true, clear, onopen }) {
  let shut; const answer = new Promise(res => {
    const back = document.activeElement, veil = h('div.veil', { class: clear ? 'clear' : '' });
    const done = v => { veil.remove(); document.removeEventListener('keydown', key); back?.focus?.({ preventScroll: true }); res(v); };
    const key = e => { if (e.key === 'Escape' && closable && veil === [...document.querySelectorAll('.veil')].pop()) { e.stopImmediatePropagation(); done(null); } };
    shut = done;
    document.addEventListener('keydown', key);
    veil.addEventListener('pointerdown', e => { if (e.target === veil && closable) done(null); });
    const el = h('section.dlg.pop', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, style: w ? { width: `min(${w}px,calc(100vw - 20px))` } : {} },
      h('header', h('h2', title), closable && h('button.x', { onclick: () => { sfx('clic'); done(null); }, 'aria-label': tr('Close', 'Fermer') }, '×')),
      h('div.body', body),
      buttons.length ? h('footer', buttons.map(b => h('button.btn', { class: b.go ? 'go' : '', disabled: b.off, onclick: () => { sfx('clic'); if (b.keep) b.fn?.(done); else done(b.v); } }, b.t))) : null);
    veil.append(el); document.body.append(veil);
    onopen?.(done, el);
    (el.querySelector('footer .go') || el.querySelector('button'))?.focus({ preventScroll: true });
  });
  answer.close = () => shut(null);
  return answer;
}
export const alertBox = (title, text, buttons) => dialog({ title, buttons, body: h('p', text) });

/** Message bref en haut de l'écran, en file d'attente. ic : icône d'une extension, facultative. */
const queue = []; let busy = false;
export function notify(title, text, ic, ms = 4600) { queue.push({ ic, title, text, ms }); if (!busy) pump(); }
function pump() {
  const n = queue.shift(); if (!n) { busy = false; return; }
  busy = true; sfx('bulle');
  let t; const b = h('button.toast', { onclick: () => end() }, n.ic ? icon(n.ic, 30) : null, h('span', h('b', n.title), n.text));
  const end = () => { clearTimeout(t); b.remove(); setTimeout(pump, 250); };
  document.body.append(b); t = setTimeout(end, n.ms);
}

/** Infobulle ancrée à un élément. Se ferme au prochain appui ailleurs. */
export function tip(anchor, content, acts = []) {
  closeTip();
  const el = h('div.tip', { role: 'status' }, content, acts.length ? h('div.acts', acts.map(a => h('button.btn', { disabled: a.off, onclick: () => { closeTip(); sfx('clic'); a.fn(); }, 'aria-label': a.label || null }, a.t))) : null);
  document.body.append(el);
  const a = anchor.getBoundingClientRect();
  let y = a.bottom + 6;
  if (y + el.offsetHeight > innerHeight - 6) y = Math.max(6, a.top - el.offsetHeight - 6);
  el.style.left = Math.min(innerWidth - el.offsetWidth - 8, Math.max(8, a.left + a.width / 2 - el.offsetWidth / 2)) + 'px'; el.style.top = y + 'px';
  setTimeout(() => document.addEventListener('pointerdown', off, true));
}
const off = e => { if (!e.target.closest?.('.tip')) closeTip(); };
export function closeTip() { document.removeEventListener('pointerdown', off, true); $('.tip')?.remove(); }
