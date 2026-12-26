// La page du mode « Carte mère » : nouvelle partie, défi du jour, catalogue, statistiques, version complète.
import { pc, tr } from '../lang.js';
import { TARGET } from '../config.js';
import { EXTS, RARITY } from '../core/extensions.js';
import { DECKS, DIFFS, diskName } from '../core/items.js';
import { chip } from './art.js';
import * as bill from './billing.js';
import { backSVG } from './cardart.js';
import { $, $$, h, icon, num } from './dom.js';
import { share, shareText } from './endings.js';
import { current, levelName, openGame, rules, start } from './game.js';
import { handName } from './hw.js';
import { P, deckState, extUnlocked, save, today } from './profile.js';
import { sfx } from './sfx.js';
import { alertBox, dialog, notify } from './dialog.js';

/* ---------- La page du mode ---------- */
export function specialView(app) {
  const r = current(), on = r && !['lost', 'won'].includes(r.phase), exts = Object.keys(EXTS).filter(extUnlocked).length;
  const row = (t, d, fn) => h('button.strip', { onclick: () => { sfx('clic'); fn(); } }, h('span', h('b', t), h('small', d)));
  app.append(h('div.page.special', h('a.up', { href: '#/home' }, tr('← Games', '← Jeux')),
    h('header.lead', h('span', { html: chip(84) }), h('div', h('h1', tr('Motherboard', 'Carte mère')), h('p', tr('An infected PC, eight drives to clean. Your poker hands score points, and your add-ons multiply them.', 'Un PC infecté, huit disques à nettoyer. Vos mains de poker marquent des points, et vos extensions les multiplient.')))),
    h('ol.speed', { 'aria-label': tr('Speed', 'Vitesse') }, tr([['On the flop', '×2'], ['On the turn', '×1.5'], ['On the river', '×1']], [['Au flop', '×2'], ['À la turn', '×1,5'], ['À la river', '×1']]).map(([a, b]) => h('li', h('b', b), a))),
    h('p.soft', tr('Playing early pays more, waiting makes a better hand. The whole mode comes down to that choice.', 'Abattre tôt rapporte plus, attendre améliore la main. Tout le mode tient dans ce choix.')),
    h('div.go2', on ? h('button.btn.go.big', { onclick: () => { sfx('clic'); openGame(); } }, tr(`Resume: ${diskName(r.disk)}\\${levelName(r, r.disk, r.level)}`, `Reprendre : ${diskName(r.disk)}\\${levelName(r, r.disk, r.level)}`)) : null,
      h('button.btn.big', { class: on ? '' : 'go', onclick: () => { sfx('clic'); newGame(); } }, tr('New run', 'Nouvelle partie'))),
    h('div.strips', row(tr('Daily challenge', 'Défi du jour'), P.daily[today()] ? tr('Already played. The next one arrives at midnight.', 'Déjà joué. Le prochain arrive à minuit.') : tr('The same run for everyone, one try only.', 'Même partie pour tout le monde, un seul essai.'), daily), row(tr('Rules', 'Règles'), tr('In one minute.', 'En une minute.'), rules), row(tr('Add-ons', 'Extensions'), tr(`${exts} of ${Object.keys(EXTS).length} unlocked.`, `${exts} sur ${Object.keys(EXTS).length} débloquées.`), catalog),
      row(tr('Statistics', 'Statistiques'), tr(`Runs: ${num(P.stats.parties)}. Wins: ${num(P.stats.victoires)}.`, `${num(P.stats.parties)} parties, ${num(P.stats.victoires)} victoires.`), stats), row(tr('Full version', 'Version complète'), P.full ? tr('Active.', 'Activée.') : tr(`Four decks, two difficulties, endless mode, three felts.`, `Quatre jeux, deux difficultés, le mode sans fin, trois tapis.`), register))));
}

/* ---------- Nouvelle partie ---------- */
export async function newGame() {
  let deck = DECKS[P.lastDeck] && deckState(DECKS[P.lastDeck]) === 'ok' ? P.lastDeck : 'standard', diff = DIFFS[P.lastDiff] && (!DIFFS[P.lastDiff].full || P.full) ? P.lastDiff : 0;
  const info = h('p.deckinfo'), seed = h('input.sunk', { type: 'text', maxlength: 12, placeholder: tr('random', 'au hasard'), autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': tr('Seed', 'Graine') });
  const paint = () => {
    const d = DECKS[deck], st = deckState(d);
    $$('.deckpick button', body).forEach(b => b.setAttribute('aria-pressed', b.dataset.id === deck));
    info.replaceChildren(h('b', d.nom), ' ', st === 'bloque' ? tr(`To unlock: ${d.unlock.txt.replace(/^./, c => c.toLowerCase())}.`, `À débloquer : ${d.unlock.txt.toLowerCase()}.`) : d.desc, st === 'complet' ? h('span.mut', tr(' Full version.', ' Version complète.')) : '');
    const go = $('footer .go', body.closest('.dlg') || body); if (go) go.disabled = st === 'bloque';
  };
  const body = h('div',
    h('div.deckpick', Object.values(DECKS).map(d => h('button', { 'data-id': d.id, class: deckState(d), 'aria-label': d.nom, onclick: () => { deck = d.id; sfx('choisir'); paint(); } }, h('span', { html: backSVG(d.dos) }), h('small', d.nom)))),
    info,
    h('div.gb', h('h3', tr('Difficulty', 'Difficulté')), DIFFS.map((d, i) => h('label.opt', h('input', { type: 'radio', name: 'diff', checked: i === diff, onchange: () => { diff = i; sfx('clic'); } }), h('span', h('b', d.nom), ' ', d.desc, d.full && !P.full ? h('span.mut', tr(' Full version.', ' Version complète.')) : '')))),
    h('details', h('summary', tr('Replay a seed', 'Rejouer une graine')), h('label.opt', tr('Seed', 'Graine'), seed)));
  const ok = await dialog({ title: tr('New run', 'Nouvelle partie'), w: 460, body, buttons: [{ t: tr('Cancel', 'Annuler'), v: null }, { t: tr('Play', 'Jouer'), v: true, go: true }], onopen: paint });
  if (!ok) return;
  if ((DECKS[deck].full || DIFFS[diff].full) && !P.full) return register();
  const c = current();
  if (c && !['lost', 'won'].includes(c.phase) && c.stats.hands > 0 && !await alertBox(tr('Run in progress', 'Partie en cours'), tr('Starting a new run erases the current one.', 'Commencer une nouvelle partie efface celle en cours.'), [{ t: tr('Keep it', 'Garder'), v: false }, { t: tr('Start over', 'Recommencer'), v: true, go: true }])) return openGame();
  P.lastDeck = deck; P.lastDiff = diff; save();
  start({ deck, diff, seed: seed.value.trim().toUpperCase() || undefined });
}

/* ---------- Défi du jour ---------- */
export async function daily() {
  const d = today(), done = P.daily[d], c = current();
  if (c?.daily === d && !done) return openGame();
  const hist = Object.entries(P.daily).sort().reverse().slice(0, 5);
  const r = await dialog({
    title: tr('Daily challenge', 'Défi du jour'), w: 420,
    body: h('div', h('p', done ? tr('You have already played today’s challenge. The next one arrives at midnight.', 'Défi déjà joué aujourd’hui. Le prochain arrive à minuit.') : tr('Same deck, same shops, same viruses for everyone. One try only.', 'Même jeu, mêmes boutiques, mêmes virus pour tout le monde. Un seul essai.')), done ? h('pre.share', shareText(done, d)) : h('p.mut', tr('Standard deck, normal difficulty, every add-on.', 'Jeu standard, difficulté normale, toutes les extensions.')),
      hist.length ? h('div.gb', h('h3', tr('Your recent challenges', 'Vos derniers défis')), h('table.tab', h('tbody', hist.map(([k, x]) => h('tr', h('td', tr(k.slice(5).replace('-', '/'), k.split('-').reverse().slice(0, 2).join('/'))), h('td', x.won ? tr('Won', 'Gagné') : tr(`Stopped on ${diskName(x.disk)}`, `Arrêté sur ${diskName(x.disk)}`)), h('td', num(x.best))))))) : null),
    buttons: done ? [{ t: tr('Share', 'Partager'), v: 'p' }, { t: tr('Close', 'Fermer'), v: null, go: true }] : [{ t: tr('Later', 'Plus tard'), v: null }, { t: tr('Take the challenge', 'Relever le défi'), v: 'go', go: true }]
  });
  if (r === 'p') return share(shareText(done, d));
  if (r !== 'go') return;
  if (c && c.stats.hands > 0 && !['lost', 'won'].includes(c.phase) && !await alertBox(tr('Run in progress', 'Partie en cours'), tr('The challenge replaces the run in progress, which will be lost.', 'Le défi remplace la partie en cours, qui sera perdue.'), [{ t: tr('Keep my run', 'Garder ma partie'), v: false }, { t: tr('Start the challenge', 'Lancer le défi'), v: true, go: true }])) return;
  start({ seed: 'JOUR-' + d, daily: d });
}

/* ---------- Catalogue ---------- */
export function catalog() {
  const ids = Object.keys(EXTS).sort((a, b) => EXTS[a].rar - EXTS[b].rar), ok = ids.filter(extUnlocked).length;
  dialog({ title: tr('Add-ons', 'Extensions'), w: 620, buttons: [], body: h('div.cat',
    h('p.mut', tr(`${ok} of ${ids.length} add-ons available.`, `${ok} extensions sur ${ids.length} disponibles.`)),
    [0, 1, 2].map(r => h('section.grp', h('h3', tr(RARITY[r].nom, RARITY[r].nom + 's')), ids.filter(i => EXTS[i].rar === r).map(id => {
      const d = EXTS[id], un = extUnlocked(id), st = d.unlock && P.stats[d.unlock.stat] || 0;
      return h('div.sale', { class: un ? '' : 'lock' }, icon(d.icon, 36), h('div.d', h('b', d.nom), h('span', un ? d.desc({ id }) : tr(`To unlock: ${d.unlock.txt.replace(/^./, c => c.toLowerCase())} (${Math.min(st, d.unlock.n)}/${d.unlock.n})`, `À débloquer : ${d.unlock.txt.toLowerCase()} (${Math.min(st, d.unlock.n)}/${d.unlock.n})`))));
    })))) });
}

/* ---------- Statistiques ---------- */
export function stats() {
  const s = P.stats, T = Object.entries(s.types).sort((a, b) => b[1] - a[1]), max = T[0]?.[1] || 1, line = (a, b) => h('tr', h('td', a), h('td', b));
  dialog({ title: tr('Motherboard statistics', 'Statistiques du mode'), w: 440, buttons: [{ t: tr('Close', 'Fermer'), go: true }], body: h('div',
    h('table.tab', h('tbody', line(tr('Runs', 'Parties'), num(s.parties)), line(tr('Wins', 'Victoires'), `${num(s.victoires)}${s.parties ? ` (${pc(Math.round(s.victoires / s.parties * 100))})` : ''}`), line(tr('Hands played', 'Mains abattues'), num(s.mains)), line(tr('Furthest drive', 'Disque le plus loin'), s.disqueMax ? diskName(Math.min(s.disqueMax, 40)) : 'C:'), line(tr('Best hand', 'Meilleure main'), s.best ? `${num(s.best)} (${handName(s.bestType).toLowerCase()})` : '–'), line(tr('Viruses removed', 'Virus supprimés'), num(s.virus)), line(tr('Losses', 'Défaites'), num(s.bsod)))),
    T.length ? h('div.gb', h('h3', tr('What you play', 'Ce que vous abattez')), T.map(([k, v]) => h('div.barrow', h('span', handName(k)), h('div.prog', h('i', { style: { '--p': v / max * 100 + '%' } })), h('b', num(v))))) : h('p.mut', tr('Play a hand to fill this chart.', 'Jouez une main pour remplir ce graphique.'))) });
}

/* ---------- Version complète ---------- */
export async function register() {
  if (P.full) return alertBox(tr('Full version', 'Version complète'), tr('It is already active on this device. Thank you.', 'Elle est déjà activée sur cet appareil. Merci.'));
  const li = t => h('li', t), err = h('p.err', { role: 'alert' });
  const inApp = TARGET === 'app', key = h('input.sunk', { type: 'text', placeholder: 'XXXXXX-XXXX', 'aria-label': tr('Test key', 'Clé de test'), autocomplete: 'off', autocapitalize: 'characters' });
  const p = bill.price();
  await dialog({
    title: tr('Full version', 'Version complète'), w: 440,
    body: h('div', h('p', tr('Poker, the course and a complete Motherboard run are free, with no ads and no time limit.', 'Le poker, les cours et la partie entière de Carte mère sont gratuits, sans publicité ni limite de durée.')),
      h('p', h('b', tr('The full version adds:', 'La version complète ajoute :'))), h('ul', li(tr('Four decks: Two-tone, Faceless, Turbo, Used PC', 'Quatre jeux de cartes : Bicolore, Sans visage, Turbo, PC d’occasion')), li(tr('The Expert and Overheat difficulties', 'Les difficultés Expert et Surchauffe')), li(tr('Endless mode, after drive J:', 'Le mode sans fin, après le disque J:')), li(tr('Three felt colors', 'Trois couleurs de tapis'))),
      h('p.price', inApp ? (p ? tr(`${p}, one time only.`, `${p}, une seule fois.`) : tr('Connecting to the store…', 'Connexion à la boutique…')) : tr(`Planned price: ${p}, one time only, in the mobile app.`, `Prix prévu : ${p}, une seule fois, dans l’application mobile.`)),
      inApp ? h('button.link', { onclick: async () => { err.textContent = await bill.restore() ? tr('Purchase restored.', 'Achat retrouvé.') : tr('No purchase found on this account.', 'Aucun achat trouvé sur ce compte.'); } }, tr('Restore my purchase', 'Restaurer mon achat')) : h('label.opt', tr('Test key', 'Clé de test'), key), err),
    buttons: [{ t: tr('Later', 'Plus tard'), v: null }, inApp ? { t: tr('Buy', 'Acheter'), go: true, off: !bill.canBuy(), keep: true, fn: async done => { const e = await bill.buy(); e ? (err.textContent = e) : done(); } } : { t: tr('Use the key', 'Valider la clé'), go: true, keep: true, fn: done => { bill.redeem(key.value) ? done() : (err.textContent = tr('This key is not valid.', 'Cette clé n’est pas valide.'), sfx('erreur')); } }]
  });
}
bill.onFull(() => { sfx('victoire'); notify(tr('Full version active', 'Version complète activée'), tr('Four decks, two difficulties, endless mode and three felts are available.', 'Quatre jeux, deux difficultés, le mode sans fin et trois tapis sont disponibles.')); });

/** Après une partie perdue, une fois par jour au plus, et jamais avant la troisième partie. */
export function offer() {
  if (P.full || P.nag === today() || P.stats.parties < 3) return;
  P.nag = today(); save();
  notify(tr('Full version', 'Version complète'), tr(`Four more decks, two difficulties and endless mode. ${bill.price() ? bill.price() + ', one time only.' : ''}`, `Quatre autres jeux, deux difficultés et le mode sans fin. ${bill.price() ? bill.price() + ', une seule fois.' : ''}`), null, 6000);
}
