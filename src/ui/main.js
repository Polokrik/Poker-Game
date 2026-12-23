// Point d'entrée : navigation, options, et les pages du site.
import { TARGET } from '../config.js';
import { mark } from './art.js';
import { initBilling } from './billing.js';
import { closeTip } from './dialog.js';
import { $, $$ } from './dom.js';
import { runView, setActions } from './game.js';
import { homeView } from './home.js';
import * as L from './learn.js';
import { applySettings, options } from './options.js';
import { arm, sfx } from './sfx.js';
import * as S from './special.js';
import { tableView } from './table.js';
import * as T from './train.js';

// [onglet allumé, vue, titre]
const ROUTES = {
  home: ['home', homeView, ''], play: ['home', tableView, 'Table'],
  learn: ['learn', L.learnView, 'Cours'], legends: ['learn', L.legendsView, 'Légendes'], quiz: ['quiz', L.quizView, 'Quiz'],
  train: ['train', T.trainView, 'Exercices'], pre: ['train', T.preView, 'Mains de départ'], drill: ['train', T.drillView, 'Calculs'], ranges: ['train', T.rangesView, 'Grille de départ'],
  sit: ['train', T.situationsView, 'Situations'], sim: ['train', T.simView, 'Simulateur'], probas: ['train', T.probasView, 'Probabilités'],
  special: ['special', S.specialView, 'Carte mère'], run: ['special', runView, 'Carte mère']
};
let leave = null;
function route() {
  const [, name = 'home', arg] = location.hash.split('/'), r = ROUTES[name] || ROUTES.home, app = $('#app');
  leave?.(); closeTip();
  document.body.classList.toggle('full', name === 'play' || name === 'run');
  document.title = (r[2] ? r[2] + ' · ' : '') + 'Hold’em Académie';
  $$('#nav a').forEach(a => { const on = a.dataset.r === r[0]; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  app.replaceChildren(); scrollTo(0, 0);
  leave = r[1](app, arg) || null;
}

$('#brand').innerHTML = mark(30) + '<span>Hold’em Académie</span>';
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
