// Déroulement d'une partie. L'état `run` est un objet JSON pur : sauvegarde, reprise et tests en découlent.
import { HANDS, SUITS } from './cards.js';
import { EXTS, RARITY, sellPrice } from './extensions.js';
import { DECKS, DIFFS, FILES, HARDWARE, LEVELS, PACKS, UTILS, VIRUSES } from './items.js';
import { int, next, pick, pickWeighted, shuffle } from './rng.js';
import { realScore, speedOf } from './score.js';

// Objectif du niveau « Fichier » de chaque disque ; au-delà du 8e, croissance continue (mode sans fin).
const TARGETS = [300, 700, 1600, 3500, 7200, 14500, 27000, 48000];
export function targetFor(run, disk = run.disk, level = run.level) {
  const d = DIFFS[run.diff];
  let b = disk < 8 ? TARGETS[disk] : TARGETS[7] * 1.9 ** (disk - 7) * 1.12 ** ((disk - 7) ** 2);
  b *= d.k * d.g ** disk * LEVELS[level].k;
  if (level === 2) b *= VIRUSES[run.virus.id].k || 1;
  const step = b < 2000 ? 50 : b < 20000 ? 100 : 1000;
  return Math.round(b / step) * step;
}

export function newRun({ seed, deck = 'standard', diff = 0, daily = null, unlocked = null } = {}) {
  const run = {
    v: 1, seed, deckId: deck, diff, daily, rng: {}, uid: 0,
    phase: 'select', disk: 0, level: 0, ko: 4, slots: 5, exts: [], hw: [],
    base: { hands: 4, discards: 3, hole: 6 }, speed: [2, 1.5, 1], promo: 1, cap: 5,
    lv: Object.fromEntries(HANDS.map(h => [h.id, 1])), played: {},
    deck: [], draw: [], pile: [], hole: [], board: [], street: 0,
    score: 0, target: 0, hands: 0, discards: 0, tossed: 0, usedTypes: [], virusOn: false, virus: null,
    shop: null, offer: null, endless: false,
    // extensions que le joueur a débloquées au moment où la partie commence (null = toutes)
    pool: unlocked || Object.keys(EXTS),
    stats: { best: 0, bestType: null, hands: 0, flops: 0, tossed: 0, bought: 0 }
  };
  const D = DECKS[deck];
  for (const s of SUITS) for (let r = 0; r < 13; r++) {
    let c = { id: ++run.uid, r, s, x: null };
    if (D.keep && !D.keep(c)) continue;
    if (D.map) c = D.map(c);
    run.deck.push(c);
  }
  run.deck0 = run.deck.length;
  D.setup?.(run); DIFFS[diff].setup?.(run);
  for (let i = 0; i < (run.startExts || 0); i++) addExt(run, rollExt(run, [], 'depart', 0));
  run.virus = rollVirus(run);
  return run;
}

/* ---------- Extensions ---------- */
export function addExt(run, id) {
  const e = { id, uid: ++run.uid };
  run.exts.push(e);
  return e;
}
export const hasExt = (run, id) => run.exts.some(e => e.id === id && !e.off);
const mod = (run, k) => run.exts.reduce((s, e) => s + (EXTS[e.id].mods?.[k] || 0), 0);
export function sellExt(run, uid) {
  const i = run.exts.findIndex(e => e.uid === uid);
  if (i < 0) return 0;
  const g = sellPrice(run.exts[i]);
  run.exts.splice(i, 1); run.ko += g;
  return g;
}
export function moveExt(run, uid, dir) {
  const i = run.exts.findIndex(e => e.uid === uid), j = i + dir;
  if (i < 0 || j < 0 || j >= run.exts.length) return false;
  [run.exts[i], run.exts[j]] = [run.exts[j], run.exts[i]];
  return true;
}

function rollExt(run, exclude, stream, forceRar) {
  const taken = new Set(run.exts.map(e => e.id).concat(exclude));
  const avail = run.pool.filter(id => EXTS[id] && !taken.has(id));
  if (!avail.length) return 'souris';
  const rar = forceRar ?? pickWeighted(run, [0, 1, 2], i => RARITY[i].poids, stream);
  const same = avail.filter(id => EXTS[id].rar === rar);
  return pick(run, same.length ? same : avail, stream);
}

/* ---------- Virus ---------- */
function rollVirus(run) {
  const final = run.disk % 8 === 7;
  const seen = run.seenVirus || (run.seenVirus = []);
  let pool = Object.values(VIRUSES).filter(v => (final ? v.final : !v.final && (v.min || 0) <= run.disk));
  const fresh = pool.filter(v => !seen.includes(v.id));
  if (fresh.length) pool = fresh; else seen.length = 0;
  const v = pick(run, pool, 'virus');
  seen.push(v.id);
  return v.suit ? { id: v.id, suit: pick(run, [...new Set(run.deck.map(c => c.s))], 'virus') } : { id: v.id };
}

/* ---------- Niveau ---------- */
export const holeSize = run => run.base.hole + mod(run, 'hole') + (run.virusOn ? VIRUSES[run.virus.id].hole || 0 : 0);
const card = (run, id) => run.deck.find(c => c.id === id);
export const holeCards = run => run.hole.map(id => card(run, id)).filter(Boolean);
export const boardCards = run => run.board.map(id => card(run, id)).filter(Boolean);
export const drawCards = run => run.draw.map(id => card(run, id)).filter(Boolean);

export function startLevel(run) {
  run.phase = 'play';
  run.tips = run.disk === 0 ? 99 : 1; // conseils de Trèfle : illimités sur C:, un par niveau ensuite
  run.score = 0; run.tossed = 0; run.usedTypes = []; run.street = 0;
  run.target = targetFor(run);
  run.hands = run.base.hands;
  run.discards = Math.max(0, run.base.discards + mod(run, 'discards'));
  run.exts.forEach(e => { delete e.off; });
  run.virusOn = run.level === 2 && !hasExt(run, 'antivirus');
  if (run.virusOn) VIRUSES[run.virus.id].start?.(run);
  run.draw = shuffle(run, run.deck.map(c => c.id), 'cartes');
  run.pile = []; run.hole = []; run.board = [];
  dealBoard(run); refill(run); worm(run);
  return run;
}

function drawOne(run) {
  if (!run.draw.length) {
    // jeu épuisé : on remélange ce qui a déjà servi
    run.draw = shuffle(run, run.pile.filter(id => card(run, id)), 'cartes');
    run.pile = [];
  }
  return run.draw.pop();
}
function dealBoard(run) {
  run.street = 0; run.board = [];
  for (let i = 0; i < 3; i++) { const id = drawOne(run); if (id) run.board.push(id); }
  run.hidden = run.virusOn && VIRUSES[run.virus.id].hide ? run.board[2] : null;
}
function refill(run) {
  while (run.hole.length < holeSize(run)) { const id = drawOne(run); if (!id) break; run.hole.push(id); }
}
function worm(run) {
  if (!(run.virusOn && VIRUSES[run.virus.id].worm)) return;
  run.exts.forEach(e => { delete e.off; });
  if (run.exts.length) run.exts[int(run, run.exts.length, 'virus')].off = true;
}

export function discard(run, ids) {
  if (run.phase !== 'play' || run.discards < 1 || !ids.length || ids.length > 5) return false;
  run.discards--; run.tossed += ids.length; run.stats.tossed += ids.length;
  run.hole = run.hole.filter(id => !ids.includes(id)); run.pile.push(...ids);
  refill(run);
  return true;
}

export function nextStreet(run) {
  if (run.phase !== 'play' || run.street >= 2) return false;
  const id = drawOne(run);
  if (!id) return false;
  run.street++; run.board.push(id);
  return true;
}

/** Abattage. Renvoie le détail du score et ce qui se passe ensuite ('continue' | 'cleared' | 'lost'). */
export function showdown(run, ids) {
  if (run.phase !== 'play' || ids.length !== 2) return null;
  const pair = ids.map(id => card(run, id)), board = boardCards(run), notes = [];
  const rnd = {
    int: n => int(run, n, 'effets'), chance: n => next(run, 'effets') < 1 / n,
    note: (e, txt) => notes.push({ uid: e.uid, txt }),
    copy: c => run.deck.push({ ...c, id: ++run.uid })
  };
  const s = realScore(run, pair, board, run.street, rnd);
  const street = run.street;
  run.score += s.total; run.ko += s.ko; run.hands--;
  if (run.virusOn) run.ko = Math.max(0, run.ko + (VIRUSES[run.virus.id].ko || 0));
  run.usedTypes.push(s.type);
  run.played[s.type] = (run.played[s.type] || 0) + 1;
  run.stats.hands++; if (street === 0) run.stats.flops++;
  if (s.total > run.stats.best) { run.stats.best = s.total; run.stats.bestType = s.type; }
  run.exts.forEach((e, i) => { if (!e.off) EXTS[e.id].after?.(s.x, e, run); });
  // les .TMP qui ont compté disparaissent pour de bon
  const gone = s.cards.filter(c => c.x === 'tmp' && !s.steps.some(t => t.k === 'bad' && t.id === c.id)).map(c => c.id);
  if (gone.length) run.deck = run.deck.filter(c => !gone.includes(c.id));
  run.pile.push(...ids.concat(run.board).filter(id => !gone.includes(id)));
  run.hole = run.hole.filter(id => !ids.includes(id));

  let status = 'continue', saved = false;
  if (run.score >= run.target) status = 'cleared';
  else if (run.hands < 1) {
    const k = run.exts.findIndex(e => e.id === 'onduleur' && !e.off);
    if (k >= 0 && run.score >= run.target / 2) { run.exts.splice(k, 1); saved = true; status = 'cleared'; }
    else status = 'lost';
  }
  delete s.x;
  const out = { ...s, street, status, saved, notes, gone };
  if (status === 'cleared') out.gains = clearLevel(run);
  else if (status === 'lost') { run.phase = 'lost'; }
  else { dealBoard(run); refill(run); worm(run); }
  return out;
}

function clearLevel(run) {
  const gains = [{ txt: `${LEVELS[run.level].nom} nettoyé`, ko: LEVELS[run.level].gain }];
  if (run.hands > 0) gains.push({ txt: `${run.hands} main${run.hands > 1 ? 's' : ''} non jouée${run.hands > 1 ? 's' : ''}`, ko: run.hands });
  const interest = Math.min(run.cap, Math.floor(run.ko / 5));
  if (interest > 0) gains.push({ txt: 'Intérêts (1 par tranche de 5 Ko)', ko: interest });
  for (const e of run.exts) { const g = EXTS[e.id].end?.(run, e); if (g) gains.push({ txt: EXTS[e.id].nom, ko: g }); }
  const crashed = run.exts.filter(e => e.id === 'beta' && next(run, 'effets') < 1 / 6);
  if (crashed.length) { run.exts = run.exts.filter(e => !crashed.includes(e)); gains.push({ txt: 'La version bêta a planté', ko: 0 }); }
  run.exts.forEach(e => { delete e.off; });
  run.ko += gains.reduce((s, g) => s + g.ko, 0);
  run.virusOn = false; run.hole = []; run.board = []; run.draw = []; run.pile = [];
  run.phase = run.level === 2 && run.disk === 7 && !run.endless ? 'won' : 'result';
  run.lastGains = gains;
  return gains;
}

/* ---------- Boutique ---------- */
export const price = (run, base) => Math.max(1, Math.round(base * run.promo));

export function openShop(run) {
  const bossDone = run.level === 2;
  if (bossDone) { run.level = 0; run.disk++; run.virus = rollVirus(run); run.hwOffer = null; }
  else run.level++;
  if (!run.hwOffer) {
    const left = Object.keys(HARDWARE).filter(h => !run.hw.includes(h));
    run.hwOffer = left.length ? { id: pick(run, left, 'boutique'), sold: false } : { sold: true };
  }
  run.shop = { exts: [], items: [], pack: null, rerolls: mod(run, 'reroll'), cost: 4 };
  stock(run);
  const P = Object.values(PACKS);
  const p = pickWeighted(run, P, x => x.poids, 'boutique');
  run.shop.pack = { id: p.id, prix: price(run, p.prix), sold: false };
  run.phase = 'shop';
}
function stock(run) {
  const s = run.shop; s.exts = []; s.items = [];
  for (let i = 0; i < 3; i++) { const id = rollExt(run, s.exts.map(e => e.id), 'boutique'); s.exts.push({ id, prix: price(run, EXTS[id].prix), sold: false }); }
  for (let i = 0; i < 2; i++) s.items.push({ ...rollItem(run, 'boutique'), prix: price(run, 3), sold: false });
}
function rollItem(run, stream, kind = next(run, stream) < 0.55 ? 'maj' : 'outil', exclude = []) {
  if (kind === 'maj') {
    // une main est proposée plus souvent si vous la jouez : votre plan reste réalisable
    const pool = HANDS.filter(h => (!h.secret || run.played[h.id]) && !exclude.includes(h.id));
    const h = pickWeighted(run, pool, x => (['haute', 'royale', 'qflush'].includes(x.id) ? 0.6 : 1) + Math.min(2, (run.played[x.id] || 0) * 0.15), stream);
    return { kind: 'maj', id: h.id };
  }
  return { kind: 'outil', id: pick(run, Object.keys(UTILS).filter(u => !exclude.includes(u)), stream) };
}

export function reroll(run) {
  const s = run.shop, cost = s.rerolls > 0 ? 0 : s.cost;
  if (run.ko < cost) return false;
  run.ko -= cost;
  if (s.rerolls > 0) s.rerolls--; else s.cost++;
  stock(run);
  return true;
}

const pay = (run, prix) => (run.ko >= prix ? ((run.ko -= prix), run.stats.bought++, true) : false);

export function buyExt(run, i) {
  const o = run.shop.exts[i];
  if (!o || o.sold || run.exts.length >= run.slots || !pay(run, o.prix)) return null;
  o.sold = true;
  return addExt(run, o.id);
}
export function buyHardware(run) {
  const o = run.hwOffer, prix = price(run, 10);
  if (!o || o.sold || !pay(run, prix)) return false;
  o.sold = true; run.hw.push(o.id); HARDWARE[o.id].apply(run);
  return true;
}
export function buyItem(run, i) {
  const o = run.shop.items[i];
  if (!o || o.sold || !pay(run, o.prix)) return null;
  o.sold = true;
  return grant(run, o);
}
/** Applique un objet. Renvoie { choose } si le joueur doit encore désigner des cartes. */
export function grant(run, o) {
  if (o.kind === 'maj') { run.lv[o.id]++; return { done: true, levelUp: o.id }; }
  if (o.kind === 'ext') { if (run.exts.length >= run.slots) return { full: true }; addExt(run, o.id); return { done: true }; }
  if (o.kind === 'carte') { run.deck.push({ ...o.carte, id: ++run.uid }); return { done: true }; }
  const u = UTILS[o.id];
  if (!u.n) { u.apply(run, []); return { done: true }; }
  // huit cartes au hasard du jeu, parmi lesquelles choisir
  run.choose = { util: o.id, cards: shuffle(run, run.deck.map(c => c.id), 'boutique').slice(0, 8) };
  return { choose: run.choose };
}
export function applyUtil(run, ids) {
  const u = UTILS[run.choose.util], ok = u.exact ? ids.length === u.n : ids.length >= 1 && ids.length <= u.n;
  if (ids.length && !ok) return false;
  if (ids.length) u.apply(run, ids.map(id => card(run, id)));
  run.choose = null;
  return true;
}
export function buyPack(run) {
  const o = run.shop.pack;
  if (!o || o.sold || !pay(run, o.prix)) return null;
  o.sold = true;
  const out = [];
  for (let i = 0; i < 3; i++) {
    if (o.id === 'pilotes') out.push({ kind: 'ext', id: rollExt(run, out.map(x => x.id), 'boutique') });
    else if (o.id === 'maj') out.push(rollItem(run, 'boutique', 'maj', out.map(x => x.id)));
    else if (o.id === 'outils') out.push(rollItem(run, 'boutique', 'outil', out.map(x => x.id)));
    else { const c = pick(run, run.deck, 'boutique'); out.push({ kind: 'carte', carte: { r: c.r, s: c.s, x: pick(run, Object.keys(FILES), 'boutique') } }); }
  }
  run.offer = { pack: o.id, choix: out };
  return run.offer;
}
export function takeOffer(run, i) {
  const o = run.offer; if (!o) return null;
  if (i === null) { run.offer = null; return { done: true }; }
  const r = grant(run, o.choix[i]);
  if (!r.full) run.offer = null;
  return r;
}
export function leaveShop(run) { run.shop = null; run.offer = null; run.choose = null; run.phase = 'select'; }
export function goEndless(run) { run.endless = true; run.phase = 'result'; }
export { speedOf };
