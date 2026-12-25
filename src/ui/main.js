// Point d'entrée : navigation, options, et les pages du site.
import { TARGET } from '../config.js';
import { LANG, tr } from '../lang.js';
import { mark } from './art.js';
import { initBilling } from './billing.js';
import { closeTip } from './dialog.js';
import { $, $$ } from './dom.js';
import { runView, setActions } from './game.js';
import { homeView } from './home.js';
import * as L from './learn.js';
import { applySettings, options, setLang } from './options.js';
import { arm, sfx } from './sfx.js';
import { solitaireView } from './solitaire.js';
import * as S from './special.js';
import { tableView } from './table.js';
import * as T from './train.js';

// [onglet allumé, vue, titre]
const ROUTES = {
  home: ['home', homeView, ''], play: ['home', tableView, 'Table'], solitaire: ['home', solitaireView, 'Solitaire'],
  learn: ['learn', L.learnView, tr('Course', 'Cours')], legends: ['learn', L.legendsView, tr('Legends', 'Légendes')], quiz: ['quiz', L.quizView, 'Quiz'],
  train: ['train', T.trainView, tr('Practice', 'Exercices')], pre: ['train', T.preView, tr('Starting hands', 'Mains de départ')], drill: ['train', T.drillView, tr('Math drills', 'Calculs')], ranges: ['train', T.rangesView, tr('Starting hand chart', 'Grille de départ')],
  sit: ['train', T.situationsView, 'Situations'], sim: ['train', T.simView, tr('Simulator', 'Simulateur')], probas: ['train', T.probasView, tr('Probabilities', 'Probabilités')],
  special: ['special', S.specialView, tr('Motherboard', 'Carte mère')], run: ['special', runView, tr('Motherboard', 'Carte mère')]
};
const NAME = tr('Hold’em Academy', 'Hold’em Académie');
let leave = null;
function route() {
  const [, name = 'home', arg] = location.hash.split('/'), r = ROUTES[name] || ROUTES.home, app = $('#app');
  leave?.(); closeTip();
  document.body.classList.toggle('full', ['play', 'run', 'solitaire'].includes(name));
  document.title = (r[2] ? r[2] + ' · ' : '') + NAME;
  $$('#nav a').forEach(a => { const on = a.dataset.r === r[0]; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  app.replaceChildren(); scrollTo(0, 0);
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
$('#opt').onclick = () => { sfx('clic'); options(); };
applySettings(); initBilling();
setActions({ newGame: S.newGame, daily: S.daily, options, catalog: S.catalog, afterLoss: S.offer });
addEventListener('hashchange', route); route();
document.addEventListener('pointerdown', () => { arm(); applySettings(); }, { once: true, capture: true });
document.addEventListener('click', e => { if (e.target.closest('a')) sfx('clic'); });

if (TARGET === 'app') {
  // bouton Retour d'Android : fermer ce qui est ouvert, puis revenir à l'accueil, puis quitter
  window.Capacitor?.Plugins?.App?.addListener('backButton', () => {
    const x = $('.veil .x'); if (x) return x.click();
    if ($('.veil')) return;
    const at = location.hash.split('/')[1] || 'home';
    if (at === 'home') return window.Capacitor.Plugins.App.exitApp();
    location.hash = at === 'run' ? '#/special' : '#/home';
  });
} else if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
