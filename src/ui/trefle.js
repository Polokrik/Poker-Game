// Trèfle, le coach : il parle dans une bulle, à la table comme dans le mode spécial.
import { trefle } from './art.js';
import { $, h } from './dom.js';
import { sfx } from './sfx.js';

let cur = null;
export function hush() { if (cur) { const c = cur; cur = null; c.el.remove(); c.done(); } }
/** Affiche une bulle. La promesse se résout quand elle est fermée. */
export function say(root, text, { mood = 'calme', acts = [], ok = 'OK', cls = '' } = {}) {
  hush(); sfx('bulle');
  return new Promise(done => {
    const el = h('div.say', { role: 'status', class: cls },
      h('div.who', { html: trefle(mood) }),
      h('div.txt', ...[text].flat().map(t => (typeof t === 'string' ? h('p', t) : t)),
        h('div.acts', acts.map(a => h('button.btn', { onclick: () => { sfx('clic'); hush(); a.fn(); } }, a.t)), h('button.btn', { class: acts.length ? '' : 'go', onclick: () => { sfx('clic'); hush(); } }, ok))));
    cur = { el, done }; root.append(el);
  });
}
export const setFace = (btn, mood) => { if (btn && btn.dataset.m !== mood) { btn.dataset.m = mood; btn.innerHTML = trefle(mood); } };
export const speaking = () => !!cur && !!$('.say');
