// Fin de niveau, écran bleu, victoire et partage.
import { DECKS, LEVELS, VIRUSES, diskName } from '../core/items.js';
import { cascade } from './cascade.js';
import { $, h, icon, num, wait } from './dom.js';
import { handName } from './hw.js';
import { P } from './profile.js';
import { sfx } from './sfx.js';
import { dialog, notify } from './wm.js';

/** « Copie terminée » : le détail des gains s'affiche ligne à ligne. */
export function resultBox(run, win) {
  const g = run.lastGains, tot = g.reduce((s, x) => s + x.ko, 0);
  return dialog({
    title: 'Nettoyage terminé', ic: 'user-trash-full', parent: win.el, closable: false, buttons: [{ t: 'Ouvrir la boutique', go: true, v: true }],
    onopen: async (done, el) => {
      const rows = [...el.querySelectorAll('.gain')]; await wait(120); $('.prog i', el).style.setProperty('--p', '100%');
      for (let i = 0; i < rows.length; i++) { await wait(P.set.rapide ? 90 : 190); rows[i].classList.add('in'); sfx('ko', i); }
    },
    body: h('div', h('div.row', icon('user-trash-full', 44), h('div', h('p', `${num(run.score)} points pour un objectif de ${num(run.target)}.`), h('div.prog', h('i')))),
      h('div.gains', g.map(x => h('div.gain', h('span', x.txt), h('b', x.ko ? `+${x.ko} Ko` : '–'))), h('div.gain.sum', h('span', 'En réserve'), h('b', `${run.ko} Ko`))))
  });
}

export function shareText(d, date) {
  const line = Array.from({ length: 8 }, (_, i) => (d.won || i < d.disk ? '■' : i === d.disk ? '▣' : '□')).join('');
  return `Carte mère, défi du ${date.split('-').reverse().join('/')}\n${line} ${d.won ? 'PC nettoyé' : `arrêté sur ${diskName(d.disk)} (${LEVELS[d.level].nom.toLowerCase()})`}\nMeilleure main : ${d.type ? handName(d.type).toLowerCase() : '–'}, ${num(d.best)}`;
}
export async function share(text) {
  const url = location.protocol.startsWith('http') && !/localhost$/.test(location.hostname) ? location.origin + location.pathname : '';
  const native = window.Capacitor?.Plugins?.Share;
  if (native) return void await native.share({ text }).catch(() => {});
  try { if (navigator.share) return void await navigator.share({ text: text + (url ? '\n' + url : '') }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + (url ? '\n' + url : '')); notify('edit-copy', 'Copié', 'Le résultat est dans le presse-papiers.'); } catch { notify('dialog-warning', 'Copie impossible', 'Le navigateur a refusé l’accès au presse-papiers.'); }
}

const WHY = ['LE_PC_RAME_TOUJOURS', 'PAIRE_DE_DEUX_INSUFFISANTE', 'RIVER_NON_CONFORME', 'TROP_ATTENDU', 'BLUFF_NON_PRIS_EN_CHARGE', 'TIRAGE_COULEUR_INTROUVABLE'];
/** L'écran bleu. Texte original, dans l'esprit de l'époque. */
export function bsod(run, score, target) {
  return new Promise(res => {
    const code = WHY[(run.stats.hands + run.disk) % WHY.length], hex = (score * 2654435761 >>> 0).toString(16).toUpperCase().padStart(8, '0');
    const where = `${diskName(run.disk)}\\${run.level === 2 ? VIRUSES[run.virus.id].nom : LEVELS[run.level].nom}`;
    const end = v => { el.remove(); res(v); };
    const d = run.daily && P.daily[run.daily];
    const el = h('div.bsod', { role: 'alertdialog', 'aria-label': 'Partie perdue' }, h('div.in',
      h('p', 'Un problème a été détecté et la partie s’est arrêtée pour éviter que vous ne refassiez la même main.'),
      h('p', code),
      h('p', `Il manquait ${num(target - score)} points sur ${where}.`),
      h('ul', h('li', `Score : ${num(score)} sur ${num(target)}`), h('li', `Meilleure main : ${run.stats.bestType ? handName(run.stats.bestType).toLowerCase() : 'aucune'}, ${num(run.stats.best)}`), h('li', `Mains abattues : ${run.stats.hands}, dont ${run.stats.flops} au flop`), h('li', `Jeu ${DECKS[run.deckId].nom.toLowerCase()}, graine ${run.seed}`)),
      h('p', 'Informations techniques :'), h('p', `*** ARRÊT : 0x${hex} (0x0000000${run.disk}, 0x0000000${run.level})`),
      h('div.acts', d ? h('button', { onclick: () => share(shareText(d, run.daily)) }, 'Partager le défi') : h('button', { onclick: () => end('encore') }, 'Redémarrer une partie'), h('button', { onclick: () => end('bureau') }, 'Retour au bureau'))));
    $('#pc').append(el); setTimeout(() => el.querySelector('button').focus({ preventScroll: true }), 50);
  });
}

export async function wonBox(run, win) {
  const stop = cascade(DECKS[run.deckId].dos); sfx('victoire');
  const d = run.daily && P.daily[run.daily];
  let r;
  do {
    r = await dialog({
      title: 'PC nettoyé', ic: 'face-smile-big', closable: false, clear: true, w: 420,
      body: h('div.row', icon('computer', 48), h('div', h('p', h('b', 'Huit disques propres, plus un seul virus.')), h('p', `Meilleure main : ${handName(run.stats.bestType).toLowerCase()}, ${num(run.stats.best)}.`), h('p', `Mains abattues : ${run.stats.hands}, dont ${run.stats.flops} au flop.`), h('p.mut', `Graine ${run.seed}`))),
      buttons: [d ? { t: 'Partager', v: 'partage' } : { t: 'Nouvelle partie', v: 'nouvelle' }, P.full && !run.daily ? { t: 'Continuer sans fin', v: 'sansfin', go: true } : { t: 'Retour au bureau', v: 'bureau', go: true }]
    });
    if (r === 'partage') await share(shareText(d, run.daily));
  } while (r === 'partage');
  stop();
  return r;
}
