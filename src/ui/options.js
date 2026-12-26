// Les options, communes à la table et au mode spécial.
import { LANG, tr } from '../lang.js';
import { VERSION } from '../config.js';
import { BACKS, backSVG } from './cardart.js';
import { alertBox, dialog } from './dialog.js';
import { $$, h } from './dom.js';
import { TRACKS, playing, skip } from './music.js';
import { P, save } from './profile.js';
import { applySettings } from './settings.js';
import { sfx } from './sfx.js';
import { register } from './special.js';
import { store } from './store.js';

const TAPIS = tr([['vert', 'Green', false], ['bleu', 'Midnight', true], ['bordeaux', 'Burgundy', true], ['ardoise', 'Slate', true]], [['vert', 'Vert', false], ['bleu', 'Bleu nuit', true], ['bordeaux', 'Bordeaux', true], ['ardoise', 'Ardoise', true]]);


/** Tous les textes sont choisis au chargement : changer de langue recharge la page. La partie en cours est déjà sauvegardée. */
export function setLang(l) { if (l === LANG) return; store.set('lang', l); location.reload(); }
export function options() {
  const S = P.set, set = (k, v) => { S[k] = v; save(); applySettings(); };
  const chk = (k, t, then) => h('label.opt', h('input', { type: 'checkbox', checked: S[k], onchange: e => { set(k, e.target.checked); sfx('clic'); then?.(); } }), t);
  const pick = (k, id) => e => { set(k, id); sfx('clic'); $$('button', e.currentTarget.parentNode).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); };
  const vol = (k, t, end) => h('label.opt.vol', h('span', t), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: String(S[k]), oninput: e => { set(k, +e.target.value); air(); }, onchange: end }));
  // ce qu'on entend, et de quoi passer au morceau suivant
  const now = h('p.air'), air = () => { const a = S.son ? playing() : null; now.replaceChildren(...(a ? [h('span', h('b', a[0]), ` ${a[1]}`), h('button.link', { onclick: () => { skip(); setTimeout(air, 300); } }, tr('Next track', 'Morceau suivant'))] : [])); };
  air();
  return dialog({
    title: 'Options', w: 430, buttons: [{ t: tr('Close', 'Fermer'), go: true }], body: h('div.options',
      h('h3', tr('Language', 'Langue')), h('div.seg', { role: 'radiogroup', 'aria-label': tr('Language', 'Langue') }, [['en', 'English'], ['fr', 'Français']].map(([l, t]) => h('button', { role: 'radio', lang: l, 'aria-checked': String(l === LANG), onclick: () => setLang(l) }, t))),
      h('h3', tr('Sound', 'Son')), chk('son', tr('Sound on', 'Activer le son'), air), vol('volume', tr('Effects', 'Effets'), () => sfx('suit')), vol('volMus', tr('Music', 'Musique')), now,
      h('h3', tr('Pace', 'Rythme')), chk('rapide', tr('Speed up turns and scoring', 'Accélérer les tours et les décomptes')), 'vibrate' in navigator ? chk('vibre', tr('Vibration', 'Vibrations')) : null,
      h('h3', tr('Card backs', 'Dos des cartes')), h('div.swatches.dos', Object.keys(BACKS).map(id => h('button', { 'aria-pressed': String(S.dos === id), 'aria-label': tr(`Card back: ${{ bleu: 'blue', rouge: 'red', noir: 'black', gris: 'gray', orange: 'orange', beige: 'beige' }[id] || id}`, `Dos ${id}`), onclick: pick('dos', id), html: backSVG(id) }))),
      h('h3', tr('Felt', 'Tapis')), h('div.swatches', TAPIS.map(([id, t, full]) => h('button', { 'data-tapis': id, 'aria-pressed': String(S.tapis === id), onclick: e => { if (full && !P.full) return register(); pick('tapis', id)(e); } }, h('i'), t, full && !P.full ? h('small', tr('full version', 'version complète')) : null))),
      h('h3', tr('About', 'À propos')), h('p.mut', tr(`Hold’em Academy ${VERSION}. Play chips only: nothing to win, nothing to buy at the table.`, `Hold’em Académie ${VERSION}. Jetons fictifs : rien ne se gagne, rien ne s’achète à la table.`)), h('p.mut', tr('Icons: Tango project (public domain). Fonts: Besley and Istok Web (OFL license). Not affiliated with Microsoft or the makers of Balatro.', 'Icônes : projet Tango (domaine public). Polices : Besley et Istok Web (licence OFL). Sans lien avec Microsoft ni avec les auteurs de Balatro.')),
      h('p.mut', tr('Card and chip sounds: Kenney. Music: ', 'Bruits de cartes et de jetons : Kenney. Musique : ') + [...new Set(Object.values(TRACKS).map(t => t[1]))].join(', ') + tr('. All in the public domain (CC0).', '. Le tout dans le domaine public (CC0).')),
      h('button.link', { onclick: wipe }, tr('Erase my progress', 'Effacer ma progression')))
  });
}
async function wipe() {
  if (!await alertBox(tr('Erase everything', 'Tout effacer'), tr('Course, quizzes, statistics and games in progress will be deleted from this device. You keep the full version.', 'Cours, quiz, statistiques et parties en cours seront supprimés de cet appareil. La version complète reste acquise.'), [{ t: tr('Cancel', 'Annuler'), v: false, go: true }, { t: tr('Erase everything', 'Tout effacer'), v: true }])) return;
  store.clear();
  try { localStorage.removeItem('carte-mere:partie'); localStorage.removeItem('carte-mere:profil'); if (P.full) localStorage.setItem('carte-mere:profil', JSON.stringify({ full: true })); } catch { /* rien à effacer */ }
  location.hash = '#/home'; location.reload();
}
