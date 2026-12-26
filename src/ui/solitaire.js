// Le solitaire, sur le même tapis et avec les mêmes cartes que la table. Les règles sont dans src/solitaire/rules.js.
// Chaque carte est un seul élément pendant toute la partie : on change sa place, et le navigateur anime le trajet.
import { tr } from '../lang.js';
import { BASE, DRAW, SUITS, WASTE, cards, clone, deal, legal, play, rank, replay, suit, target, won } from '../solitaire/rules.js';
import { solve } from '../solitaire/solver.js';
import { backSVG, faceSVG, slotSVG } from './cardart.js';
import { cascade } from './cascade.js';
import { closeTip, dialog, notify } from './dialog.js';
import { glyph } from './art.js';
import { $, $$, h, num, reduced } from './dom.js';
import { options } from './options.js';
import { P } from './profile.js';
import { muteBtn } from './settings.js';
import { buzz, sfx } from './sfx.js';
import { store } from './store.js';

/* ---------- La partie : { v, n: numéro de la donne, draw, m: coups joués, t: secondes, done } ---------- */
let G = null, S = null;
const keep = () => store.set('solitaire', G);
const stats = () => store.get('patience', {}), tally = k => ({ p: 0, w: 0, best: 0, ...stats()[k] });
const bump = (k, f) => { const all = stats(), s = tally(k); f(s); all[k] = s; store.set('patience', all); };
/** Une donne au hasard, dont on a vérifié qu'elle a une solution. */
function fresh(draw) {
  let n = 0, i = 0;
  do n = 1 + Math.floor(Math.random() * 999999); while (!solve(deal(n, draw), 4000) && ++i < 60);
  G = { v: 1, n, draw, m: [], t: 0, done: false }; S = deal(n, draw); keep();
}
function load() {
  G ||= store.get('solitaire', null);
  try { if (G?.v !== 1 || ![1, 3].includes(G.draw)) throw 0; S = replay(G.n, G.draw, G.m); } catch { fresh(1); }
}
/** Pour l'accueil : la donne en cours, si elle est commencée. */
export const pending = () => { const g = store.get('solitaire', null); return g?.v === 1 && !g.done && g.m.length ? g.m.length : 0; };
const clock = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const DRAWS = { 1: tr('Draw 1', 'Une carte'), 3: tr('Draw 3', 'Trois cartes') };

/* ---------- Affichage ---------- */
let root = null, els = [], at = [], box = {}, plan = null, busy = false, stop = null, timers = new Set();
const later = (ms, f) => { const r = root, id = setTimeout(() => { timers.delete(id); if (root === r) f(); }, ms); timers.add(id); return id; };

export function solitaireView(app) {
  load(); plan = null; busy = false;
  const slot = (cls, html, on) => h(on ? 'button.sl' : 'div.sl', { class: cls, html, onclick: on || null, 'aria-label': on ? tr('Turn the stock over', 'Retourner le talon') : null });
  root = h('section.soli',
    h('header.tbar', h('a.btn.back', { href: '#/home', 'aria-label': tr('Leave the game', 'Quitter la partie') }, '←'), h('b.sttl', 'Solitaire'), h('span.blinds', { 'aria-live': 'off' }),
      h('button.btn', { onclick: () => { sfx('clic'); menu(); } }, tr('New deal', 'Nouvelle donne')), muteBtn(), h('button.btn.ic', { 'aria-label': 'Options', html: glyph('reglages'), onclick: async () => { sfx('clic'); await options(); if (root) paint(true); } })),
    h('div.stage2', slot('stock', '<i>↻</i>', () => go(DRAW)), slot('waste'), [...SUITS].map(s => slot('base', slotSVG(s))), Array.from({ length: 7 }, () => slot('col', ''))),
    h('div.soctl', h('button.btn', { id: 's-undo', onclick: undo }, tr('Undo', 'Annuler')), h('button.btn', { id: 's-hint', onclick: hint }, tr('Hint', 'Indice')), h('button.btn.go', { id: 's-end', onclick: finish }, tr('Finish', 'Terminer'))));
  const stage = $('.stage2', root);
  els = Array.from({ length: 52 }, (_, c) => { const e = h('button.card.sc1', { onclick: () => tap(c) }); e.addEventListener('pointerdown', ev => grab(ev, c)); stage.append(e); return e; });
  app.append(root);
  size(true); const ro = new ResizeObserver(() => size(true)); ro.observe(stage);
  const beat = setInterval(() => { if (!document.hidden && G.m.length && !G.done && !$('.veil')) { G.t++; info(); if (G.t % 5 === 0) keep(); } }, 1000);
  document.addEventListener('keydown', keys);
  if (G.done) later(200, menu);
  return () => { ro.disconnect(); clearInterval(beat); timers.forEach(clearTimeout); timers.clear(); document.removeEventListener('keydown', keys); closeTip(); stop?.(); stop = null; if (store.get('solitaire', null)) keep(); root = null; };
}
/** Mesures : sept colonnes qui tiennent en largeur. Téléphone couché : le talon à gauche, les bases à droite. */
function size(still) {
  if (!root) return;
  const st = $('.stage2', root), W = st.clientWidth, H = st.clientHeight, side = W > H * 1.5 && H < 420, gap = W < 500 ? 4 : side ? 7 : 14, R = 100 / 71, units = side ? 10.2 : 7;
  const w = Math.floor(Math.min((W - 12 - gap * (side ? 11 : 6)) / units, side ? (H - 20) / 3.1 / R : (H - 24) / 4.4 / R, 118)), ht = Math.round(w * R), step = w + gap;
  const x0 = Math.round((W - (side ? units * w + 11 * gap : 7 * w + 6 * gap)) / 2), cx = side ? x0 + w + 2 * gap + Math.round(w * 0.1) : x0;
  const right = cx + 7 * step + gap;
  box = { w, ht, W, H, side, col: Array.from({ length: 7 }, (_, i) => [cx + i * step, side ? 8 : ht + 22]), stock: [x0, 8], waste: side ? [x0, ht + 20] : [x0 + step, 8],
    base: [0, 1, 2, 3].map(i => (side ? [right + (i % 2) * step, 8 + (i >> 1) * (ht + 12)] : [x0 + (3 + i) * step, 8])) };
  root.style.setProperty('--cw', w + 'px');
  const put = (e, [x, y]) => { e.style.transform = `translate(${x}px,${y}px)`; };
  put($('.stock', root), box.stock); put($('.waste', root), box.waste); $$('.base', root).forEach((e, i) => put(e, box.base[i])); $$('.col', root).forEach((e, i) => put(e, box.col[i]));
  paint(still);
}
/** Place les 52 cartes. at[c] dit où elle est : zone, rang dans la pile, face visible, position. */
function paint(still) {
  const { ht, w, W, H, side } = box, put = (c, zone, k, up, x, y, z) => { at[c] = { zone, k, up, x, y, z }; };
  S.t.forEach((c, i) => {
    if (i >= S.w) return put(c, 'stock', i, false, ...box.stock, 60 - i);
    const fan = S.draw === 3 ? Math.max(0, i - Math.max(0, S.w - 3)) : 0, [x, y] = box.waste;
    put(c, WASTE, i, true, x + (side ? 0 : Math.round(fan * w * 0.34)), y + (side ? Math.round(fan * ht * 0.3) : 0), i + 1);
  });
  S.f.forEach((n, s) => { for (let r = 0; r < n; r++) put(s * 13 + r, BASE + s, r, true, ...box.base[s], r + 1); });
  S.cols.forEach((k, i) => {
    const [x, y0] = box.col[i], ups = k.c.length - k.d - 1, room = H - y0 - ht - 6;
    let a = ht * 0.15, b = ht * (W < 500 && H > 500 ? 0.42 : 0.34); const full = k.d * a + Math.max(0, ups) * b; if (full > room) { a *= room / full; b *= room / full; }
    k.c.forEach((c, j) => put(c, i, j, j >= k.d, x, Math.round(y0 + Math.min(j, k.d) * a + Math.max(0, j - k.d) * b), j + 1));
  });
  const back = backSVG(P.set.dos), calm = reduced();
  els.forEach((e, c) => {
    const p = at[c], face = p.up ? 'f' : P.set.dos;
    e.classList.toggle('still', !!still);
    // seules les cartes jouables répondent, au toucher comme au clavier
    p.live = p.zone === 'stock' ? p.k === S.w : p.up && (p.zone === WASTE ? p.k === S.w - 1 : p.zone >= BASE ? p.k === S.f[p.zone - BASE] - 1 : true);
    // une carte en route passe au-dessus des autres, sans gêner qui touche déjà la suivante
    const to = `translate(${p.x}px,${p.y}px)`, rest = () => { e.style.zIndex = at[c].z; e.style.pointerEvents = at[c].live ? '' : 'none'; };
    if (!still && !calm && e.style.transform !== to) { e.style.zIndex = 200 + p.z; e.style.pointerEvents = 'none'; clearTimeout(e._t); e._t = later(190, rest); } else rest();
    e.style.transform = to; e.tabIndex = p.live ? 0 : -1;
    if (e._f !== face) { e._f = face; e.innerHTML = p.up ? faceSVG({ r: rank(c) ? rank(c) - 1 : 12, s: SUITS[suit(c)] }) : back; if (!still && p.up) { e.firstChild.classList.add('flip'); } }
    if (p.zone === 'stock') e.setAttribute('aria-label', tr('Draw from the stock', 'Tirer du talon')); else e.removeAttribute('aria-label');
  });
  info();
}
function info() {
  $('.blinds', root).textContent = `${clock(G.t)} · ${tr(`${num(G.m.length)} move${G.m.length === 1 ? '' : 's'}`, `${num(G.m.length)} coup${G.m.length > 1 ? 's' : ''}`)}`;
  $('#s-undo', root).disabled = !G.m.length || G.done; $('#s-hint', root).disabled = G.done;
  const open = S.cols.every(k => !k.d) && !G.done; $('#s-end', root).hidden = !open; $('#s-hint', root).hidden = open;
}

/* ---------- Jouer ---------- */
function go(m) {
  if (busy && busy !== 'auto') return false;
  if (G.done || !legal(S, m)) return false;
  hush(); if (!G.m.length) bump(G.draw, s => { s.p++; });
  plan = plan && String(plan[0]) === String(m) ? plan.slice(1) : null; // l'indice suivi reste valable
  const up = play(S, m); G.m.push(m);
  m[0] >= 0 && m[1] >= BASE ? sfx('monte', S.f[m[1] - BASE] - 1) : sfx(m[0] < 0 ? 'carte' : 'poser'); if (up >= 0) later(110, () => sfx('retourne')); buzz(8);
  if (won(S)) { G.done = true; bump(G.draw, s => { s.w++; if (!s.best || G.t < s.best) s.best = G.t; }); }
  keep(); paint();
  if (G.done) later(reduced() ? 50 : 420, celebrate);
  return true;
}
function undo() {
  if (busy || !G.m.length || G.done) return;
  hush(); plan = null; G.m.pop(); S = replay(G.n, G.draw, G.m); keep(); sfx('poser'); paint();
}
/** Le coup que donne une carte touchée ou lâchée : combien elle emmène avec elle. */
const from = c => { const p = at[c]; return [p.zone, p.zone < 7 ? S.cols[p.zone].c.length - p.k : 1]; };
let dragged = false;
function tap(c) {
  if (dragged) { dragged = false; return; }
  if (at[c].zone === 'stock') return void go(DRAW);
  if (!at[c].up || busy || G.done) return;
  const [z, n] = from(c), m = target(S, z, n);
  if (m) return void go(m);
  sfx('erreur'); els[c].classList.remove('non'); void els[c].offsetWidth; els[c].classList.add('non');
}
/** Glisser : la carte emmène celles posées dessus, et tombe sur la pile la plus proche qui l'accepte. */
function grab(e, c) {
  dragged = false;
  if (e.button || busy || G.done || !at[c].up) return;
  const [z, n] = from(c), pile = cards(S, [z, 0, n]), x0 = e.clientX, y0 = e.clientY, el = els[c]; let on = false, dx = 0, dy = 0;
  const move = ev => {
    if (ev.pointerId !== e.pointerId) return;
    dx = ev.clientX - x0; dy = ev.clientY - y0;
    if (!on && Math.hypot(dx, dy) < 7) return;
    if (!on) { on = true; hush(); try { el.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ } sfx('choisir'); }
    pile.forEach((k, i) => { els[k].classList.add('still', 'drag'); els[k].style.zIndex = 500 + i; els[k].style.transform = `translate(${at[k].x + dx}px,${at[k].y + dy}px)`; });
  };
  const end = ev => {
    if (ev.pointerId !== e.pointerId) return;
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    if (!on) return;
    dragged = true; setTimeout(() => { dragged = false; }, 60); pile.forEach(k => els[k].classList.remove('still', 'drag'));
    if (!root) return;
    const px = at[c].x + dx, py = at[c].y + dy, spots = [...box.col.map((p, i) => [i, p[0], S.cols[i].c.length ? at[S.cols[i].c.at(-1)].y : p[1]]), [BASE, ...box.base[suit(c)]]];
    const best = spots.filter(([to]) => legal(S, [z, to, n])).map(([to, x, y]) => [to, Math.max(0, box.w - Math.abs(px - x)) * Math.max(0, box.ht * 1.5 - Math.abs(py - y))]).sort((a, b) => b[1] - a[1])[0];
    if (ev.type === 'pointercancel' || !best || best[1] <= 0 || !go([z, best[0], n])) { sfx('poser'); paint(); }
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
const hush = () => { $$('.hint', root).forEach(e => e.classList.remove('hint')); };

/** L'indice vient d'une vraie solution, cherchée depuis la position actuelle. */
function hint() {
  if (busy || G.done) return;
  sfx('clic'); hush(); plan = plan?.length ? plan : solve(clone(S), 20000);
  if (!plan) { $('#s-undo', root).classList.add('hint'); return notify(tr('No solution found from here', 'Pas de solution trouvée d’ici'), tr('Undo a few moves and ask again.', 'Annulez quelques coups, puis redemandez.')); }
  const [z, to] = plan[0];
  if (z < 0) return void (S.w < S.t.length ? els[S.t[S.w]] : $('.stock', root)).classList.add('hint');
  const pile = cards(S, plan[0]); pile.forEach(c => els[c].classList.add('hint'));
  const s = suit(pile[0]), k = to < 7 ? S.cols[to].c.at(-1) : S.f[s] ? s * 13 + S.f[s] - 1 : undefined;
  (k === undefined ? $$(to < 7 ? '.col' : '.base', root)[to < 7 ? to : s] : els[k]).classList.add('hint');
}
/** Plus rien n'est caché : le jeu range le reste. */
function finish() {
  if (busy || G.done) return;
  const m = solve(clone(S), 40000); if (!m) return hint();
  sfx('clic'); busy = 'auto'; plan = null;
  const one = () => { if (!m.length) { busy = false; return; } go(m.shift()); if (G.done) busy = false; else later(P.set.rapide ? 45 : 85, one); };
  one();
}

/* ---------- Fin et nouvelle donne ---------- */
function celebrate() {
  sfx('victoire'); buzz([20, 40, 60]);
  if (reduced()) return menu();
  stop = cascade();
  const next = () => { stop?.(); stop = null; removeEventListener('pointerdown', next); if (root) menu(); };
  later(500, () => addEventListener('pointerdown', next)); later(9000, () => { if (stop) next(); });
}
async function menu() {
  if ($('.veil')) return;
  let draw = G.draw; const s = tally(draw), over = G.done;
  const seg = h('div.seg', { role: 'radiogroup', 'aria-label': tr('Cards drawn', 'Cartes tirées') }, [1, 3].map(d => h('button', { role: 'radio', 'aria-checked': String(d === draw), onclick: e => { draw = d; sfx('clic'); $$('button', seg).forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); note(); } }, DRAWS[d])));
  const line = h('p.mut'), note = () => { const k = tally(draw); line.textContent = (draw === 1 ? tr('One card at a time: the easier game.', 'Une carte à la fois : la version la plus facile.') : tr('Three cards at a time, only the top one can be played: harder.', 'Trois cartes à la fois, seule celle du dessus se joue : plus difficile.')) + (k.p ? ' ' + tr(`${num(k.w)} won out of ${num(k.p)}${k.best ? `, best time ${clock(k.best)}` : ''}.`, `${num(k.w)} gagnée${k.w > 1 ? 's' : ''} sur ${num(k.p)}${k.best ? `, meilleur temps ${clock(k.best)}` : ''}.`) : ''); };
  note();
  const r = await dialog({ title: over ? tr('You won', 'Partie gagnée') : tr('New deal', 'Nouvelle donne'), w: 420,
    body: h('div.newsoli', over ? h('p', tr(`${clock(G.t)}, ${num(G.m.length)} moves.${s.best === G.t && s.w > 1 ? ' Your best time.' : ''}`, `${clock(G.t)}, ${num(G.m.length)} coups.${s.best === G.t && s.w > 1 ? ' Votre meilleur temps.' : ''}`)) : null, seg, line, h('p.mut', tr('Every deal has been checked: it can be won.', 'Chaque donne est vérifiée : elle peut être gagnée.'))),
    buttons: [{ t: tr('Replay this deal', 'Rejouer celle-ci'), v: 'same', off: !G.m.length }, { t: tr('Deal', 'Distribuer'), v: 'new', go: true }] });
  if (!r || !root) return;
  if (r === 'same') { G = { v: 1, n: G.n, draw: G.draw, m: [], t: 0, done: false }; S = deal(G.n, G.draw); keep(); } else fresh(draw);
  plan = null; busy = false; timers.forEach(clearTimeout); timers.clear();
  els.forEach((e, c) => { e.classList.add('still'); e.style.transform = `translate(${box.stock[0]}px,${box.stock[1]}px)`; e.style.zIndex = c; }); void root.offsetWidth; // les cartes partent du talon
  sfx('melange'); paint();
}
function keys(e) {
  if (!root || $('.veil') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), f = { z: undo, h: hint, d: () => go(DRAW), n: menu }[k];
  if (f) { e.preventDefault(); f(); }
}
