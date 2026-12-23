import { dot, tr } from '../lang.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** h('div.carte#id', { onclick, style, … }, enfants…) */
export function h(tag, props, ...kids) {
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const m = tag.match(/^[a-z0-9]+/i), el = document.createElement(m ? m[0] : 'div');
  for (const [, t, v] of tag.matchAll(/([.#])([\w-]+)/g)) t === '.' ? el.classList.add(v) : (el.id = v);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') el.innerHTML = v;
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
/** Remplace le contenu, en ignorant les enfants vides. */
export const fill = (el, ...kids) => { el.replaceChildren(...kids.flat(3).filter(k => k != null && k !== false)); return el; };
export const icon = (name, size = 32) => h('img.ico', { src: `assets/icons/${name}.webp`, width: size, height: size, alt: '', draggable: 'false' });

const NF = new Intl.NumberFormat(tr('en-US', 'fr-FR')), UNITS = tr([[1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M']], [[1e15, ' P'], [1e12, ' T'], [1e9, ' G'], [1e6, ' M']]);
export function num(n) {
  n = Math.floor(n);
  if (n < 1e7) return NF.format(n).replace(/\s/g, '\u00a0');
  const u = UNITS.find(([k]) => n >= k);
  return dot((n / u[0]).toFixed(n / u[0] < 100 ? 1 : 0)) + u[1];
}
export const dec = n => (Math.round(n * 100) / 100).toString().replace('.', ',');
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
