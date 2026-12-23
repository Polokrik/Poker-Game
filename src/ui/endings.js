// Fin de niveau, défaite, victoire et partage.
import { tr } from '../lang.js';
import { EXTS } from '../core/extensions.js';
import { DECKS, LEVELS, VIRUSES, diskName } from '../core/items.js';
import { cascade } from './cascade.js';
import { h, num, wait } from './dom.js';
import { handName } from './hw.js';
import { P } from './profile.js';
import { sfx } from './sfx.js';
import { dialog, notify } from './dialog.js';

const KB = tr('KB', 'Ko');
/** Une ligne de gains : la partie ne garde que des codes. */
const gainText = x => ({
  level: () => tr(`${LEVELS[x.i].nom} cleaned`, `${LEVELS[x.i].nom} nettoyé`), hands: () => tr(`${x.n} hand${x.n > 1 ? 's' : ''} left`, `${x.n} main${x.n > 1 ? 's' : ''} non jouée${x.n > 1 ? 's' : ''}`),
  interest: () => tr('Interest (1 per 5 KB)', 'Intérêts (1 par tranche de 5 Ko)'), ext: () => EXTS[x.id].nom, beta: () => tr('The beta version crashed', 'La version bêta a planté')
}[x.k]?.() ?? x.txt); // txt : sauvegarde de la version 2.0
/** Niveau nettoyé : le détail des gains s'affiche ligne à ligne. */
export function resultBox(run) {
  const g = run.lastGains;
  return dialog({
    title: tr('Level cleaned', 'Niveau nettoyé'), closable: false, buttons: [{ t: tr('Open the shop', 'Ouvrir la boutique'), go: true, v: true }],
    onopen: async (done, el) => {
      const rows = [...el.querySelectorAll('.gain')]; await wait(120);
      for (let i = 0; i < rows.length; i++) { await wait(P.set.rapide ? 90 : 190); rows[i].classList.add('in'); sfx('ko', i); }
    },
    body: h('div', h('p', tr(`${num(run.score)} points for a target of ${num(run.target)}.`, `${num(run.score)} points pour un objectif de ${num(run.target)}.`)),
      h('div.gains', g.map(x => h('div.gain', h('span', gainText(x)), h('b', x.ko ? `+${x.ko} ${KB}` : '–'))), h('div.gain.sum', h('span', tr('In stock', 'En réserve')), h('b', `${run.ko} ${KB}`))))
  });
}

export function shareText(d, date) {
  const line = Array.from({ length: 8 }, (_, i) => (d.won || i < d.disk ? '■' : i === d.disk ? '▣' : '□')).join('');
  return tr(
    `Motherboard, daily challenge ${date}\n${line} ${d.won ? 'won' : `stopped on ${diskName(d.disk)} (${LEVELS[d.level].nom.toLowerCase()})`}\nBest hand: ${d.type ? handName(d.type).toLowerCase() : '–'}, ${num(d.best)}`,
    `Carte mère, défi du ${date.split('-').reverse().join('/')}\n${line} ${d.won ? 'gagné' : `arrêté sur ${diskName(d.disk)} (${LEVELS[d.level].nom.toLowerCase()})`}\nMeilleure main : ${d.type ? handName(d.type).toLowerCase() : '–'}, ${num(d.best)}`);
}
export async function share(text) {
  const url = location.protocol.startsWith('http') && !/localhost$/.test(location.hostname) ? location.origin + location.pathname : '';
  const native = window.Capacitor?.Plugins?.Share;
  if (native) return void await native.share({ text }).catch(() => {});
  try { if (navigator.share) return void await navigator.share({ text: text + (url ? '\n' + url : '') }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + (url ? '\n' + url : '')); notify(tr('Copied', 'Copié'), tr('The result is on your clipboard.', 'Le résultat est dans le presse-papiers.')); } catch { notify(tr('Could not copy', 'Copie impossible'), tr('The browser blocked access to the clipboard.', 'Le navigateur a refusé l’accès au presse-papiers.')); }
}

/** Partie perdue : ce qu'il manquait, et de quoi repartir. */
export async function lostBox(run, score, target) {
  const d = run.daily && P.daily[run.daily], line = (a, b) => h('tr', h('td', a), h('td', b));
  const where = `${diskName(run.disk)}\\${run.level === 2 ? VIRUSES[run.virus.id].nom : LEVELS[run.level].nom.toLowerCase()}`;
  let r;
  do {
    r = await dialog({
      title: tr('Run lost', 'Partie perdue'), closable: false, w: 400,
      body: h('div.lost', h('p', tr(`You were ${num(target - score)} points short on ${where}.`, `Il manquait ${num(target - score)} points sur ${where}.`)), h('table.tab', h('tbody',
        line('Score', tr(`${num(score)} of ${num(target)}`, `${num(score)} sur ${num(target)}`)), line(tr('Best hand', 'Meilleure main'), run.stats.bestType ? `${handName(run.stats.bestType)}, ${num(run.stats.best)}` : tr('none', 'aucune')),
        line(tr('Hands played', 'Mains abattues'), tr(`${run.stats.hands}, ${run.stats.flops} on the flop`, `${run.stats.hands}, dont ${run.stats.flops} au flop`)), line(tr('Deck and seed', 'Jeu et graine'), `${DECKS[run.deckId].nom}, ${run.seed}`)))),
      buttons: [{ t: tr('Quit', 'Quitter'), v: 'fin' }, d ? { t: tr('Share the challenge', 'Partager le défi'), v: 'partage', go: true } : { t: tr('New run', 'Nouvelle partie'), v: 'encore', go: true }]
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
      title: tr('Run won', 'Partie gagnée'), closable: false, clear: true, w: 420,
      body: h('div', h('p', h('b', tr('Eight clean drives, not a single virus left.', 'Huit disques propres, plus un seul virus.'))), h('p', tr(`Best hand: ${handName(run.stats.bestType).toLowerCase()}, ${num(run.stats.best)}.`, `Meilleure main : ${handName(run.stats.bestType).toLowerCase()}, ${num(run.stats.best)}.`)), h('p', tr(`Hands played: ${run.stats.hands}, ${run.stats.flops} on the flop.`, `Mains abattues : ${run.stats.hands}, dont ${run.stats.flops} au flop.`)), h('p.mut', tr(`Seed ${run.seed}`, `Graine ${run.seed}`))),
      buttons: [d ? { t: tr('Share', 'Partager'), v: 'partage' } : { t: tr('New run', 'Nouvelle partie'), v: 'nouvelle' }, P.full && !run.daily ? { t: tr('Keep going, endless', 'Continuer sans fin'), v: 'sansfin', go: true } : { t: tr('Finish', 'Terminer'), v: 'fin', go: true }]
    });
    if (r === 'partage') await share(shareText(d, run.daily));
  } while (r === 'partage');
  stop();
  return r;
}
