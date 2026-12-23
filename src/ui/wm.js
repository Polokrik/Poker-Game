// Gestionnaire de fenêtres, bulles et infobulles.
import { $, h, icon } from './dom.js';
import { sfx } from './sfx.js';

let order = 0;
const wins = new Map();
export const isPhone = () => innerWidth < 760 || innerHeight < 520;

/** Fenêtre de bureau (non modale). Plein écran sur téléphone. */
export function openWin({ id, title, ic, body, w = 420, tall = false, onclose, onshow, cls = '' }) {
  if (wins.has(id)) { focusWin(id); return wins.get(id); }
  $('.bubble:not(.top)')?.click();
  const el = h('section.win.pop', { class: cls, role: 'dialog', 'aria-label': title });
  const name = h('b', title);
  const me = {
    id, el, title, ic, onshow, body: h('div.body'),
    setTitle(t) { me.title = t; name.textContent = t; tasks(); },
    close() { el.remove(); wins.delete(id); onclose?.(); tasks(); },
    min() { el.hidden = true; el.style.display = 'none'; me.hid = true; sfx('clic'); tasks(); }
  };
  const bar = h('div.bar', icon(ic, 18), name,
    h('button', { onclick: me.min, 'aria-label': 'Réduire' }, '_'),
    h('button.x', { onclick: () => { sfx('clic'); me.close(); }, 'aria-label': 'Fermer' }, '✕'));
  el.append(bar, me.body);
  if (body) me.body.append(...[body].flat());
  const desk = $('#desk');
  if (isPhone()) el.classList.add('max');
  else {
    const H = desk.clientHeight, ww = Math.min(w, desk.clientWidth - 20), hh = tall ? Math.min(H - 16, 860) : null;
    const n = wins.size;
    el.style.width = ww + 'px';
    if (hh) el.style.height = hh + 'px';
    el.style.left = Math.max(100, (desk.clientWidth - ww) / 2 + n * 26) + 'px';
    el.style.top = (tall ? 8 : 40 + n * 24) + 'px';
    drag(el, bar);
  }
  el.addEventListener('pointerdown', () => focusWin(id), true);
  desk.append(el); wins.set(id, me); focusWin(id);
  return me;
}
export function focusWin(id) {
  const w = wins.get(id); if (!w) return;
  if (w.hid) { w.hid = false; w.el.hidden = false; w.el.style.display = ''; w.onshow?.(); }
  w.focus = ++order;
  // rangs renumérotés à chaque fois : les fenêtres restent toujours sous les dialogues et les menus
  [...wins.values()].sort((a, b) => a.focus - b.focus).forEach((x, i) => { x.el.style.zIndex = 10 + i; });
  tasks();
}
export const getWin = id => wins.get(id);
function drag(el, bar) {
  bar.style.touchAction = 'none';
  bar.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const x0 = e.clientX - el.offsetLeft, y0 = e.clientY - el.offsetTop;
    bar.setPointerCapture(e.pointerId);
    const mv = ev => { el.style.left = Math.min(innerWidth - 80, Math.max(-el.offsetWidth + 80, ev.clientX - x0)) + 'px'; el.style.top = Math.max(0, Math.min(innerHeight - 90, ev.clientY - y0)) + 'px'; };
    bar.addEventListener('pointermove', mv);
    bar.addEventListener('pointerup', () => bar.removeEventListener('pointermove', mv), { once: true });
  });
}
function tasks() {
  const list = $('#tasks'); if (!list) return;
  const vis = [...wins.values()].filter(w => !w.hid), top = vis.sort((a, b) => b.focus - a.focus)[0];
  list.replaceChildren(...[...wins.values()].map(w => h('button.tk', { class: w === top ? 'on' : '', onclick: () => { sfx('clic'); w === top ? w.min() : focusWin(w.id); } }, icon(w.ic, 18), h('span', w.title))));
}

/** Boîte de dialogue modale. Renvoie une promesse avec la valeur du bouton choisi. */
export function dialog({ title, ic = 'dialog-information', body, buttons = [{ t: 'OK', v: true, go: true }], w, closable = true, clear, parent, onopen }) {
  return new Promise(res => {
    const veil = h('div.veil', { class: clear ? 'clear' : '' });
    const done = v => { veil.remove(); document.removeEventListener('keydown', key); res(v); };
    const key = e => { if (e.key === 'Escape' && closable) done(null); };
    document.addEventListener('keydown', key);
    const el = h('section.win.dlg.pop', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, style: w ? { width: `min(${w}px,calc(100vw - 20px))` } : {} },
      h('div.bar', icon(ic, 18), h('b', title), closable && h('button.x', { onclick: () => { sfx('clic'); done(null); }, 'aria-label': 'Fermer' }, '✕')),
      h('div.body', body),
      buttons.length ? h('div.foot', buttons.map(b => h('button.btn', { class: b.go ? 'go' : '', disabled: b.off, onclick: () => { sfx('clic'); if (b.keep) b.fn?.(done); else done(b.v); } }, b.t))) : null);
    veil.append(el); (parent || $('#desk')).append(veil);
    onopen?.(done, el);
    (el.querySelector('.foot .go') || el.querySelector('button'))?.focus({ preventScroll: true });
  });
}
export const alertBox = (ic, title, text, buttons) => dialog({ title, ic, buttons, body: h('div', { style: { display: 'flex', gap: '14px', 'align-items': 'flex-start' } }, icon(ic, 40), h('div', { style: { 'padding-top': '4px' } }, text)) });

/** Bulle de la zone de notification : « Nouveau matériel détecté ». File d'attente. */
const queue = []; let busy = false;
export function notify(ic, title, text, ms = 4600) { queue.push({ ic, title, text, ms }); if (!busy) pump(); }
function pump() {
  const n = queue.shift(); if (!n) { busy = false; return; }
  busy = true; sfx('bulle');
  // fenêtre ouverte : la bulle passe en haut, sinon elle cacherait les commandes du jeu
  const top = [...wins.values()].some(w => !w.hid);
  let t; const b = h('button.bubble', { class: top ? 'top' : '', onclick: () => end() }, icon(n.ic, 30), h('span', h('b', n.title), n.text));
  const end = () => { clearTimeout(t); b.remove(); setTimeout(pump, 250); };
  $(top ? '#pc' : '#task').append(b); t = setTimeout(end, n.ms);
}

/** Infobulle ancrée à un élément. Se ferme au prochain appui ailleurs. */
export function tip(anchor, content, acts = []) {
  closeTip();
  const desk = $('#desk'), el = h('div.tip', content, acts.length ? h('div.acts', acts.map(a => h('button.btn', { disabled: a.off, onclick: () => { closeTip(); sfx('clic'); a.fn(); }, 'aria-label': a.label || null }, a.t))) : null);
  desk.append(el);
  const a = anchor.getBoundingClientRect(), d = desk.getBoundingClientRect();
  const x = Math.min(d.width - el.offsetWidth - 8, Math.max(8, a.left - d.left + a.width / 2 - el.offsetWidth / 2));
  let y = a.bottom - d.top + 6;
  if (y + el.offsetHeight > d.height - 6) y = Math.max(6, a.top - d.top - el.offsetHeight - 6);
  el.style.left = x + 'px'; el.style.top = y + 'px';
  setTimeout(() => document.addEventListener('pointerdown', off, true));
}
const off = e => { if (!e.target.closest?.('.tip')) closeTip(); };
export function closeTip() { document.removeEventListener('pointerdown', off, true); $('.tip')?.remove(); }
