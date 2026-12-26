// La partie du mode « Carte mère » : elle affiche l'état `run` et rejoue les abattages. Toutes les règles sont dans src/core.
import { tr } from '../lang.js';
import { HANDS, SUIT, RANKS, cardName, contains, isFace } from '../core/cards.js';
import { advise, needPerHand } from '../core/coach.js';
import { EXTS, fmtX } from '../core/extensions.js';
import { DECKS, DIFFS, LEVELS, VIRUSES, diskName, handLevel } from '../core/items.js';
import { randomSeed } from '../core/rng.js';
import * as R from '../core/run.js';
import { bestScore, speedOf } from '../core/score.js';
import { glyph } from './art.js';
import { $, $$, h, icon, num, wait } from './dom.js';
import { burst, cardEl, countLed, cpu, handName, led, lightSlot, pcb, setCpu, setLed, virusText } from './hw.js';
import { P, bump, loadRun, pool, save, saveRun } from './profile.js';
import { lostBox, resultBox, wonBox } from './endings.js';
import { music } from './music.js';
import { shopView } from './shop.js';
import { muteBtn } from './settings.js';
import { buzz, sfx } from './sfx.js';
import { hush, say, setFace } from './trefle.js';
import { alertBox, closeTip, dialog, notify } from './dialog.js';

let run = loadRun(), root = null, sel = [], busy = false, skip = false, shown = new Set(), actions = {};
export const current = () => run;
export const setActions = a => { actions = a; };

const FILE_NAMES = tr(['holiday_2001.bmp', 'letter_to_landlord.doc', 'budget_v3_final.xls', 'polyphonic_ringtone.mid', 'class_photo.jpg', 'resume_updated.doc', 'grandma_recipe.txt', 'wolf_wallpaper.bmp', 'my_blog_2004.htm', 'game_walkthrough.txt'], ['vacances_2001.bmp', 'lettre_au_proprio.doc', 'budget_v3_final.xls', 'sonnerie_polyphonique.mid', 'photo_de_classe.jpg', 'cv_a_jour.doc', 'recette_mamie.txt', 'fond_ecran_loup.bmp', 'mon_blog_2004.htm', 'solutions_jeu.txt']);
const DIR_NAMES = tr(['My Documents', 'My Pictures', 'New Folder (4)', 'Burned music', 'Program Files', 'Old PCs', 'Work', 'To sort', 'Backup 2003', 'Do not open'], ['Mes documents', 'Mes images', 'Nouveau dossier (4)', 'Musique gravée', 'Program Files', 'Anciens PC', 'Travail', 'À trier', 'Sauvegarde 2003', 'Ne pas ouvrir']);
const seedNum = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export function levelName(r, disk, level) {
  if (level === 2) return VIRUSES[r.virus.id].nom;
  const L = level ? DIR_NAMES : FILE_NAMES;
  return L[(seedNum(r.seed) + disk * 3) % L.length];
}
const LEVEL_ICON = ['text-x-generic', 'folder', 'virus'];

/* ---------- Ouvrir, reprendre, recommencer ---------- */
/** La page de jeu. Renvoie de quoi la quitter proprement. */
export function runView(app) {
  if (!run) return void location.replace('#/special');
  sel = []; shown = new Set(); busy = false;
  root = h('section.run'); app.append(root);
  const ro = new ResizeObserver(size); ro.observe(root);
  render();
  return () => { ro.disconnect(); hush(); closeTip(); root = null; };
}
export function openGame(r) {
  if (r) { run = r; sel = []; shown = new Set(); busy = false; persist(); }
  if (!run) return;
  if (root) render(); else location.hash = '#/run';
}
const quit = () => { location.hash = '#/special'; };
export function start({ deck = 'standard', diff = 0, seed, daily = null } = {}) {
  bump({ parties: 1 });
  openGame(R.newRun({ seed: seed || randomSeed(), deck, diff, daily, unlocked: daily ? null : pool() }));
}
const persist = () => saveRun(run && !['lost'].includes(run.phase) ? run : null);

function render() {
  if (!root || !run) return;
  closeTip();
  const v = { select: selectView, play: playView, shop: () => shopView(run, api), result: resultView, won: resultView }[run.phase];
  if (!v) return;
  const boss = run.phase === 'play' && run.level === 2;
  root.classList.toggle('virus', boss); music(boss ? 'virus' : run.phase === 'shop' ? 'boutique' : 'special');
  root.replaceChildren(topbar(), v());
  size();
  tutorial();
}
export const api = { render: () => render(), persist: () => persist(), root: () => root, leave };

// Le tapis peut changer de largeur après coup (police chargée, fenêtre redimensionnée) : les cartes suivent.
const feltWatch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => size());
let watched = null;
function size() {
  if (!root) return;
  const f = $('.felt', root); if (!f) return;
  if (feltWatch && f !== watched) { feltWatch.disconnect(); feltWatch.observe(watched = f); }
  const n = Math.max(6, run.hole.length), W = f.clientWidth - 16, H = f.clientHeight - (f.clientHeight < 280 ? 44 : 58);
  const cw = Math.min(118, (H / 2) / 1.408, (W - 4 * 7) / 5);
  f.style.setProperty('--bw', Math.floor(cw) + 'px');
  f.style.setProperty('--hw', Math.floor(Math.min(cw, (W - (n - 1) * 4) / n)) + 'px');
}

/* ---------- En-tête et menu ---------- */
function topbar() {
  const t = run.phase === 'shop' ? tr('Shop', 'Boutique') : run.phase === 'play' ? levelName(run, run.disk, run.level) : tr(`Drive ${diskName(run.disk)}`, `Disque ${diskName(run.disk)}`);
  return h('header.tbar', h('button.btn.back', { onclick: () => { sfx('clic'); quit(); }, 'aria-label': tr('Leave the game', 'Quitter la partie') }, '←'),
    h('b.ttl', t.replace(/_/g, '_\u200b')), counts(), muteBtn(), h('button.btn.ic', { onclick: menu, 'aria-label': 'Menu', html: glyph('menu') }));
}
/** Ce qu'il reste : mains, défausses, Ko, pioche. */
function counts() {
  const it = run.phase === 'play' ? tr([['hands', run.hands], ['discards', run.discards], ['KB', run.ko]], [['mains', run.hands], ['défausses', run.discards], ['Ko', run.ko]]) : tr([['KB', run.ko], ['cards', run.deck.length]], [['Ko', run.ko], ['cartes', run.deck.length]]);
  return h('span.counts', it.map(([k, n]) => h('span', h('b', String(n)), ' ', k)));
}
const refreshStatus = () => $('.counts', root)?.replaceWith(counts());
async function menu() {
  sfx('clic');
  const items = [
    [tr('Hand types', 'Types de main'), showHands], [tr(`My deck (${run.phase === 'play' ? run.draw.length : run.deck.length} to draw)`, `Mon jeu de cartes (pioche : ${run.phase === 'play' ? run.draw.length : run.deck.length})`), showDeck], [tr('Add-on catalog', 'Catalogue des extensions'), actions.catalog],
    [tr(`Sort by ${P.set.tri === 'valeur' ? 'suit' : 'rank'}`, `Trier par ${P.set.tri === 'valeur' ? 'couleur' : 'valeur'}`), () => { P.set.tri = P.set.tri === 'valeur' ? 'suite' : 'valeur'; save(); if (!busy) render(); }],
    [tr('Ask Clover for advice', 'Demander conseil à Trèfle'), coach], [tr('Rules', 'Règles du mode'), () => rules()], ['Options', actions.options], [tr('Abandon the run', 'Abandonner la partie'), giveUp]
  ];
  const f = await dialog({ title: 'Menu', w: 340, buttons: [], body: h('div.menu', items.map(([t, fn], i) => h('button', { 'data-i': i }, t))), onopen: (done, el) => el.addEventListener('click', e => { const b = e.target.closest('.menu button'); if (b) { sfx('clic'); done(items[b.dataset.i][1]); } }) });
  f?.();
}

/* ---------- Choix du niveau ---------- */
function selectView() {
  const first = run.disk - (run.disk % 8), done = run.disk % 8;
  const drives = h('div.drives', Array.from({ length: 8 }, (_, i) => h('div', { class: i < done ? 'ok' : i === done ? 'on' : '' }, icon('drive-harddisk', 28), h('span', diskName(first + i)))));
  const rows = LEVELS.map((L, i) => {
    const st = i < run.level ? 'done' : i === run.level ? 'now' : 'next';
    return h('div.lvl', { class: st }, icon(st === 'done' ? 'user-trash' : LEVEL_ICON[i], 40),
      h('div.d', h('b', levelName(run, run.disk, i)), i === 2 ? h('span.vir', virusText(run.virus) + '.') : null, h('span.mut', st === 'done' ? tr('Cleaned', 'Nettoyé') : tr(`Target ${num(R.targetFor(run, run.disk, i))} · earns ${L.gain} KB`, `Objectif ${num(R.targetFor(run, run.disk, i))} · gain ${L.gain} Ko`))),
      st === 'now' ? h('button.btn.go', { onclick: begin }, tr('Start', 'Lancer')) : null);
  });
  return h('div.view.select', drives, h('div.gb.sunkbox', h('h3', tr(`Contents of ${diskName(run.disk)}`, `Contenu de ${diskName(run.disk)}`)), rows),
    run.exts.length ? h('div.mine', pcb(run, () => { persist(); render(); })) : h('p.mut.hint', tr('The motherboard is empty. The shop opens after each level.', 'La carte mère est vide. La boutique ouvre après chaque niveau.')));
}
function begin() {
  if (busy) return;
  hush(); R.startLevel(run); sel = []; shown = new Set(); persist();
  if (run.level === 2) { sfx('virus'); buzz([60, 40, 60]); } else sfx('clic');
  render();
  if (run.level === 2 && P.tuto.virus) virusAlert();
}
function virusAlert() {
  if (!run.virusOn) return alertBox('Antivirus', tr(`${VIRUSES[run.virus.id].nom} has been neutralized. This level has no special rule.`, `${VIRUSES[run.virus.id].nom} a été neutralisé. Le niveau se joue sans contrainte.`), [{ t: tr('Great', 'Parfait'), go: true }]);
  return dialog({ title: tr('Virus detected', 'Virus détecté'), buttons: [{ t: tr('Clean it', 'Nettoyer'), go: true }], body: h('div.row', icon('virus', 48), h('div', h('b', VIRUSES[run.virus.id].nom), h('p', virusText(run.virus) + '.'), h('p.mut', tr(`Target: ${num(run.target)}`, `Objectif : ${num(run.target)}`)))) });
}

/* ---------- Le jeu ---------- */
const sorted = cs => cs.slice().sort((a, b) => (P.set.tri === 'valeur' ? b.r - a.r || a.s.localeCompare(b.s) : a.s.localeCompare(b.s) || b.r - a.r));
function playView() {
  const sp = speedOf(run), stage = (i, t) => h('div.stage', { class: 's' + i + (run.street === i ? ' on' : run.street > i ? ' past' : '') }, `${t} ×${fmtX(sp[i])}`);
  const v = h('div.view.play', h('div.side',
    h('div.panel', led(run.target, tr('Target', 'Objectif')), h('button.face-btn', { onclick: coach, 'aria-label': tr('Ask Clover for advice', 'Demander conseil à Trèfle') }), led(run.score, 'Score')),
    h('div.prog', { role: 'progressbar', 'aria-label': tr('Cleaning', 'Nettoyage') }, h('i', { style: { '--p': Math.min(100, run.score / run.target * 100) + '%' } })),
    h('div.mobo', pcb(run, () => { persist(); render(); }), cpu()),
    run.level === 2 ? h('button.vstrip', { onclick: virusAlert }, icon(run.virusOn ? 'virus' : 'system-lock-screen', 18), run.virusOn ? virusText(run.virus) : tr('Virus neutralized by the antivirus', 'Virus neutralisé par l’antivirus')) : null,
    h('div.ladder', HANDS.filter(x => !x.secret || run.played[x.id]).reverse().map(x => { const l = handLevel(run, x.id); return h('div', { 'data-t': x.id }, h('span', x.nom), h('small', l.lvl > 1 ? tr(`lv. ${l.lvl}`, `niv. ${l.lvl}`) : ''), h('b.pts', num(l.pts)), h('b.mul', num(l.mult))); }))),
    h('div.main', h('div.felt', h('div.stages', stage(0, 'Flop'), stage(1, 'Turn'), stage(2, 'River')), h('div.board'), h('div.hole')),
    h('div.cmds', h('button.btn', { id: 'b-toss', onclick: toss }), h('button.btn', { id: 'b-next', onclick: next }), h('button.btn.go', { id: 'b-show', onclick: show }))));
  setFace($('.face-btn', v), 'calme');
  drawCards(v); preview(v);
  return v;
}
function drawCards(v = root) {
  let k = 0;
  const fresh = (el, id) => { if (!shown.has(id)) { el.classList.add('deal'); el.style.setProperty('--d', k++ * 45 + 'ms'); } return el; };
  const now = [...run.board, ...run.hole];
  const b = R.boardCards(run).map(c => (c.id === run.hidden ? fresh(cardEl(c, { back: true, tag: 'div', dos: DECKS[run.deckId].dos }), c.id) : fresh(cardEl(c, { run, tag: 'div' }), c.id)));
  while (b.length < 5) b.push(h('div.card.trou', b.length === 3 ? 'Turn' : 'River'));
  $('.board', v).replaceChildren(...b);
  $('.hole', v).replaceChildren(...sorted(R.holeCards(run)).map(c => {
    const el = fresh(cardEl(c, { run, onclick: () => pick(c.id) }), c.id);
    if (sel.includes(c.id)) el.classList.add('sel');
    el.setAttribute('aria-pressed', sel.includes(c.id)); return el;
  }));
  if (k) for (let i = 0; i < Math.min(k, 9); i++) setTimeout(() => sfx('carte'), i * 45);
  shown = new Set(now);
}
function pick(id) {
  if (busy) return;
  const i = sel.indexOf(id);
  if (i >= 0) { sel.splice(i, 1); sfx('poser'); } else if (sel.length < 5) { sel.push(id); sfx('choisir'); } else return sfx('erreur');
  buzz(8);
  const el = $(`.hole .card[data-id="${id}"]`, root);
  el.classList.toggle('sel', i < 0); el.setAttribute('aria-pressed', i < 0); el.classList.remove('deal', 'hint');
  preview(); tutorial();
}
/** Ce que rapporteraient les deux cartes choisies. */
function preview(v = root) {
  const c = $('.cpu', v), sp = speedOf(run)[run.street];
  $$('.board .card', v).forEach(e => e.classList.remove('used')); $$('.hole .card', v).forEach(e => e.classList.remove('used'));
  if (sel.length === 2) {
    const pair = sel.map(id => R.holeCards(run).find(x => x.id === id)), board = R.boardCards(run).filter(x => x.id !== run.hidden);
    const s = bestScore(run, pair, board, run.street), l = handLevel(run, s.type);
    setCpu(c, { name: handName(s.type), sub: tr(`level ${l.lvl}${run.hidden ? ' · hidden card not counted' : ''}`, `niveau ${l.lvl}${run.hidden ? ' · carte cachée non comptée' : ''}`), pts: s.pts, mult: s.mult, speed: s.speed ?? sp, total: s.total, dim: false });
    for (const x of s.cards) $(`.card[data-id="${x.id}"]`, v)?.classList.add('used');
    setFace($('.face-btn', v), run.score + s.total >= run.target ? 'content' : 'calme');
  } else {
    setCpu(c, { name: tr(sel.length ? (sel.length === 1 ? 'One more card' : `${sel.length} cards to discard`) : 'Pick 2 cards', sel.length ? (sel.length === 1 ? 'Encore une carte' : `${sel.length} cartes à défausser`) : 'Choisissez 2 cartes'), sub: '', pts: null, mult: null, speed: sp, total: null, dim: true });
    setFace($('.face-btn', v), 'calme');
  }
  const cur = sel.length === 2 && HANDS.find(x => x.nom === $('.lab b', c).textContent)?.id;
  $$('.ladder div', v).forEach(e => e.classList.toggle('on', e.dataset.t === cur));
  const t = $('#b-toss', v), n = $('#b-next', v), s = $('#b-show', v), spd = speedOf(run);
  t.replaceChildren(tr('Discard', 'Défausser'), h('small', tr(sel.length ? `${sel.length} card${sel.length > 1 ? 's' : ''}` : `${run.discards} left`, sel.length ? `${sel.length} carte${sel.length > 1 ? 's' : ''}` : `reste ${run.discards}`))); t.disabled = !sel.length || run.discards < 1;
  n.replaceChildren(tr(run.street === 0 ? 'See the turn' : run.street === 1 ? 'See the river' : 'Board complete', run.street === 0 ? 'Voir la turn' : run.street === 1 ? 'Voir la river' : 'Board complet'), h('small', run.street < 2 ? tr(`drops to ×${fmtX(spd[run.street + 1])}`, `passe à ×${fmtX(spd[run.street + 1])}`) : '')); n.disabled = run.street > 1;
  s.replaceChildren(tr('Play hand', 'Abattre'), h('small', `×${fmtX(sp)}`)); s.disabled = sel.length !== 2;
}
async function toss() {
  if (busy || !sel.length) return;
  busy = true; sfx('carte');
  sel.forEach(id => $(`.hole .card[data-id="${id}"]`, root)?.classList.add('gone'));
  await wait(160);
  R.discard(run, sel); sel = []; busy = false; persist();
  drawCards(); preview(); refreshStatus(); size();
}
function next() {
  if (busy) return;
  if (!R.nextStreet(run)) return;
  sfx('retourne'); buzz(12); persist();
  const v = $('.view', root), s2 = sel; render(); sel = s2;
  if (v) preview();
}
const effText = e => (e.x ? [`×${fmtX(e.x)}`, 'x'] : e.mult ? [`+${fmtX(e.mult)}`, 'm'] : e.pts ? [`+${e.pts}`, 'p'] : e.ko ? [`+${e.ko} ${tr('KB', 'Ko')}`, 'k'] : ['', 'p']);

async function show() {
  if (busy || sel.length !== 2) return;
  busy = true; skip = false; hush(); closeTip();
  const v = $('.view', root), g = root, pair = sel.slice(), chip = $('.cpu', v), oldBoard = run.board.slice();
  const pairCards = pair.map(id => R.holeCards(run).find(c => c.id === id));
  const before = run.score, target = run.target;
  g.classList.add('busy');
  if (run.hidden) { // la carte cachée se retourne au moment de l'abattage
    const c = R.boardCards(run).find(x => x.id === run.hidden), el = $('.board .back', v);
    if (el) { el.replaceWith(cardEl(c, { run, tag: 'div' })); sfx('retourne'); await wait(300); }
  }
  const extsNow = run.exts.map(e => e.uid);
  const s = R.showdown(run, pair);
  persist();
  $$('.cmds button', v).forEach(b => { b.disabled = true; });
  $$('.hole .card', v).forEach(e => { if (!pair.includes(+e.dataset.id)) e.classList.add('aside'); });
  const el = id => $(`.card[data-id="${id}"]`, v);
  $$('.card', v).forEach(e => e.classList.toggle('used', s.cards.some(c => c.id === +e.dataset.id)));
  const onSkip = () => { skip = true; };
  v.addEventListener('pointerdown', onSkip);
  let k = 0;
  const beat = async ms => { if (skip) return; await wait((P.set.rapide ? 0.4 : 1) * Math.max(70, ms * 0.95 ** k)); };
  for (const st of s.steps) {
    if (st.k === 'base') { setCpu(chip, { name: handName(st.type), sub: tr(`level ${st.lvl}`, `niveau ${st.lvl}`), pts: st.pts, mult: st.mult, speed: null, total: null, bump: true, dim: false }); sfx('points', 0); await beat(380); continue; }
    if (st.k === 'zero') { setCpu(chip, { pts: 0, mult: 0, total: 0, bump: true }); burst(g, chip, tr('Already played: 0', 'Déjà joué : 0'), 'x'); sfx('erreur'); await beat(700); continue; }
    if (st.k === 'speed') { setCpu(chip, { pts: st.pts, mult: st.mult, speed: st.x, bump: true }); if (!skip) { burst(g, $('.spd', chip), `×${fmtX(st.x)}`, 'x'); sfx('fois', Math.min(k, 14)); } await beat(420); continue; }
    k++;
    if (st.k === 'bad') { if (!skip) { burst(g, el(st.id), tr('Infected', 'Infectée'), 'x'); sfx('erreur'); } await beat(260); continue; }
    if (st.k === 'again') { if (!skip) { lightSlot(v, st.i, tr('Again', 'Encore'), 'm'); sfx('retourne'); } await beat(200); continue; }
    if (skip) continue;
    const [t, kind] = effText(st.eff);
    if (st.id) { const c = el(st.id); if (c) { c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); if (st.k === 'card') burst(g, c, t, kind); } }
    if (st.k === 'ext') lightSlot(v, st.i, t, kind);
    sfx(st.eff.x ? 'fois' : st.eff.mult ? 'mult' : st.eff.ko ? 'ko' : 'points', k);
    setCpu(chip, { pts: st.pts, mult: st.mult, bump: true });
    await beat(st.k === 'ext' ? 260 : 190);
  }
  setCpu(chip, { pts: s.pts, mult: s.mult, speed: s.speed ?? 0, total: s.total, bump: true });
  const big = s.total >= target * 0.5;
  sfx('total'); buzz(big ? [20, 30, 60] : 20);
  if (big) { g.classList.add('shake'); setTimeout(() => g.classList.remove('shake'), 420); }
  for (const n of s.notes) { const i = extsNow.indexOf(n.uid); if (i >= 0) lightSlot(v, i, n.txt, 'k'); }
  countLed($$('.led', v)[1], before + s.total, skip ? 0 : 500);
  $('.prog i', v).style.setProperty('--p', Math.min(100, (before + s.total) / target * 100) + '%');
  setFace($('.face-btn', v), s.status === 'cleared' ? 'malin' : s.status === 'lost' ? 'ko' : big ? 'content' : run.hands === 1 ? 'inquiet' : 'calme');
  await wait(skip ? 350 : P.set.rapide ? 450 : 800);
  v.removeEventListener('pointerdown', onSkip);
  [...pair, ...oldBoard].forEach(id => el(id)?.classList.add('gone'));
  await wait(skip ? 60 : 180);
  sel = []; busy = false; g.classList.remove('busy');
  record(s, pairCards);
  if (!root) return;
  if (s.status === 'continue') { render(); if (run.hands === 1) setFace($('.face-btn', root), 'inquiet'); } else if (s.status === 'cleared') { sfx('gagne'); if (s.saved) await alertBox(tr('UPS battery', 'Onduleur'), tr('The UPS held on just long enough. It burned out, but you go on.', 'L’onduleur a tenu juste assez longtemps. Il a grillé, mais vous continuez.')); render(); } else lose(s, before + s.total, target);
}

/** Statistiques et déblocages après un abattage. */
function record(s, pair) {
  const ch = { mains: 1, best: s.total, bestType: s.type, niveauMax: Math.max(...Object.values(run.lv)) };
  if (contains(s.type, 'paire')) ch.paires = 1;
  if (contains(s.type, 'quinte')) ch.quintes = 1;
  if (contains(s.type, 'couleur')) ch.couleurs = 1;
  if (s.street === 0) ch.flops = 1;
  if (pair[0].r === pair[1].r) ch.pairesServies = 1;
  if (s.status === 'cleared' && run.level === 2) { ch.virus = 1; ch.disques = 1; ch.disqueMax = run.disk + 1; }
  if (s.status === 'lost') ch.bsod = 1;
  P.stats.types[s.type] = (P.stats.types[s.type] || 0) + 1;
  const { exts, decks } = bump(ch);
  won.exts.push(...exts); won.decks.push(...decks);
  if (s.status !== 'continue') announce();
}
/** Les déblocages s'annoncent entre deux niveaux : en pleine main, ils cacheraient l'objectif et le conseil. */
let won = { exts: [], decks: [] };
function announce() {
  const { exts, decks } = won; won = { exts: [], decks: [] };
  if (exts.length > 1) notify(tr(`${exts.length} add-ons unlocked`, `${exts.length} extensions débloquées`), tr(`${exts.map(id => EXTS[id].nom).join(', ')}: in the shop from now on.`, `${exts.map(id => EXTS[id].nom).join(', ')} : en boutique dès maintenant.`), EXTS[exts[0]].icon);
  else if (exts.length) notify(tr('Add-on unlocked', 'Extension débloquée'), tr(`${EXTS[exts[0]].nom} can now appear in the shop.`, `${EXTS[exts[0]].nom} peut maintenant apparaître en boutique.`), EXTS[exts[0]].icon);
  decks.forEach(id => notify(tr('New deck', 'Nouveau jeu de cartes'), tr(`${DECKS[id].nom} is available for your next runs.`, `${DECKS[id].nom} est disponible pour vos prochaines parties.`)));
}

/* ---------- Fins de niveau et de partie ---------- */
function resultView() {
  // le dialogue se pose sur un fond de carte mère au repos
  const v = h('div.view.idle', h('div.mobo', pcb(run), cpu()), h('div.felt'));
  setCpu($('.cpu', v), { name: tr('Level cleaned', 'Niveau nettoyé'), sub: '', pts: null, mult: null, speed: null, total: null, dim: true });
  queueMicrotask(async () => {
    if (run.phase === 'won') {
      const r = run; if (!r.counted) { r.counted = true; bump({ victoires: 1 }); finishDaily(true); persist(); }
      const c = await wonBox(r);
      if (c === 'sansfin') { R.goEndless(run); persist(); render(); } else { run = null; persist(); quit(); if (c === 'nouvelle') actions.newGame?.(); }
      return;
    }
    if (await resultBox(run)) leaveResult();
  });
  return v;
}
function leaveResult() { R.openShop(run); persist(); render(); }
function leave() { R.leaveShop(run); persist(); sfx('clic'); render(); }

async function lose(s, score, target) {
  const r = run; finishDaily(false);
  persist();
  music('special'); sfx('perdu'); buzz([120, 60, 240]);
  const c = await lostBox(r, score, target);
  run = null;
  if (c === 'encore') return start({ deck: r.deckId, diff: r.diff });
  quit(); actions.afterLoss?.(r);
}
function finishDaily(won) {
  if (!run.daily) return;
  P.daily[run.daily] = { disk: run.disk, level: run.level, won, best: run.stats.best, type: run.stats.bestType, hands: run.stats.hands }; save();
}
async function giveUp() {
  if (!await alertBox(tr('Abandon', 'Abandonner'), tr('The current run will be lost. Your unlocks and statistics stay.', 'La partie en cours sera perdue. Vos déblocages et statistiques restent.'), [{ t: tr('Keep playing', 'Continuer la partie'), v: false }, { t: tr('Abandon', 'Abandonner'), v: true }])) return;
  finishDaily(false); run = null; persist(); quit();
}

/* ---------- Trèfle : conseil et tutoriel ---------- */
const nameOf = c => RANKS[c.r] + SUIT[c.s].sym;
export function coach() {
  if (busy || !run) return;
  if (run.phase !== 'play') return say(root, run.phase === 'shop' ? tr('Add-ons work from left to right: put the “+” before the “×”. And keep 5 KB aside if you can, they earn interest.', 'Les extensions agissent de gauche à droite : mettez les « + » avant les « × ». Et gardez 5 Ko de côté si vous pouvez, ils rapportent.') : tr('Start the highlighted level. Each drive ends with a virus that changes one rule: read it before you go shopping.', 'Lancez le niveau en surbrillance. Chaque disque se termine par un virus qui change une règle : lisez-la avant de passer en boutique.'));
  if (run.tips < 1) return say(root, tr('I have already given my advice for this level. From drive D: on, I only have one per level.', 'J’ai déjà donné mon conseil pour ce niveau. Je n’en ai qu’un par niveau à partir du disque D:.'), { mood: 'inquiet' });
  const a = advise(run, sel.length === 2 ? sel : null), hole = R.holeCards(run), cs = a.pair.map(id => hole.find(c => c.id === id)).sort((x, y) => y.r - x.r);
  run.tips--; persist();
  const t = [tr(`${cs.map(nameOf).join(' ')}: ${handName(a.type).toLowerCase()}, ${num(a.now)} if you play now.`, `${cs.map(nameOf).join(' ')} : ${handName(a.type).toLowerCase()}, ${num(a.now)} si vous abattez maintenant.`)];
  if (a.wait != null) t.push(tr(`With one more card: ${num(a.wait)} on average. ${a.outs ? `${a.outs} of the ${a.left} cards left improve the hand (${Math.round(a.improve * 100)}%).` : 'No card improves the hand type.'}`, `Avec une carte de plus : ${num(a.wait)} en moyenne. ${a.outs ? `${a.outs} cartes sur ${a.left} améliorent la main (${Math.round(a.improve * 100)} %).` : 'Aucune carte n’améliore le type de main.'}`));
  const need = needPerHand(run);
  let mood = 'calme';
  if (run.score + a.now >= run.target) { t.push(tr('That is enough for the target. Play it.', 'C’est assez pour l’objectif. Abattez.')); mood = 'malin'; } else if (Math.max(a.now, a.wait || 0) < need * 0.8 && run.discards) { t.push(tr(`You need about ${num(need)} per hand. I would discard the useless cards first.`, `Il faut environ ${num(need)} par main. Je défausserais d’abord ce qui ne sert à rien.`)); mood = 'inquiet'; } else if (a.wait != null && a.wait > a.now) t.push(tr('I would wait.', 'J’attendrais.')); else t.push(tr('I would play right now.', 'J’abattrais tout de suite.'));
  say(root, t, { mood, acts: sel.length === 2 ? [] : [{ t: tr('Pick these cards', 'Prendre ces cartes'), fn: () => { sel = a.pair.slice(); drawCards(); preview(); tutorial(); } }] });
}

let teaching = false;
async function tutorial() {
  if (teaching || !root || busy) return;
  const T = P.tuto, once = async (k, txt, o) => { if (T[k]) return; teaching = true; T[k] = 1; save(); await say(root, txt, o); teaching = false; tutorial(); };
  if (run.phase === 'select' && run.disk === 0 && run.level === 0) return once('hello', tr(['Hi, I am Clover. This PC is full of useless files and viruses.', 'We are going to clean it drive by drive, with poker. Start the first level.'], ['Bonjour, moi c’est Trèfle. Ce PC est rempli de fichiers inutiles et de virus.', 'On va le nettoyer disque par disque, à coups de poker. Lancez le premier niveau.']), { mood: 'content', ok: tr('Got it', 'D’accord') });
  if (run.phase === 'play') {
    if (!T.cards) return once('cards', tr(['Your 6 cards are at the bottom. In the middle, the flop: three community cards, like in Texas Hold’em.', 'Tap two of your cards. The game finds the best combination with the board.'], ['En bas, vos 6 cartes. Au milieu, le flop : trois cartes communes, comme au Texas Hold’em.', 'Touchez deux de vos cartes. Le jeu prend la meilleure combinaison avec le board.']), { ok: tr('Let me pick', 'Je choisis') });
    if (!T.speed && sel.length === 2) return once('speed', tr(['The processor computes: points × mult × speed.', `Playing on the flop counts ×${fmtX(run.speed[0])}. The turn and the river can improve the hand, but the speed drops to ×${fmtX(run.speed[1])}, then ×${fmtX(run.speed[2])}.`], ['Le processeur calcule : points × mult × vitesse.', `Abattre au flop compte ×${fmtX(run.speed[0])}. Voir la turn puis la river peut améliorer la main, mais la vitesse tombe à ×${fmtX(run.speed[1])}, puis ×${fmtX(run.speed[2])}.`]));
    if (!T.goal && run.hands < 4) return once('goal', tr([`Hands left to reach the target: ${run.hands}. If nothing fits together, pick up to 5 cards and discard them.`, 'Not sure? Tap my head, between the two counters.'], [`Il vous reste ${run.hands} mains pour atteindre l’objectif. Si rien ne va ensemble, choisissez jusqu’à 5 cartes et défaussez-les.`, 'Un doute ? Appuyez sur ma tête, entre les deux compteurs.']), { mood: 'malin' });
    if (!T.virus && run.level === 2) { await once('virus', tr(['A virus! It changes one rule for the whole level. This one: ' + virusText(run.virus).replace(/^./, c => c.toLowerCase()) + '.', 'Beat it and the drive is clean.'], ['Un virus ! Il change une règle pendant tout le niveau. Celui-ci : ' + virusText(run.virus).replace(/^./, c => c.toLowerCase()) + '.', 'Battez-le et le disque est propre.']), { mood: 'inquiet' }); }
  }
  if (run.phase === 'shop') return once('shop', tr(['The shop. Add-ons plug into the motherboard and count on every hand, from left to right.', 'Upgrades strengthen a hand type for the whole run.'], ['La boutique. Les extensions s’enfichent sur la carte mère et comptent à chaque main, de gauche à droite.', 'Les mises à jour renforcent un type de main pour toute la partie.']), { mood: 'content' });
}

/* ---------- Fenêtres d'information ---------- */
function showHands() {
  const rows = HANDS.filter(x => !x.secret || run.played[x.id]).slice().reverse().map(x => { const l = handLevel(run, x.id); return h('tr', h('td', x.nom), h('td', tr(`lv. ${l.lvl}`, `niv. ${l.lvl}`)), h('td', h('b.pts', num(l.pts)), ' × ', h('b.mul', num(l.mult))), h('td', run.played[x.id] || 0)); });
  dialog({ title: tr('Hand types', 'Types de main'), w: 440, body: h('table.tab', h('thead', h('tr', tr(['Hand', 'Level', 'Points × mult', 'Played'], ['Main', 'Niveau', 'Points × mult', 'Jouée']).map(t => h('th', t)))), h('tbody', rows)) });
}
function showDeck() {
  const inDraw = new Set(run.phase === 'play' ? run.draw.concat(run.hidden || []) : run.deck.map(c => c.id));
  const by = Object.keys(SUIT).map(s => h('div.fan', run.deck.filter(c => c.s === s).sort((a, b) => b.r - a.r).map(c => { const e = cardEl(c, { tag: 'div' }); if (!inDraw.has(c.id)) e.classList.add('out'); return e; })));
  dialog({ title: tr(`My deck: ${run.deck.length} cards`, `Mon jeu - ${run.deck.length} cartes`), w: 520, body: h('div', run.phase === 'play' ? h('p.mut', tr('Grayed-out cards are no longer in the draw pile.', 'Les cartes grisées ne sont plus dans la pioche.')) : null, by) });
}
export function rules() {
  const li = t => h('li', t);
  return dialog({ title: tr('Rules', 'Règles du jeu'), w: 480, body: h('div.prose',
    h('p', tr('Each level has a points target and a limited number of hands.', 'Chaque niveau a un objectif de points et un nombre de mains limité.')),
    h('ol', li(tr('Pick exactly two of your cards. They combine with the board, like in Texas Hold’em.', 'Choisissez exactement deux de vos cartes. Elles se combinent avec le board, comme au Texas Hold’em.')), li(tr('Play on the flop to count ×2, or reveal the turn (×1.5) and then the river (×1) to aim for better.', 'Abattez au flop pour compter ×2, ou retournez la turn (×1,5) puis la river (×1) pour viser mieux.')), li(tr('Score = (points of the hand + value of the scoring cards) × mult × speed.', 'Score = (points de la main + valeur des cartes qui comptent) × mult × vitesse.')), li(tr('A discard replaces up to five cards. You have three per level.', 'Une défausse remplace jusqu’à cinq cartes. Vous en avez trois par niveau.'))),
    h('p', tr('Card values: 2 to 10 count their number, face cards 10, aces 11. The game always keeps the combination that scores the most.', 'Valeur des cartes : de 2 à 10 leur chiffre, les têtes 10, l’as 11. Le jeu retient toujours la combinaison qui rapporte le plus.')),
    h('p', tr('Between levels, the shop sells add-ons, utilities and upgrades for KB, which you earn by playing. KB cannot be bought.', 'Entre les niveaux, la boutique vend des extensions, des utilitaires et des mises à jour contre des Ko, gagnés en jouant. Les Ko ne s’achètent pas.')),
    h('p', tr('Eight drives, from C: to J:. The last level of each is a virus that changes one rule.', 'Huit disques, de C: à J:. Le dernier niveau de chacun est un virus qui change une règle.'))) });
}

document.addEventListener('keydown', e => {
  if (!run || run.phase !== 'play' || !root || busy || document.querySelector('.veil') || e.ctrlKey || e.metaKey) return;
  const n = +e.key;
  if (n >= 1 && n <= 9) { const c = $$('.hole .card', root)[n - 1]; if (c) pick(+c.dataset.id); } else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') show(); else if (e.key.toLowerCase() === 'd') toss(); else if (e.key.toLowerCase() === 't') next(); else if (e.key.toLowerCase() === 'c') coach();
});
