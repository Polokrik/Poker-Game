// Les options, communes à la table et au mode spécial.
import { VERSION } from '../config.js';
import { BACKS, backSVG } from './cardart.js';
import { alertBox, dialog } from './dialog.js';
import { $$, h } from './dom.js';
import { stopMusic, startMusic } from './music.js';
import { P, save } from './profile.js';
import { isArmed, setHaptics, setSound, sfx } from './sfx.js';
import { register } from './special.js';
import { store } from './store.js';

const TAPIS = [['vert', 'Vert', false], ['bleu', 'Bleu nuit', true], ['bordeaux', 'Bordeaux', true], ['ardoise', 'Ardoise', true]];

export function applySettings() {
  document.documentElement.dataset.tapis = P.set.tapis;
  setSound(P.set.son, P.set.volume); setHaptics(P.set.vibre);
  // la musique n'accompagne que le mode spécial
  if (isArmed()) P.set.son && P.set.musique && location.hash === '#/run' ? startMusic() : stopMusic();
}
export function options() {
  const S = P.set, set = (k, v) => { S[k] = v; save(); applySettings(); };
  const chk = (k, t) => h('label.opt', h('input', { type: 'checkbox', checked: S[k], onchange: e => { set(k, e.target.checked); sfx('clic'); } }), t);
  const pick = (k, id) => e => { set(k, id); sfx('clic'); $$('button', e.currentTarget.parentNode).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); };
  return dialog({
    title: 'Options', w: 430, buttons: [{ t: 'Fermer', go: true }], body: h('div.options',
      h('h3', 'Son'), chk('son', 'Activer le son'), chk('musique', 'Musique dans Carte mère'), h('label.opt', 'Volume', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: String(S.volume), oninput: e => set('volume', +e.target.value), onchange: () => sfx('points', 3) })),
      h('h3', 'Rythme'), chk('rapide', 'Accélérer les tours et les décomptes'), 'vibrate' in navigator ? chk('vibre', 'Vibrations') : null,
      h('h3', 'Dos des cartes'), h('div.swatches.dos', Object.keys(BACKS).map(id => h('button', { 'aria-pressed': String(S.dos === id), 'aria-label': `Dos ${id}`, onclick: pick('dos', id), html: backSVG(id) }))),
      h('h3', 'Tapis'), h('div.swatches', TAPIS.map(([id, t, full]) => h('button', { 'data-tapis': id, 'aria-pressed': String(S.tapis === id), onclick: e => { if (full && !P.full) return register(); pick('tapis', id)(e); } }, h('i'), t, full && !P.full ? h('small', 'version complète') : null))),
      h('h3', 'À propos'), h('p.mut', `Hold’em Académie ${VERSION}. Jetons fictifs : rien ne se gagne, rien ne s’achète à la table.`), h('p.mut', 'Icônes : projet Tango (domaine public). Polices : Besley et Istok Web (licence OFL). Sans lien avec Microsoft ni avec les auteurs de Balatro.'),
      h('button.link', { onclick: wipe }, 'Effacer ma progression'))
  });
}
async function wipe() {
  if (!await alertBox('Tout effacer', 'Cours, quiz, statistiques et parties en cours seront supprimés de cet appareil. La version complète reste acquise.', [{ t: 'Annuler', v: false, go: true }, { t: 'Tout effacer', v: true }])) return;
  store.clear();
  try { localStorage.removeItem('carte-mere:partie'); localStorage.removeItem('carte-mere:profil'); if (P.full) localStorage.setItem('carte-mere:profil', JSON.stringify({ full: true })); } catch { /* rien à effacer */ }
  location.hash = '#/home'; location.reload();
}
