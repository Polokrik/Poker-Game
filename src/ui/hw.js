// Le matériel : carte mère, emplacements, processeur, afficheurs à diodes, cartes à jouer.
import { HANDS, cardName } from '../core/cards.js';
import { EXTS, RARITY, extDesc, fmtX, sellPrice } from '../core/extensions.js';
import { FILES, VIRUSES } from '../core/items.js';
import { moveExt, sellExt } from '../core/run.js';
import { isBad } from '../core/score.js';
import { backSVG, faceSVG } from './cardart.js';
import { $, $$, h, icon, num, reduced } from './dom.js';
import { sfx } from './sfx.js';
import { tip } from './wm.js';

export const handName = id => HANDS.find(x => x.id === id).nom;

export function led(value, digits = 6, label = '') {
  const el = h('div.led', { 'aria-label': `${label} ${value}` }, h('small', label), h('div.scr', h('i', { 'aria-hidden': 'true' }), h('b')));
  setLed(el, value, digits);
  return el;
}
export function setLed(el, value, digits = +el.dataset.d) {
  el.dataset.d = digits; el.dataset.v = value;
  let s = String(Math.floor(value));
  if (s.length > digits) { const e = Math.floor(Math.log10(value)); s = (value / 10 ** e).toFixed(digits - 4 - String(e).length) + 'E' + e; }
  $('b', el).textContent = s;
  $('i', el).textContent = '8'.repeat(digits);
}
export function countLed(el, to, ms = 450) {
  const from = +el.dataset.v || 0, t0 = performance.now();
  if (reduced() || ms < 20) return setLed(el, to);
  const f = t => { const k = Math.min(1, (t - t0) / ms); setLed(el, from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

export function cardEl(c, { run, back, onclick, tag = 'button', dos } = {}) {
  const el = h(tag + '.card', { html: back ? backSVG(dos) : faceSVG(c), onclick, type: tag === 'button' ? 'button' : null });
  if (back) { el.classList.add('back'); return el; }
  el.dataset.id = c.id;
  if (c.x) { el.append(h('span.ext.' + c.x, FILES[c.x].nom)); el.setAttribute('aria-label', cardName(c) + ', ' + FILES[c.x].nom); }
  if (run && isBad(run, c)) el.classList.add('bad');
  return el;
}

/** Fait jaillir un texte au-dessus d'un élément. */
export function burst(root, el, txt, kind) {
  if (!el || !root) return;
  const a = el.getBoundingClientRect(), r = root.getBoundingClientRect();
  const s = h('span.burst.' + kind, txt);
  s.style.left = Math.min(r.width - 34, Math.max(34, a.left - r.left + a.width / 2)) + 'px';
  s.style.top = Math.max(20, a.top - r.top + 6) + 'px';
  root.append(s); setTimeout(() => s.remove(), 900);
}

/* ---------- Carte mère ---------- */
export function pcb(run, refresh) {
  const n = Math.max(run.slots, run.exts.length);
  const slots = Array.from({ length: n }, (_, i) => {
    const e = run.exts[i];
    if (!e) return h('div.slot.vide', { 'aria-label': 'Emplacement libre' }, h('i'));
    const d = EXTS[e.id];
    return h('button.slot.plein', { class: 'r' + d.rar + (e.off ? ' off' : ''), 'aria-label': d.nom, onclick: ev => { sfx('clic'); extTip(ev.currentTarget, run, e, refresh); } },
      icon(d.icon, 30), h('span', d.nom));
  });
  const W = n * 100;
  const wires = Array.from({ length: n }, (_, i) => { const x = i * 100 + 50, t = W / 2 + (x - W / 2) * 0.42; return `<path data-i="${i}" d="M${x} 0V4L${t.toFixed(0)} 11V16"/>`; }).join('');
  return h('div.pcb', { style: { '--n': n } }, h('div.slots', slots), h('div.wires', { html: `<svg viewBox="0 0 ${W} 16" preserveAspectRatio="none">${wires}</svg>` }));
}
export function extTip(anchor, run, e, refresh) {
  const d = EXTS[e.id], i = run.exts.indexOf(e), locked = !refresh;
  const mv = dir => () => { moveExt(run, e.uid, dir); refresh(); };
  tip(anchor, [h('h4', d.nom), h('p', extDesc(e) + '.'), h('p.mut', RARITY[d.rar].nom + (e.off ? ' · débranchée par le ver' : ''))], locked ? [] : [
    { t: '◀', label: 'Déplacer à gauche', off: i === 0, fn: mv(-1) }, { t: '▶', label: 'Déplacer à droite', off: i === run.exts.length - 1, fn: mv(1) },
    { t: `Vendre ${sellPrice(e)} Ko`, fn: () => { sfx('achat'); sellExt(run, e.uid); refresh(); } }]);
}
export function lightSlot(root, i, txt, kind) {
  const s = $$('.slot', root)[i], w = $(`.wires path[data-i="${i}"]`, root);
  for (const el of [s, w]) if (el) { el.classList.remove('lit'); void el.getBoundingClientRect(); el.classList.add('lit'); setTimeout(() => el.classList.remove('lit'), 420); }
  if (s && txt) burst(root.closest('.game'), s, txt, kind);
}

/* ---------- Processeur : points × mult × vitesse ---------- */
export function cpu() {
  return h('div.cpu', { 'aria-live': 'polite' },
    h('div.lab', h('b', ''), h('span', '')),
    h('div.calc', h('b.pts', '0'), h('i', '×'), h('b.mul', '0'), h('i', '×'), h('b.spd', '–'), h('i', '='), h('b.tot', '0')));
}
export function setCpu(el, { name, sub, pts, mult, speed, total, bump, dim }) {
  if (name !== undefined) $('.lab b', el).textContent = name;
  if (sub !== undefined) $('.lab span', el).textContent = sub;
  const put = (sel, v, f = num) => { if (v === undefined) return; const x = $(sel, el), s = v === null ? '–' : f(v); if (x.textContent !== s) { x.textContent = s; x.classList.toggle('long', s.length > 6); if (bump) { x.classList.remove('bump'); void x.offsetWidth; x.classList.add('bump'); } } };
  put('.pts', pts); put('.mul', mult, m => (m < 1000 ? fmtX(m) : num(m))); put('.spd', speed, fmtX); put('.tot', total);
  if (dim !== undefined) el.classList.toggle('dim', dim);
}
export const virusText = v => VIRUSES[v.id].desc(v);
