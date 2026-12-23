// Fin de niveau, défaite, victoire et partage.
import { DECKS, LEVELS, VIRUSES, diskName } from '../core/items.js';
import { cascade } from './cascade.js';
import { h, num, wait } from './dom.js';
import { handName } from './hw.js';
import { P } from './profile.js';
import { sfx } from './sfx.js';
import { dialog, notify } from './dialog.js';

/** Niveau nettoyé : le détail des gains s'affiche ligne à ligne. */
export function resultBox(run) {
  const g = run.lastGains;
  return dialog({
    title: 'Niveau nettoyé', closable: false, buttons: [{ t: 'Ouvrir la boutique', go: true, v: true }],
    onopen: async (done, el) => {
      const rows = [...el.querySelectorAll('.gain')]; await wait(120);
      for (let i = 0; i < rows.length; i++) { await wait(P.set.rapide ? 90 : 190); rows[i].classList.add('in'); sfx('ko', i); }
    },
    body: h('div', h('p', `${num(run.score)} points pour un objectif de ${num(run.target)}.`),
      h('div.gains', g.map(x => h('div.gain', h('span', x.txt), h('b', x.ko ? `+${x.ko} Ko` : '–'))), h('div.gain.sum', h('span', 'En réserve'), h('b', `${run.ko} Ko`))))
  });
}

export function shareText(d, date) {
  const line = Array.from({ length: 8 }, (_, i) => (d.won || i < d.disk ? '■' : i === d.disk ? '▣' : '□')).join('');
  return `Carte mère, défi du ${date.split('-').reverse().join('/')}\n${line} ${d.won ? 'gagné' : `arrêté sur ${diskName(d.disk)} (${LEVELS[d.level].nom.toLowerCase()})`}\nMeilleure main : ${d.type ? handName(d.type).toLowerCase() : '–'}, ${num(d.best)}`;
}
export async function share(text) {
  const url = location.protocol.startsWith('http') && !/localhost$/.test(location.hostname) ? location.origin + location.pathname : '';
  const native = window.Capacitor?.Plugins?.Share;
  if (native) return void await native.share({ text }).catch(() => {});
  try { if (navigator.share) return void await navigator.share({ text: text + (url ? '\n' + url : '') }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + (url ? '\n' + url : '')); notify('Copié', 'Le résultat est dans le presse-papiers.'); } catch { notify('Copie impossible', 'Le navigateur a refusé l’accès au presse-papiers.'); }
}

/** Partie perdue : ce qu'il manquait, et de quoi repartir. */
export async function lostBox(run, score, target) {
  const d = run.daily && P.daily[run.daily], line = (a, b) => h('tr', h('td', a), h('td', b));
  const where = `${diskName(run.disk)}\\${run.level === 2 ? VIRUSES[run.virus.id].nom : LEVELS[run.level].nom.toLowerCase()}`;
  let r;
  do {
    r = await dialog({
      title: 'Partie perdue', closable: false, w: 400,
      body: h('div.lost', h('p', `Il manquait ${num(target - score)} points sur ${where}.`), h('table.tab', h('tbody',
        line('Score', `${num(score)} sur ${num(target)}`), line('Meilleure main', run.stats.bestType ? `${handName(run.stats.bestType)}, ${num(run.stats.best)}` : 'aucune'),
        line('Mains abattues', `${run.stats.hands}, dont ${run.stats.flops} au flop`), line('Jeu et graine', `${DECKS[run.deckId].nom}, ${run.seed}`)))),
      buttons: [{ t: 'Quitter', v: 'fin' }, d ? { t: 'Partager le défi', v: 'partage', go: true } : { t: 'Nouvelle partie', v: 'encore', go: true }]
    });
    if (r === 'partage') await share(shareText(d, run.daily));
  } while (r === 'partage');
  return r;
}

export async function wonBox(run) {
  const stop = cascade(); sfx('victoire');
  const d = run.daily && P.daily[run.daily];
  let r;
  do {
    r = await dialog({
      title: 'Partie gagnée', closable: false, clear: true, w: 420,
      body: h('div', h('p', h('b', 'Huit disques propres, plus un seul virus.')), h('p', `Meilleure main : ${handName(run.stats.bestType).toLowerCase()}, ${num(run.stats.best)}.`), h('p', `Mains abattues : ${run.stats.hands}, dont ${run.stats.flops} au flop.`), h('p.mut', `Graine ${run.seed}`)),
      buttons: [d ? { t: 'Partager', v: 'partage' } : { t: 'Nouvelle partie', v: 'nouvelle' }, P.full && !run.daily ? { t: 'Continuer sans fin', v: 'sansfin', go: true } : { t: 'Terminer', v: 'fin', go: true }]
    });
    if (r === 'partage') await share(shareText(d, run.daily));
  } while (r === 'partage');
  stop();
  return r;
}
