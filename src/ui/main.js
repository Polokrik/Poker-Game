// Point d'entrée : navigation, options, et les pages du site.
import { TARGET } from '../config.js';
import { LANG, tr } from '../lang.js';
import { glyph, mark } from './art.js';
import { initBilling } from './billing.js';
import { closeTip } from './dialog.js';
import { $, $$ } from './dom.js';
import { runView, setActions } from './game.js';
import { homeView, progressView } from './home.js';
import * as L from './learn.js';
import { music } from './music.js';
import { options, setLang } from './options.js';
import { applySettings, muteBtn } from './settings.js';
import { arm, sfx } from './sfx.js';
import { solitaireView } from './solitaire.js';
import * as S from './special.js';
import { tableView } from './table.js';
import * as T from './train.js';

// [page parente, vue, titre, musique]. Tout part de deux pages : home (Jouer) et progress (Apprendre), où l'on lit en silence.
const ROUTES = {
  home: [null, homeView, '', 'table'], play: ['home', tableView, 'Table', 'table'], solitaire: ['home', solitaireView, 'Solitaire', 'solitaire'],
  special: ['home', S.specialView, tr('Motherboard', 'Carte mère'), 'special'], run: ['special', runView, tr('Motherboard', 'Carte mère')], // la partie choisit elle-même sa musique
  progress: [null, progressView, tr('Learn', 'Apprendre'), null],
  learn: ['progress', L.learnView, tr('Course', 'Cours'), null], legends: ['learn', L.legendsView, tr('Legends', 'Légendes'), null], quiz: ['progress', L.quizView, 'Quiz', null],
  train: ['progress', T.trainView, tr('Practice', 'Exercices'), null], pre: ['train', T.preView, tr('Starting hands', 'Mains de départ'), null], drill: ['train', T.drillView, tr('Math drills', 'Calculs'), null], ranges: ['train', T.rangesView, tr('Starting hand chart', 'Grille de départ'), null],
  sit: ['train', T.situationsView, 'Situations', null], sim: ['train', T.simView, tr('Simulator', 'Simulateur'), null], probas: ['train', T.probasView, tr('Probabilities', 'Probabilités'), null]
};
const NAME = tr('Hold’em Academy', 'Hold’em Académie');
const here = () => { const [, name = 'home', arg] = location.hash.split('/'); return ROUTES[name] ? [name, arg] : ['home']; };
let leave = null;
function route() {
  const [name, arg] = here(), r = ROUTES[name], app = $('#app');
  let tab = name; while (ROUTES[tab][0]) tab = ROUTES[tab][0];
  leave?.(); closeTip();
  document.body.classList.toggle('full', ['play', 'run', 'solitaire'].includes(name));
  document.title = (r[2] ? r[2] + ' · ' : '') + NAME;
  $$('#nav a').forEach(a => { const on = a.dataset.r === tab; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  app.replaceChildren(); scrollTo(0, 0);
  if (r.length > 3) music(r[3]);
  leave = r[1](app, arg) || null;
}

// La page est écrite en anglais ; en français, les textes fixes viennent de leurs attributs data-fr.
if (LANG === 'fr') {
  document.documentElement.lang = 'fr';
  $$('[data-fr]').forEach(e => { if (e.tagName === 'META') e.content = e.dataset.fr; else e.textContent = e.dataset.fr; });
  $$('[data-fr-label]').forEach(e => e.setAttribute('aria-label', e.dataset.frLabel));
}
$('#brand').innerHTML = mark(30) + `<span>${NAME}</span>`;
$('#lang').lang = LANG === 'fr' ? 'en' : 'fr';
$('#lang').onclick = () => setLang(LANG === 'fr' ? 'en' : 'fr');
$('#opt').innerHTML = glyph('reglages');
$('#opt').onclick = () => { sfx('clic'); options(); };
$('#opt').before(muteBtn());
applySettings(); initBilling();
setActions({ newGame: S.newGame, daily: S.daily, options, catalog: S.catalog, afterLoss: S.offer });
addEventListener('hashchange', route); route();
// Le son démarre au premier geste. Au doigt, les navigateurs n'acceptent que la fin du toucher, pas son début.
const GESTES = ['pointerup', 'click', 'keydown'], start = e => { arm(); if (e.type !== 'pointerup') GESTES.forEach(g => document.removeEventListener(g, start, true)); };
GESTES.forEach(g => document.addEventListener(g, start, true));
document.addEventListener('click', e => { if (e.target.closest('a')) sfx('clic'); });

if (TARGET === 'app') {
  // bouton Retour d'Android : fermer ce qui est ouvert, puis remonter d'une page, puis quitter
  window.Capacitor?.Plugins?.App?.addListener('backButton', () => {
    const x = $('.veil .x'); if (x) return x.click();
    if ($('.veil')) return;
    const [name, arg] = here(), up = arg ? name : name === 'progress' ? 'home' : ROUTES[name][0];
    if (!up) return window.Capacitor.Plugins.App.exitApp();
    location.hash = '#/' + up;
  });
} else if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
