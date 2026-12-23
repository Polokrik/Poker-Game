// Démarrage : écran de chargement, bureau, barre des tâches.
import { ACADEMY, TARGET } from '../config.js';
import { logo, trefle, wallpaper } from './art.js';
import { initBilling } from './billing.js';
import { $, h, icon, reduced, wait } from './dom.js';
import { current, openGame, setActions, start } from './game.js';
import { P, loadRun, save, today } from './profile.js';
import * as G from './programs.js';
import { arm, sfx } from './sfx.js';
import { closeTip, getWin, notify } from './wm.js';

const play = () => { const r = current(); r ? openGame() : G.newGame(); };
const PROGRAMS = [
  { t: 'Carte mère', s: 'Jouer', ic: 'applications-games', fn: play },
  { t: 'Défi du jour', s: 'Un essai, le même pour tous', ic: 'office-calendar', fn: G.daily },
  { t: 'Extensions', s: 'Catalogue et déblocages', ic: 'system-installer', fn: G.catalog },
  { t: 'Statistiques', s: 'Vos parties', ic: 'utilities-system-monitor', fn: G.stats },
  ...G.LESSONS.map(l => ({ t: l.t, s: 'Hold’em Académie', ic: l.ic, fn: () => G.academy(l) })),
  { t: 'Version complète', s: 'Enregistrer le jeu', ic: 'application-certificate', fn: G.register }
];

function desktop() {
  $('#wall').innerHTML = wallpaper();
  $('#icons').append(...PROGRAMS.map(p => h('button.dicon', { onclick: () => { sfx('clic'); p.fn(); } }, icon(p.ic, 44), h('span', p.t))));
  const st = $('#start'); st.innerHTML = trefle('content') + 'jouer';
  st.onclick = () => { sfx('clic'); $('#menu') ? closeMenu() : openMenu(); };
  const mute = $('#mute'), paint = () => { mute.replaceChildren(icon(P.set.son ? 'audio-volume-high' : 'audio-volume-muted', 20)); mute.setAttribute('aria-pressed', !P.set.son); };
  mute.onclick = () => { P.set.son = !P.set.son; save(); G.applySettings(); paint(); sfx('points', 4); }; paint();
  const tick = () => { $('#clock').textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
  tick(); setInterval(tick, 10000);
}
function openMenu() {
  closeTip();
  const it = p => h('button.mi', { onclick: () => { closeMenu(); sfx('clic'); p.fn(); } }, icon(p.ic, 30), h('span', h('b', p.t), h('small', p.s)));
  const r = current();
  const left = [{ t: r ? 'Reprendre la partie' : 'Carte mère', s: r ? 'Là où vous en étiez' : 'Nouvelle partie', ic: 'applications-games', fn: play }, ...PROGRAMS.slice(1, 2), ...(r ? [{ t: 'Nouvelle partie', s: 'Autre jeu, autre difficulté', ic: 'view-refresh', fn: G.newGame }] : []), ...PROGRAMS.slice(2, 4)];
  const right = [...PROGRAMS.slice(4), { t: 'Options', s: 'Son, vitesse, thème', ic: 'preferences-system', fn: G.options }, { t: 'À propos', s: 'Crédits', ic: 'help-browser', fn: G.about }];
  $('#desk').append(h('div#menu', h('header', h('span', { html: trefle('content') }), 'Joueur'), h('div.cols', h('div', left.map(it)), h('div', right.map(it))),
    h('footer', h('button', { onclick: () => { closeMenu(); location.reload(); } }, icon('system-shutdown', 24), 'Redémarrer'))));
  $('#start').setAttribute('aria-expanded', 'true');
  setTimeout(() => document.addEventListener('pointerdown', off, true));
}
const off = e => { if (!e.target.closest('#menu,#start')) closeMenu(); };
function closeMenu() { document.removeEventListener('pointerdown', off, true); $('#menu')?.remove(); $('#start').setAttribute('aria-expanded', 'false'); }

// anciens liens du site d'apprentissage (…/#/learn/1)
if (ACADEMY && location.hash.startsWith('#/')) location.replace('academie/index.html' + location.hash);

async function boot() {
  const b = $('#boot'); $('.logo', b).innerHTML = logo(92);
  G.applySettings(); initBilling(); desktop();
  setActions({ newGame: G.newGame, daily: G.daily, options: G.options, catalog: G.catalog, about: G.about, afterLoss: G.nag });
  await Promise.all([document.fonts?.ready, wait(reduced() || /[?&]vite\b/.test(location.search) ? 0 : 1500)]);
  b.classList.add('off'); setTimeout(() => b.remove(), 350);
  const saved = loadRun();
  if (saved) openGame(saved);
  else if (!P.tuto.hello) start();
  else if (!P.daily[today()]) notify('office-calendar', 'Défi du jour', 'Une nouvelle partie commune vous attend.');
  document.addEventListener('pointerdown', () => { arm(); sfx('demarrage'); G.applySettings(); }, { once: true, capture: true });
}
boot();

if (TARGET === 'app') {
  // bouton Retour d'Android : fermer ce qui est ouvert, puis réduire le jeu, puis quitter
  window.Capacitor?.Plugins?.App?.addListener('backButton', () => {
    const x = $('.veil .bar .x') || ($('#menu') && $('#start'));
    if (x) return x.click();
    const g = getWin('jeu'); if (g && !g.hid) return g.min();
    window.Capacitor.Plugins.App.exitApp();
  });
} else if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
