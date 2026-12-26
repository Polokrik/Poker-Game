// La table de Hold'em : vous contre cinq adversaires, avec un coach et une revue de chaque main.
// Les règles sont dans src/poker/game.js. Ici, on affiche un état `v` (la partie, ou une photo prise juste avant un nouveau tour).
import { tr } from '../lang.js';
import { PROFILES, TABLES, afterHand, botDecide } from '../poker/bots.js';
import { advice, judge, snapshot } from '../poker/coach.js';
import { bestFive, cardKey, catOf, handText, score, shuffle } from '../poker/engine.js';
import { POS_NAMES, act, lastText, legal, logText, nameOf, newGame, posOf, pot, startHand, winText } from '../poker/game.js';
import { analyze } from '../poker/theory.js';
import { glyph, trefle } from './art.js';
import { backSVG, faceSVG } from './cardart.js';
import { cascade } from './cascade.js';
import { closeTip, dialog } from './dialog.js';
import { $, $$, fill, h, num, reduced } from './dom.js';
import { options } from './options.js';
import { mySheet, seatSheet, tableDialog } from './players.js';
import { P, save as saveProfile } from './profile.js';
import { playStats } from './progress.js';
import { esc, mini, rich } from './rich.js';
import { muteBtn } from './settings.js';
import { buzz, seatPan, sfx } from './sfx.js';
import { store } from './store.js';
import { hush, say } from './trefle.js';

/* ---------- La partie, gardée d'une visite à l'autre ---------- */
let T = null; // { v, table, seen (profils découverts), g, dec, start, done, net }
const keep = () => store.set('table', T);
const me = () => T.g.players[0];
function deal() {
  startHand(T.g); T.dec = []; T.done = false; T.net = 0; T.start = me().stack + me().total; keep();
}
function session() {
  if (T) return T;
  T = store.get('table', null);
  if (T?.v !== 2 || T.g?.players?.length !== 6 || T.g.players.some(p => p.id && !PROFILES[p.type])) setTable('decouverte');
  T.dec = T.dec.filter(d => d.a); // décisions prises avec le coach de la version 2.1 : autre calcul, non jugées
  return T;
}
/** S'asseoir à une autre table : nouveaux adversaires, qui ne savent rien de vous. seats : pour une table sur mesure. */
export function setTable(k, seats) {
  const known = k === 'decouverte' || k === 'perso';
  T = { v: 2, table: k, seen: known ? { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 } : {}, g: newGame(seats || shuffle(TABLES[k].seats)) };
  deal();
}
/** Une main à jouer : celle en cours, sinon la suivante. */
export function ready() { session(); if (T.g.over) deal(); return T; }

/** Une seule fois par main : statistiques et bilan des décisions. */
function record() {
  if (T.done) return;
  T.done = true; T.net = me().stack - T.start;
  const st = playStats(); st.hands++; st.net += T.net;
  T.dec.forEach(d => { st[judge(d).v]++; });
  store.set('play', st);
}

/* ---------- Affichage ---------- */
let root = null, timer = 0, amt = 0, L = null, A = null, label = null, stop = null, open = new Set();
const pause = ms => ms * (P.set.rapide ? 0.45 : 1) * (T.g.players[0].folded ? 0.35 : 1);
const later = (ms, f) => { const r = root; const id = setTimeout(() => { open.delete(id); if (root === r) f(); }, ms); open.add(id); return id; };
const put = (el, html) => { if (el._h === html) return false; el._h = html; el.innerHTML = html; return true; };
const chips = n => `<i class="jeton${n >= 500 ? ' noir' : n >= 100 ? ' rouge' : ''}"></i>${num(n)}`;

export function tableView(app) {
  session();
  root = h('section.tbl',
    h('header.tbar', h('a.btn.back', { href: '#/home', 'aria-label': tr('Leave the table', 'Quitter la table') }, '←'),
      h('button.lvlbtn', { onclick: changeTable }), h('span.blinds', `Blinds ${T.g.sb}/${T.g.bb}`),
      muteBtn(), h('button.btn.ic', { onclick: menu, 'aria-label': 'Menu', html: glyph('menu') })),
    h('div.mat',
      h('div.seats', [1, 2, 3, 4, 5].map(i => h('button.seat', { 'data-i': i, onclick: () => { sfx('clic'); seatSheet(T, i, keep); } }, h('span.sc'), h('b.nm'), h('span.stk'), h('span.do'), h('span.bet')))),
      h('div.mid', h('div.pot', { 'aria-live': 'polite' }), h('div.bd', [0, 1, 2, 3, 4].map(() => h('span.slot5')))),
      h('div.me', h('div.my'), h('button.mine2', { onclick: habits, title: tr('Your habits at this table', 'Vos habitudes à cette table') }, h('b.hand', { 'aria-live': 'polite' }), h('span.pos'), h('span.stk'), h('span.bet')))),
    h('div.ctl'));
  app.append(root);
  size(); const ro = new ResizeObserver(size); ro.observe(root); ro.observe($('.mat', root));
  document.addEventListener('keydown', keys);
  $$('.seat', root).forEach((s, i) => { $('.nm', s).textContent = T.g.players[i + 1].name; });
  if (T.g.street === 'preflop' && !me().acted) sfx('donne');
  step();
  return () => { ro.disconnect(); clearTimeout(timer); open.forEach(clearTimeout); open.clear(); document.removeEventListener('keydown', keys); hush(); closeTip(); stop?.(); stop = null; root = null; };
}
/** Les cartes prennent la place disponible, sur téléphone comme sur grand écran. */
function size() {
  if (!root) return;
  const m = $('.mat', root), cs = getComputedStyle(m), W = m.clientWidth - 16, side = innerWidth > innerHeight && innerHeight <= 520;
  root.classList.toggle('couche', side);
  const H = m.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - $('.seats', root).offsetHeight, R = 1.408;
  const bw = side ? Math.min((W - 226) / 5, (H - 44) / R) : Math.min(112, (W - 28) / 5, (H - 78) * 0.46 / R);
  root.style.setProperty('--bw', Math.floor(bw) + 'px');
  root.style.setProperty('--mw', Math.floor(side ? Math.min(92, (H - 60) / R) : Math.min(128, W * 0.285, (H - 78) * 0.54 / R)) + 'px');
}

const snap = g => ({ board: g.board.slice(), pot: pot(g), toAct: g.toAct, over: false, button: g.button, players: g.players.map(p => ({ ...p })) });
const wins = g => (g.over ? new Map(g.result.winners.map(w => [w.id, w])) : new Map());

/** Met l'écran à jour. Renvoie le temps que prend le retournement des cartes communes. */
function paint(v = snap(T.g), end = false) {
  const g = T.g, W = end ? wins(g) : new Map(), back = backSVG(P.set.dos);
  put($('.lvlbtn', root), esc(TABLES[T.table]?.name || tr('Custom', 'Sur mesure')));
  let t = 0;
  $$('.slot5', root).forEach((s, i) => {
    const c = v.board[i], was = s._h;
    if (i > 2 && t) t += pause(700); // tapis : on retourne la turn puis la river, l'une après l'autre
    const fresh = put(s, c ? `<span class="card flip" style="--d:${t}ms">${faceSVG(c)}</span>` : '');
    if (fresh && c && was !== undefined) { later(t, () => sfx('retourne')); t += i < 2 ? 90 : 160; }
  });
  v.players.forEach(p => {
    const s = p.id ? $(`.seat[data-i="${p.id}"]`, root) : $('.me', root), w = W.get(p.id), pos = posOf(g, p);
    s.classList.toggle('fold', p.folded); s.classList.toggle('turn', v.toAct === p.id && !g.over); s.classList.toggle('win', !!w);
    if (p.id) {
      put($('.sc', s), p.folded ? '' : p.shown ? p.cards.map(c => mini(c, 'big flip')).join('') : `<span class="card deal" data-g="${g.hand}" style="--d:${p.id * 60}ms">${back}</span><span class="card deal" style="--d:${p.id * 60 + 300}ms">${back}</span>`);
      put($('.stk', s), num(p.stack));
      const word = (w ? tr('Wins', 'Gagne') : lastText(p)) || (p.bet ? 'Blind' : '');
      put($('.do', s), `<em>${v.button === p.id ? `<i class="d" title="${POS_NAMES.BTN}">D</i>` : ''}${pos === 'BTN' || p.folded ? '' : pos}</em> ${esc(word)}`);
    } else {
      put($('.my', s), p.cards.map((c, i) => `<span class="card deal" data-k="${cardKey(c)}" style="--d:${i * 300}ms">${faceSVG(c)}</span>`).join(''));
      put($('.stk', s), tr(`${num(p.stack)} chips`, `${num(p.stack)} jetons`));
      put($('.pos', s), (v.button === 0 ? '<i class="d">D</i> ' : '') + esc(pos === 'BTN' ? POS_NAMES.BTN : `${POS_NAMES[pos]} (${pos})`));
    }
    put($('.bet', s), w ? chips(w.amount) : p.bet ? chips(p.bet) : '');
  });
  const total = () => {
    if (!end) put($('.pot', root), v.pot ? `<b>Pot ${chips(v.pot)}</b>` : '');
    const n = Math.min(5, v.board.length), c = me().cards;
    $('.hand', root).textContent = me().folded ? tr('Folded', 'Couché') : n >= 3 ? handText(score(c.concat(v.board))) : c[0].r === c[1].r ? handText(score(c)) : c[0].s === c[1].s ? tr('Two suited cards', 'Deux cartes assorties') : tr('Two offsuit cards', 'Deux cartes dépareillées');
  };
  t ? later(t, total) : total();
  return t;
}

/* ---------- Déroulement ---------- */
function step() {
  clearTimeout(timer);
  const g = T.g;
  if (g.over) { const t = paint(); idle(); timer = later(t + pause(t ? 500 : 60), finish); return; }
  const p = g.players[g.toAct], t = paint();
  if (p.human) return void (timer = later(t, turn));
  idle(p);
  // le Pro calcule vraiment : on le laisse faire pendant qu'il « réfléchit »
  timer = later(t + 40, () => {
    const t0 = performance.now(), a = botDecide(g, p);
    timer = later(Math.max(0, pause(600) - (performance.now() - t0)), () => play(p, ...a));
  });
}
function play(p, type, to) {
  const g = T.g, before = snap(g), n = g.board.length;
  A = null; act(g, p, type, to);
  if (g.over) { afterHand(g); record(); }
  keep();
  const s = g.trail, b = before.players[p.id], paid = s.bet - b.bet, pan = seatPan(p.id);
  if (type === 'fold') sfx('couche', 0, pan); else if (!paid) sfx('check', 0, pan); else if (paid >= b.stack) sfx('tapis', 0, pan);
  else if (type === 'raise') sfx('mise', Math.min(1, paid / Math.max(g.bb * 6, before.pot)), pan); else sfx('suit', 0, pan);
  if (g.over || g.board.length !== n) { // fin du tour : on montre la dernière mise avant de ramasser
    b.stack -= s.bet - b.bet; before.pot += s.bet - b.bet; b.bet = s.bet; b.last = s.last; b.folded = p.folded; before.toAct = -1;
    paint(before); idle(); timer = later(pause(520), () => { if (!g.over && before.players.some(x => x.bet)) sfx('ramasse'); step(); });
  } else step();
}

/** Attente : les commandes restent en place, éteintes. */
function idle(p) {
  const c = $('.ctl', root), out = me().folded;
  c.className = 'ctl off';
  fill(c, h('div.info', h('p', out ? tr('You folded.', 'Vous êtes couché.') : p ? tr(`${p.name} is thinking…`, `${p.name} réfléchit…`) : ''), out && !T.g.over ? h('button.btn.go', { onclick: skip }, tr('Next hand', 'Main suivante')) : null));
}
/** Couché : inutile de regarder la suite. Les autres finissent la main d'un coup. */
function skip() {
  clearTimeout(timer); sfx('clic');
  const g = T.g;
  while (!g.over) { const p = g.players[g.toAct]; act(g, p, ...botDecide(g, p, true)); }
  afterHand(g); record(); deal(); sfx('donne'); step();
}

/** Ce que veut la théorie pour cette décision. Le calcul se fait pendant que vous réfléchissez. */
const facts = () => A ||= analyze(T.g, me());
function sizes() {
  const g = T.g, pt = pot(g), r = x => Math.min(L.maxTo, Math.max(L.minTo, Math.round(x / g.sb) * g.sb));
  if (g.street === 'preflop' && !g.raises) return tr([['×2.5', r(g.bb * 2.5)], ['×3', r(g.bb * 3)], ['×4', r(g.bb * 4)], ['All-in', L.maxTo]], [['×2,5', r(g.bb * 2.5)], ['×3', r(g.bb * 3)], ['×4', r(g.bb * 4)], ['Tapis', L.maxTo]]);
  if (g.street === 'preflop') return tr([['×2.5', r(g.currentBet * 2.5)], ['×3', r(g.currentBet * 3)], ['Pot', r(g.currentBet + pt + L.toCall)], ['All-in', L.maxTo]], [['×2,5', r(g.currentBet * 2.5)], ['×3', r(g.currentBet * 3)], ['Pot', r(g.currentBet + pt + L.toCall)], ['Tapis', L.maxTo]]);
  const f = k => r(g.currentBet + (pt + L.toCall) * k);
  return [['⅓ pot', f(1 / 3)], ['⅔ pot', f(2 / 3)], ['Pot', f(1)], [tr('All-in', 'Tapis'), L.maxTo]];
}
function turn() {
  const g = T.g, c = $('.ctl', root); L = legal(g, me()); sfx('tour'); buzz(15);
  const S = L.canRaise && L.maxTo > L.minTo ? sizes() : null, first = g.street === 'preflop' && !g.raises ? 0 : 1; // ouverture : 2,5 blinds, comme les pros
  amt = S ? S[first][1] : L.maxTo;
  const range = S && h('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': tr('Bet amount', 'Montant de la mise'), oninput: e => { const k = +e.target.value / 100, was = amt; if (e.target.value % 8 === 0) later(0, () => { if (amt !== was) sfx('cran'); }); amt = k === 1 ? L.maxTo : Math.max(L.minTo, Math.round(L.minTo * (L.maxTo / L.minTo) ** k / g.sb) * g.sb); label(false); } });
  c.className = 'ctl';
  fill(c,
    h('button.coachbtn', { onclick: coach }, h('span', { html: trefle('calme') }), tr('Ask for advice', 'Demander conseil')),
    h('div.acts3', h('button.btn', { id: 'a-fold', disabled: L.canCheck, onclick: () => choose('fold') }, tr('Fold', 'Se coucher')),
      h('button.btn', { id: 'a-call', onclick: () => choose(L.canCheck ? 'check' : 'call') }, L.canCheck ? tr('Check', 'Checker') : [tr('Call ', 'Suivre '), h('b', num(L.toCall))]),
      L.canRaise ? h('button.btn', { id: 'a-raise', onclick: () => (S ? raising(true) : choose('raise')) }, S ? (g.currentBet ? tr('Raise…', 'Relancer…') : tr('Bet…', 'Miser…')) : [tr('All-in ', 'Tapis '), h('b', num(L.maxTo))]) : null),
    // le montant ne s'affiche qu'une fois la relance choisie
    S ? h('div.sizes', S.map(([t, x]) => h('button', { 'data-x': x, onclick: () => { amt = x; sfx('cran'); label(); } }, t))) : null,
    S ? h('div.slide', h('button.btn', { id: 'a-back', onclick: () => raising(false), 'aria-label': tr('Cancel the raise', 'Annuler la relance') }, '←'), range, h('button.btn.go', { id: 'a-go', onclick: () => choose('raise') })) : null);
  label = (move = true) => {
    const b = $('#a-go', c); if (!b) return;
    b.replaceChildren(amt >= L.maxTo ? tr('All-in ', 'Tapis ') : g.currentBet ? tr('Raise ', 'Relancer ') : tr('Bet ', 'Miser '), h('b', (g.currentBet && amt < L.maxTo ? tr('to\u00a0', 'à\u00a0') : '') + num(amt)));
    $$('.sizes button', c).forEach(x => x.classList.toggle('on', +x.dataset.x === amt));
    if (move && range) range.value = String(Math.round(100 * Math.log(amt / L.minTo) / Math.log(L.maxTo / L.minTo)));
  };
  label(); lesson(); later(250, () => { if (L) facts(); });
}
/** Ouvre ou referme le choix du montant. */
function raising(on) { const c = $('.ctl', root); sfx('clic'); c.classList.toggle('miser', on); $(on ? '#a-go' : '#a-raise', c).focus({ preventScroll: true }); }
function choose(type) {
  if (!L || !root || T.g.toAct !== 0) return;
  T.dec.push(snapshot(T.g, me(), type, amt, facts()));
  hush(); L = null; buzz(10);
  play(me(), type, amt);
}
function coach() {
  if (!L) return;
  const r = advice(facts(), me().cards);
  if (r.act === 'raise' && L.canRaise) { amt = r.to; label(); } // le montant conseillé est prêt quand on ouvre la relance
  $$('.acts3 .btn', root).forEach(b => b.classList.toggle('hint', b.id === { fold: 'a-fold', check: 'a-call', call: 'a-call', raise: 'a-raise' }[r.act]));
  say(root, [h('p', h('b', r.t[0])), ...r.t.slice(1)], { cls: 'avis', mood: r.act === 'raise' ? 'content' : r.act === 'fold' ? 'inquiet' : 'calme' });
}

/* ---------- Fin de main ---------- */
const TAG = { ok: ['✓', 'Correct'], near: ['~', tr('Debatable', 'Discutable')], leak: ['✗', tr('Mistake', 'Erreur')] };
function finish() {
  const g = T.g, R = g.result, w0 = R.winners.slice().sort((a, b) => b.amount - a.amount)[0], mine = R.winners.find(w => w.id === 0), c = $('.ctl', root), big = Math.abs(T.net) / g.bb;
  paint(undefined, true);
  if (R.showdown) { // les cinq cartes gagnantes ressortent
    const five = bestFive(g.players[w0.id].cards.concat(g.board)).map(cardKey), on = k => five.includes(k);
    $$('.slot5 .card', root).forEach((e, i) => e.classList.add(on(cardKey(g.board[i])) ? 'used' : 'aside'));
    (w0.id ? $$(`.seat[data-i="${w0.id}"] .mc`, root) : $$('.my .card', root)).forEach((e, i) => e.classList.add(on(cardKey(g.players[w0.id].cards[i])) ? 'used' : 'aside'));
  }
  const rows = T.dec.map(judge), bad = rows.find(r => r.v === 'leak') || rows.find(r => r.v === 'near'), name = w => nameOf(g.players[w.id]);
  const line = R.winners.length > 1 && R.winners.every(w => w.amount === w0.amount) ? tr(`Split pot: ${R.winners.map(name).join(', ')}`, `Pot partagé : ${R.winners.map(name).join(', ')}`) : tr(`${name(w0)} ${w0.id ? 'wins' : 'win'} ${num(w0.amount)}`, `${name(w0)} ${w0.id ? 'gagne' : 'gagnez'} ${num(w0.amount)}`);
  // le résultat s'annonce au milieu de la table, là où était le pot
  const out = $('.pot', root), won = winText(w0.hand) || tr('Everyone folded', 'Tout le monde s’est couché'); out._h = null;
  fill(out, h('b', line), h('span', won, T.net ? h('em', { class: T.net > 0 ? 'plus' : 'moins' }, tr(`You: ${T.net > 0 ? '+' : '−'}${num(Math.abs(T.net))}`, `Vous : ${T.net > 0 ? '+' : '−'}${num(Math.abs(T.net))}`)) : null));
  c.className = 'ctl fini';
  fill(c,
    rows.length ? h('button.rev', { onclick: review }, h('span.tags', ['leak', 'near', 'ok'].map(v => [v, rows.filter(r => r.v === v).length]).filter(x => x[1]).flatMap(([v, n]) => [h('i', { class: v, title: TAG[v][1] }, TAG[v][0]), n > 1 ? String(n) : null])), h('span', bad ? bad.t : rows.length > 1 ? tr(`${rows.length} decisions, all correct.`, `${rows.length} décisions, toutes correctes.`) : rows[0].t), h('u', tr('Review', 'Revoir'))) : null,
    me().stack <= 0 ? h('p.soft', tr(`Out of chips: the next hand starts with ${num(g.startStack)}.`, `Plus de jetons : la prochaine main repart avec ${num(g.startStack)}.`)) : null,
    h('div.acts3', h('button.btn.go', { id: 'a-next', onclick: next }, tr('Next hand', 'Main suivante'))));
  // les jetons vont au gagnant ; la musique ne réagit qu'aux coups qui comptent
  sfx('pot', 0, seatPan(w0.id));
  if (mine && T.net > 0 && (R.showdown || big >= 8)) later(350, () => sfx('gagne')); else if (me().stack <= 0 || (T.net < 0 && big >= 30)) later(350, () => sfx('perdu')); else if (T.net < 0 && big >= 8) later(350, () => sfx('perd'));
  if (mine && T.net > 0) buzz([20, 30, 40]);
  // full ou mieux : les cartes cascadent
  if (mine && R.showdown && catOf(score(me().cards.concat(g.board))) >= 6 && !reduced()) { stop = cascade(); setTimeout(() => addEventListener('pointerdown', () => { stop?.(); stop = null; }, { once: true }), 400); }
}
function next() { stop?.(); stop = null; deal(); sfx('donne'); step(); }
/** Tout ce qui ne sert pas à jouer le coup tient dans un menu. */
async function menu() {
  sfx('clic');
  const items = [[tr('Hand history', 'Historique de la main'), showLog], [tr('My habits at this table', 'Mes habitudes à cette table'), habits], [tr('Change table', 'Changer de table'), changeTable], ['Options', options]];
  const f = await dialog({ title: 'Menu', w: 340, buttons: [], body: h('div.menu', items.map(([t], i) => h('button', { 'data-i': i }, t))), onopen: (done, el) => el.addEventListener('click', e => { const b = e.target.closest('.menu button'); if (b) done(items[b.dataset.i][1]); }) });
  if (root) f?.();
}

const STREET = tr({ preflop: 'Before the flop', flop: 'On the flop', turn: 'On the turn', river: 'On the river' }, { preflop: 'Avant le flop', flop: 'Au flop', turn: 'À la turn', river: 'À la river' }), DID = tr({ fold: 'fold', check: 'check', call: 'call', raise: 'bet or raise' }, { fold: 'vous couchez', check: 'checkez', call: 'suivez', raise: 'misez ou relancez' });
function review() {
  sfx('clic');
  const box = dialog({ title: tr('Hand review', 'Revue de la main'), w: 520, buttons: [{ t: tr('My habits', 'Mes habitudes'), keep: true, fn: habits }, { t: tr('Close', 'Fermer'), go: true }], body: h('div.revue', T.dec.map(d => { const r = judge(d); return h('article', { class: r.v },
    h('header', h('i.tag', { class: r.v }, TAG[r.v][1]), h('b', STREET[d.street]), h('span', tr(`You ${DID[d.type]}`, `Vous ${DID[d.type]}`))), h('p', { html: `<span class="mcs">${d.cards.map(c => mini(c)).join('')}${d.board.length ? ' <u></u> ' + d.board.map(c => mini(c)).join('') : ''}</span>` }), h('p', h('b', r.t)), r.why.map(t => h('p', t)),
    r.ch && r.v !== 'ok' ? h('a', { href: `#/learn/${r.ch}`, onclick: () => box.close() }, tr(`Reread chapter ${r.ch}`, `Relire le chapitre ${r.ch}`)) : null); }),
    h('p.mut', tr('The ideal choice assumes solid opponents and ignores their habits. Before the flop, it follows what the pros do from each seat; after it, a balance computed for two players, or the pros’ habits when there are more.', 'Le choix idéal suppose des adversaires solides et ignore leurs habitudes. Avant le flop, il suit ce que font les pros à chaque place ; après, un équilibre calculé à deux joueurs, ou l’usage des pros quand il y en a plus.'))) });
}
function showLog() { dialog({ title: tr('Hand history', 'Historique de la main'), w: 460, buttons: [{ t: tr('Close', 'Fermer'), go: true }], body: h('ol.log', T.g.log.map(l => h('li', { html: rich(esc(logText(T.g, l))) }))) }); }
function habits() { sfx('clic'); mySheet(T); }
function changeTable() { sfx('clic'); tableDialog(T, (k, seats) => { setTable(k, seats); hush(); L = null; A = null; stop?.(); stop = null; sfx('donne'); step(); }); }

/* ---------- Premiers pas ---------- */
async function lesson() {
  const K = P.tuto, once = (k, t, o) => { if (K[k]) return false; K[k] = 1; saveProfile(); say(root, t, o); return true; }, g = T.g;
  if (once('t1', tr(['Hi, I am Clover, your coach. Your two cards are at the bottom, and five community cards will come in the middle.', 'The best five-card hand wins the pot. Not sure what to do? Tap “Ask for advice”.'], ['Bonjour, je suis Trèfle, votre coach. Vos deux cartes sont en bas, et cinq cartes communes arriveront au milieu.', 'La meilleure main de cinq cartes gagne le pot. Un doute ? Appuyez sur « Demander conseil ».']), { mood: 'content', ok: tr('Let’s play', 'Je joue') })) return;
  if (g.street !== 'preflop' && once('t2', [tr('Here is the flop. Your current hand is written next to your cards.', 'Voici le flop. Votre main actuelle est écrite à côté de vos cartes.'), L.canCheck ? tr('Nobody has bet: checking is free.', 'Personne n’a misé : checker est gratuit.') : tr('Someone has bet. Before calling, ask yourself whether your chances are worth the price.', 'Quelqu’un a misé. Avant de suivre, demandez-vous si vos chances valent le prix.')])) return;
  if (g.hand >= 2 && g.street === 'preflop' && once('t4', [tr('The dealer button (the D) moves one seat after every hand, so your position changes every hand, like at a real table. The players stay in their seats.', 'Le bouton du donneur (le D) avance d’une place à chaque main : votre position change donc à chaque main, comme à une vraie table. Les joueurs, eux, gardent leur siège.'), tr(`Your position this hand: ${POS_NAMES[posOf(g, g.players[0])]}. It is always written next to your cards.`, `Cette fois, votre position : ${POS_NAMES[posOf(g, g.players[0])]}. Elle est toujours écrite à côté de vos cartes.`)])) return;
  if (g.hand >= 5) once('t3', [tr('Your opponents do not all play the same way. Tap a player to see their habits and how to play against them.', 'Vos adversaires n’ont pas tous le même caractère. Touchez un joueur pour voir ses habitudes, et comment jouer contre lui.')]);
}
function keys(e) {
  if (!root || document.querySelector('.veil') || e.ctrlKey || e.metaKey || e.altKey) return;
  const go = id => { const b = $('#' + id, root); if (b && !b.disabled) { e.preventDefault(); b.click(); } }, k = e.key.toLowerCase();
  if (k === 'f') go('a-fold'); else if (k === 'c') go('a-call'); else if (k === 'r') go($('.ctl.miser', root) ? 'a-go' : 'a-raise'); else if (k === 'escape') { if ($('.ctl.miser', root)) raising(false); } else if (k === 'n') go('a-next'); else if (k === 'h') coach();
}
