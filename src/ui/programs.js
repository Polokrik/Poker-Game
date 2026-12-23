// Les autres programmes du bureau : nouvelle partie, défi, catalogue, statistiques, options, version complète.
import { ACADEMY, TARGET, VERSION } from '../config.js';
import { EXTS, RARITY } from '../core/extensions.js';
import { DECKS, DIFFS, diskName } from '../core/items.js';
import { logo } from './art.js';
import * as bill from './billing.js';
import { backSVG } from './cardart.js';
import { $, $$, h, icon, num } from './dom.js';
import { share, shareText } from './endings.js';
import { current, openGame, start } from './game.js';
import { handName } from './hw.js';
import { P, deckState, extUnlocked, save, saveRun, today } from './profile.js';
import { isArmed, setHaptics, setSound, sfx } from './sfx.js';
import { startMusic, stopMusic } from './music.js';
import { alertBox, dialog, getWin, notify, openWin } from './wm.js';

/* ---------- Nouvelle partie ---------- */
export async function newGame() {
  let deck = DECKS[P.lastDeck] && deckState(DECKS[P.lastDeck]) === 'ok' ? P.lastDeck : 'standard', diff = DIFFS[P.lastDiff] && (!DIFFS[P.lastDiff].full || P.full) ? P.lastDiff : 0;
  const info = h('p.deckinfo'), seed = h('input.sunk', { type: 'text', maxlength: 12, placeholder: 'au hasard', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Graine' });
  const paint = () => {
    const d = DECKS[deck], st = deckState(d);
    $$('.deckpick button', body).forEach(b => b.setAttribute('aria-pressed', b.dataset.id === deck));
    info.replaceChildren(h('b', d.nom), ' ', st === 'bloque' ? `À débloquer : ${d.unlock.txt.toLowerCase()}.` : d.desc, st === 'complet' ? h('span.mut', ' Version complète.') : '');
    const go = $('.foot .go', body.closest('.win') || body); if (go) go.disabled = st === 'bloque';
  };
  const body = h('div',
    h('div.deckpick', Object.values(DECKS).map(d => h('button', { 'data-id': d.id, class: deckState(d), 'aria-label': d.nom, onclick: () => { deck = d.id; sfx('choisir'); paint(); } }, h('span', { html: backSVG(d.dos) }), h('small', d.nom)))),
    info,
    h('div.gb', h('h3', 'Difficulté'), DIFFS.map((d, i) => h('label.opt', h('input', { type: 'radio', name: 'diff', checked: i === diff, onchange: () => { diff = i; sfx('clic'); } }), h('span', h('b', d.nom), ' ', d.desc, d.full && !P.full ? h('span.mut', ' Version complète.') : '')))),
    h('details', h('summary', 'Rejouer une graine'), h('label.opt', 'Graine', seed)));
  const ok = await dialog({ title: 'Nouvelle partie', ic: 'applications-games', w: 460, body, buttons: [{ t: 'Annuler', v: null }, { t: 'Jouer', v: true, go: true }], onopen: paint });
  if (!ok) return;
  if ((DECKS[deck].full || DIFFS[diff].full) && !P.full) return register();
  const c = current();
  if (c && !['lost', 'won'].includes(c.phase) && c.stats.hands > 0 && !await alertBox('dialog-warning', 'Partie en cours', 'Commencer une nouvelle partie efface celle en cours.', [{ t: 'Garder', v: false }, { t: 'Recommencer', v: true, go: true }])) return openGame();
  P.lastDeck = deck; P.lastDiff = diff; save();
  start({ deck, diff, seed: seed.value.trim().toUpperCase() || undefined });
}

/* ---------- Défi du jour ---------- */
export async function daily() {
  const d = today(), done = P.daily[d], c = current();
  if (c?.daily === d && !done) return openGame();
  const hist = Object.entries(P.daily).sort().reverse().slice(0, 5);
  const r = await dialog({
    title: 'Défi du jour', ic: 'office-calendar', w: 420,
    body: h('div', h('div.row', icon('office-calendar', 48), h('div', h('p', done ? 'Défi déjà joué aujourd’hui. Le prochain arrive à minuit.' : 'Même jeu, mêmes boutiques, mêmes virus pour tout le monde. Un seul essai.'), done ? h('pre.share', shareText(done, d)) : h('p.mut', 'Jeu standard, difficulté normale, toutes les extensions.'))),
      hist.length ? h('div.gb', h('h3', 'Vos derniers défis'), h('table.tab', h('tbody', hist.map(([k, x]) => h('tr', h('td', k.split('-').reverse().slice(0, 2).join('/')), h('td', x.won ? 'PC nettoyé' : `Arrêté sur ${diskName(x.disk)}`), h('td', num(x.best))))))) : null),
    buttons: done ? [{ t: 'Partager', v: 'p' }, { t: 'Fermer', v: null, go: true }] : [{ t: 'Plus tard', v: null }, { t: 'Relever le défi', v: 'go', go: true }]
  });
  if (r === 'p') return share(shareText(done, d));
  if (r !== 'go') return;
  if (c && c.stats.hands > 0 && !['lost', 'won'].includes(c.phase) && !await alertBox('dialog-warning', 'Partie en cours', 'Le défi remplace la partie en cours, qui sera perdue.', [{ t: 'Garder ma partie', v: false }, { t: 'Lancer le défi', v: true, go: true }])) return;
  start({ seed: 'JOUR-' + d, daily: d });
}

/* ---------- Catalogue ---------- */
export function catalog() {
  const ids = Object.keys(EXTS).sort((a, b) => EXTS[a].rar - EXTS[b].rar), ok = ids.filter(extUnlocked).length;
  const w = openWin({ id: 'cat', title: 'Gestionnaire d’extensions', ic: 'system-installer', w: 560, tall: true, body: h('div.cat',
    h('p.pad', `${ok} extensions sur ${ids.length} disponibles.`),
    [0, 1, 2].map(r => h('section.grp', h('h3', RARITY[r].nom + 's'), ids.filter(i => EXTS[i].rar === r).map(id => {
      const d = EXTS[id], un = extUnlocked(id), st = d.unlock && P.stats[d.unlock.stat] || 0;
      return h('div.sale', { class: un ? '' : 'lock' }, icon(un ? d.icon : 'dialog-warning', 36), h('div.d', h('b', d.nom), h('span', un ? d.desc({ id }) : `À débloquer : ${d.unlock.txt.toLowerCase()} (${Math.min(st, d.unlock.n)}/${d.unlock.n})`)));
    })))) });
  return w;
}

/* ---------- Statistiques ---------- */
export function stats() {
  const s = P.stats, T = Object.entries(s.types).sort((a, b) => b[1] - a[1]), max = T[0]?.[1] || 1, line = (a, b) => h('tr', h('td', a), h('td', b));
  openWin({ id: 'stats', title: 'Moniteur système', ic: 'utilities-system-monitor', w: 440, body: h('div.pad',
    h('table.tab', h('tbody', line('Parties', num(s.parties)), line('Victoires', `${num(s.victoires)}${s.parties ? ` (${Math.round(s.victoires / s.parties * 100)} %)` : ''}`), line('Mains abattues', num(s.mains)), line('Disque le plus loin', s.disqueMax ? diskName(Math.min(s.disqueMax, 40)) : 'C:'), line('Meilleure main', s.best ? `${num(s.best)} (${handName(s.bestType).toLowerCase()})` : '–'), line('Virus supprimés', num(s.virus)), line('Écrans bleus', num(s.bsod)))),
    T.length ? h('div.gb', h('h3', 'Ce que vous abattez'), T.map(([k, v]) => h('div.barrow', h('span', handName(k)), h('div.prog', h('i', { style: { '--p': v / max * 100 + '%' } })), h('b', num(v))))) : h('p.mut', 'Jouez une main pour remplir ce graphique.')) });
}

/* ---------- Options ---------- */
const THEMES = [['bleu', 'Bleu', false], ['olive', 'Olive', true], ['argent', 'Argent', true], ['nuit', 'Nuit', true]];
export function applySettings() {
  document.documentElement.dataset.theme = P.set.theme;
  setSound(P.set.son, P.set.volume); setHaptics(P.set.vibre);
  if (isArmed()) P.set.son && P.set.musique ? startMusic() : stopMusic();
}
export function options() {
  const S = P.set, set = (k, v) => { S[k] = v; save(); applySettings(); };
  const chk = (k, t) => h('label.opt', h('input', { type: 'checkbox', checked: S[k], onchange: e => { set(k, e.target.checked); sfx('clic'); } }), t);
  return dialog({
    title: 'Options', ic: 'preferences-system', w: 400, buttons: [{ t: 'Fermer', go: true }], body: h('div',
      h('div.gb', h('h3', 'Son'), chk('son', 'Activer le son'), chk('musique', 'Musique'), h('label.opt', 'Volume', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: String(S.volume), oninput: e => set('volume', +e.target.value), onchange: () => sfx('points', 3) }))),
      h('div.gb', h('h3', 'Jeu'), chk('rapide', 'Décompte rapide'), 'vibrate' in navigator ? chk('vibre', 'Vibrations') : null),
      h('div.gb', h('h3', 'Apparence'), h('div.themes', THEMES.map(([id, t, full]) => h('button', { 'data-theme': id, 'aria-pressed': S.theme === id, onclick: e => { if (full && !P.full) return register(); set('theme', id); sfx('clic'); $$('.themes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.theme === id)); } }, h('i'), t, full && !P.full ? h('small', 'complète') : null)))),
      h('button.link', { onclick: async () => { if (await alertBox('dialog-warning', 'Tout effacer', 'Statistiques, déblocages et partie en cours seront supprimés de cet appareil. La version complète reste acquise.', [{ t: 'Annuler', v: false, go: true }, { t: 'Tout effacer', v: true }])) { const full = P.full; saveRun(null); try { localStorage.removeItem('carte-mere:profil'); if (full) localStorage.setItem('carte-mere:profil', JSON.stringify({ full: true })); } catch { /* rien à effacer */ } location.reload(); } } }, 'Effacer ma progression'))
  });
}

/* ---------- Version complète ---------- */
export async function register() {
  if (P.full) return alertBox('application-certificate', 'Version complète', 'Votre exemplaire est enregistré. Merci.');
  const li = (ic, t) => h('div.row.tight', icon(ic, 26), h('span', t)), err = h('p.err', { role: 'alert' });
  const inApp = TARGET === 'app', key = h('input.sunk', { type: 'text', placeholder: 'XXXXXX-XXXX', 'aria-label': 'Clé de série', autocomplete: 'off', autocapitalize: 'characters' });
  const p = bill.price();
  await dialog({
    title: 'Enregistrer Carte mère', ic: 'application-certificate', w: 440,
    body: h('div', h('p', 'La version d’évaluation contient le jeu entier : huit disques, toutes les extensions, le défi du jour, sans limite de durée et sans publicité.'),
      h('div.gb', h('h3', 'La version complète ajoute'), li('applications-games', 'Quatre jeux de cartes : Bicolore, Sans visage, Turbo, PC d’occasion'), li('utilities-system-monitor', 'Les difficultés Expert et Surchauffe'), li('view-refresh', 'Le mode sans fin, après le disque J:'), li('preferences-desktop-theme', 'Trois thèmes de bureau')),
      h('p.price', inApp ? (p ? `${p}, une seule fois.` : 'Connexion à la boutique…') : `Prix prévu : ${p}, une seule fois, dans l’application mobile.`),
      inApp ? h('button.link', { onclick: async () => { err.textContent = await bill.restore() ? 'Achat retrouvé.' : 'Aucun achat trouvé sur ce compte.'; } }, 'Restaurer mon achat') : h('label.opt', 'Clé de test', key), err),
    buttons: [{ t: 'Continuer l’évaluation', v: null }, inApp ? { t: 'Acheter', go: true, off: !bill.canBuy(), keep: true, fn: async done => { const e = await bill.buy(); e ? (err.textContent = e) : done(); } } : { t: 'Valider la clé', go: true, keep: true, fn: done => { bill.redeem(key.value) ? done() : (err.textContent = 'Cette clé n’est pas valide.', sfx('erreur')); } }]
  });
}
bill.onFull(() => { sfx('victoire'); notify('application-certificate', 'Version complète activée', 'Quatre jeux, deux difficultés, le mode sans fin et les thèmes sont disponibles.'); });

/** Un rappel de partagiciel, après une partie et une fois par jour au plus. */
export function nag() {
  if (P.full || P.nag === today() || P.stats.parties < 3) return;
  P.nag = today(); save();
  notify('application-certificate', 'Version d’évaluation', `Jour ${Math.max(31, P.stats.parties + 30)} sur 30. Elle marche toujours. Vous pouvez aussi l’enregistrer depuis le bureau.`, 7000);
}

export function about() {
  return dialog({ title: 'À propos de Carte mère', ic: 'help-browser', w: 400, body: h('div.row', h('div', { html: logo(64) }), h('div', h('p', h('b', 'Carte mère'), ` ${VERSION}`), h('p', 'Un roguelike de poker pour PC fatigué.'), h('p.mut', 'Les Ko du jeu n’ont aucune valeur et ne s’achètent pas.'), h('p.mut', 'Icônes : projet Tango (domaine public). Polices : Istok Web, Fira Sans, DSEG (licence OFL).'), h('p.mut', 'Sans lien avec Microsoft ni avec les auteurs de Balatro.'))) });
}

/* ---------- Académie (web seulement) ---------- */
export const LESSONS = ACADEMY ? [
  { t: 'Cours de poker', ic: 'help-browser', v: 'home' }, { t: 'Entraînement', ic: 'accessories-calculator', v: 'pre' }, { t: 'Table de poker', ic: 'system-users', v: 'play' }
] : [];
export function academy(l) {
  const url = `academie/index.html#/${l.v}`, open = getWin('aca');
  if (open) { $('iframe', open.el).contentWindow.location.replace(url); return openWin({ id: 'aca' }); }
  openWin({ id: 'aca', title: 'Hold’em Académie', ic: 'help-browser', w: 1000, tall: true, cls: 'framewin', body: h('iframe', { src: url, title: 'Hold’em Académie' }) });
}
