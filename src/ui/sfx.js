// Les sons : de vraies prises de cartes et de jetons (assets/sons.mp3), complétées par des notes synthétisées.
// Chaque son est légèrement différent à chaque fois, placé à gauche ou à droite selon le joueur, dans une petite pièce qui résonne.
import { REPERE, SPRITES } from './sprites.js';

let ctx, out, wet, dest, bank = null, bankAt = 0, on = true, vol = 0.7, armed = false, ducker = null;
const wake = new Set(), last = {};
/** Les navigateurs n'autorisent le son qu'après un premier geste. */
export function arm() { if (armed) return; armed = true; if (on) load(); wake.forEach(f => f()); }
export const isArmed = () => armed;
export const onArm = f => wake.add(f);
/** La musique baisse pendant une phrase de saxophone. */
export const onDuck = f => { ducker = f; };
// En arrière-plan, le jeu se tait.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
const PUSH = 2.2; // les effets doivent passer au-dessus de la musique ; le compresseur retient les plus forts
export function setSound(enabled, v = vol) { on = enabled; vol = v; if (out) out.gain.value = vol * PUSH; if (on && armed) load(); }

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 4;
    out = ctx.createGain(); out.gain.value = vol * PUSH; out.connect(c); c.connect(ctx.destination);
    // la pièce : une réverbération courte et sourde
    const n = Math.round(ctx.sampleRate * 0.8), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { y += 0.35 * (Math.random() * 2 - 1 - y); d[i] = y * (1 - i / n) ** 4; } }
    const r = ctx.createConvolver(), g = ctx.createGain(); r.buffer = ir; g.gain.value = 0.5; wet = ctx.createGain(); wet.gain.value = 0.3; wet.connect(r); r.connect(g); g.connect(out);
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
  return ctx;
}
export const audio = () => ac();
let loading = null;
function load() {
  return loading ||= fetch(new URL('assets/sons.mp3', document.baseURI)).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ac().decodeAudioData(b, ok, no))).then(b => {
    const d = b.getChannelData(0), end = Math.min(d.length, Math.round(0.35 * b.sampleRate)); let k = 0;
    for (let i = 0; i < end; i++) if (Math.abs(d[i]) > 0.3) { k = i; break; }
    bankAt = k ? k / b.sampleRate - REPERE : 0; bank = b;
  }).catch(() => { loading = null; });
}
/** La sortie d'un son : placée dans l'espace, avec un peu de pièce. */
function place(pan) {
  const g = ctx.createGain(); g.connect(out); g.connect(wet);
  if (!pan || !ctx.createStereoPanner) return g;
  const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(g); return p;
}
/** Joue une prise au hasard, jamais deux fois la même de suite. Faux si les prises ne sont pas encore chargées. */
function take(name, { t = 0, g = 1, rate = 1, vary = 0.05, to = dest } = {}) {
  if (!bank) return false;
  const L = SPRITES[name]; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === last[name]) i = (i + 1) % L.length; last[name] = i;
  const s = ctx.createBufferSource(), e = ctx.createGain(); s.buffer = bank; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); e.gain.value = g * (1 + (Math.random() * 2 - 1) * vary * 2);
  s.connect(e); e.connect(to); s.start(ctx.currentTime + t, Math.max(0, bankAt + L[i][0]), L[i][1] + 0.02);
  return true;
}
function tone(f, t = 0, d = 0.15, { type = 'sine', g = 0.2, to, a = 0.004 } = {}) {
  const s = ctx.currentTime + t, o = ctx.createOscillator(), e = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  e.gain.setValueAtTime(0.0001, s); e.gain.exponentialRampToValueAtTime(g, s + a); e.gain.exponentialRampToValueAtTime(0.0001, s + d);
  o.connect(e); e.connect(dest); o.start(s); o.stop(s + d + 0.02);
}
let buf;
function noise(t, d, f, g = 0.2, q = 1, to) {
  if (!buf) { buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const x = buf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const s = ctx.currentTime + t, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), e = ctx.createGain();
  n.buffer = buf; b.type = 'bandpass'; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + d); b.Q.value = q;
  e.gain.setValueAtTime(g, s); e.gain.exponentialRampToValueAtTime(0.0001, s + d);
  n.connect(b); b.connect(e); e.connect(dest); n.start(s, Math.random() * 0.5, d + 0.02);
}
const bell = (f, t, d = 0.9, g = 0.13) => { tone(f, t, d, { g }); tone(f * 2.01, t, d * 0.6, { g: g * 0.35 }); tone(f * 3.98, t, d * 0.25, { g: g * 0.18 }); };
const wood = (f, t, g = 0.16) => { tone(f, t, 0.24, { g: g * 1.6 }); tone(f * 3.93, t, 0.06, { g: g * 0.6 }); }; // une lame de bois, comme un marimba
/** Un doigt replié sur le bois de la table. */
const knock = (t, g = 1) => { tone(190, t, 0.09, { g: 0.5 * g, to: 95, a: 0.002 }); noise(t, 0.018, 1500, 0.35 * g, 0.9); };
const duck = s => ducker?.(s);
const SCALE = [0, 2, 4, 7, 9]; // pentatonique : la montée des points sonne toujours juste
const note = i => 392 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);
/** Où est assis chaque joueur, de gauche à droite. */
export const seatPan = id => (id ? (id - 3) * 0.32 : 0);

const S = {
  clic: () => { take('touche', { g: 1.6 }) || noise(0, 0.02, 3200, 0.2, 2); },
  carte: () => { take('glisse', { g: 0.9 }) || noise(0, 0.07, 2600, 0.22, 0.8, 1200); },
  poser: () => { take('pose', { g: 0.8 }) || noise(0, 0.035, 2200, 0.12, 1.2); },
  retourne: () => { take('pose', { g: 1, rate: 1.12 }) || noise(0, 0.06, 1800, 0.22, 0.9, 3400); },
  choisir: () => { take('glisse', { g: 0.6, rate: 1.35 }); },
  melange: () => { take('melange', { g: 1.3 }); },
  /** Deux cartes à chacun, en faisant le tour de la table. */
  donne: () => { for (let r = 0; r < 2; r++) for (let id = 0; id < 6; id++) take('glisse', { t: id * 0.06 + r * 0.3, g: id ? 0.3 : 0.8, rate: 1.15, vary: 0.1, to: place(seatPan(id)) }); },
  tour: () => { wood(587, 0, 0.13); wood(880, 0.09, 0.1); },
  check: () => { knock(0); knock(0.13, 0.75); },
  couche: () => { take('pousse', { g: 0.75 }) || noise(0, 0.07, 1800, 0.15, 0.8, 900); },
  suit: () => { take('pile', { g: 1.4 }) || noise(0, 0.03, 5200, 0.16, 5); take('jeton', { t: 0.08, g: 1 }); },
  /** Plus la mise est grosse, plus il y a de jetons. n : 0 à 1. */
  mise: (n = 0.3) => { const k = 2 + Math.round(n * 4); for (let i = 0; i < k; i++) take(i % 2 ? 'jeton' : 'pile', { t: i * 0.055, g: 0.95 + n * 0.1, rate: 1 - n * 0.08 }); if (n > 0.5) take('choc', { t: k * 0.055, g: 0.8 }); },
  tapis: () => { take('tas', { g: 1 }); take('choc', { t: 0.1 }); take('tas', { t: 0.16, g: 1, rate: 0.9 }); take('choc', { t: 0.34, rate: 0.9 }); tone(70, 0.05, 0.6, { g: 0.35, to: 45 }); },
  ramasse: () => { take('tas', { g: 0.6, rate: 1.05 }); },
  pot: () => { take('tas', { g: 0.9 }); take('tas', { t: 0.22, g: 0.7, rate: 1.08 }); take('jeton', { t: 0.5, g: 0.5 }); },
  /** Une carte rangée : la pile monte, la note aussi. */
  monte: i => { take('pose', { g: 0.7 }); wood(note(i) / 2, 0.02, 0.13); },
  cran: () => { take('jeton', { g: 1, vary: 0.08 }); },
  points: i => { const k = Math.min(i ?? 0, 17); wood(note(k), 0, 0.24); take('jeton', { g: 1, rate: 1 + k * 0.03, vary: 0.02 }); },
  mult: i => { const k = Math.min(i, 17); wood(note(k) / 2, 0, 0.26); tone(note(k), 0, 0.2, { g: 0.16 }); take('pile', { g: 1, rate: 1 + k * 0.03, vary: 0.02 }); },
  fois: i => { bell(note(Math.min(i, 15)), 0, 0.5, 0.2); bell(note(Math.min(i + 2, 17)), 0.05, 0.5, 0.16); take('choc', { g: 1.2 }); },
  total: () => { [0, 4, 7].forEach((s, i) => tone(262 * 2 ** (s / 12), i * 0.02, 0.35, { type: 'triangle', g: 0.12 })); take('tas', { g: 0.7 }); },
  gagne: () => { duck(1.2); take('saxgagne', { g: 0.5, vary: 0 }) || [392, 494, 587, 784].forEach((f, i) => bell(f, i * 0.09, 1.1)); },
  perd: () => { duck(1); take('saxperd', { g: 0.42, vary: 0 }); },
  victoire: () => { duck(2.6); take('cordes', { g: 0.55, vary: 0 }); [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, 0.5 + i * 0.1, 1.8, 0.12)); take('eventail', { t: 0.1, g: 0.6 }); },
  perdu: () => { duck(2.4); take('saxrate', { g: 0.5, vary: 0 }) || tone(110, 0, 0.9, { type: 'sawtooth', g: 0.12 }); tone(62, 0, 1.4, { g: 0.3, to: 38 }); },
  virus: () => { duck(1); [0, 0.16, 0.32].forEach(t => { tone(330, t, 0.13, { type: 'square', g: 0.07 }); tone(349, t, 0.13, { type: 'square', g: 0.07 }); }); tone(65, 0, 0.7, { g: 0.35, to: 42 }); },
  erreur: () => { wood(233, 0, 0.17); wood(175, 0.11, 0.17); },
  achat: () => { take('tas', { g: 0.8 }); bell(880, 0.08, 0.3, 0.1); bell(1175, 0.15, 0.5, 0.1); },
  ko: i => wood(988 * 2 ** (Math.min(i, 8) / 12), 0, 0.14),
  bulle: () => { wood(740, 0, 0.1); wood(988, 0.07, 0.09); }
};
/** pan : de −1 (gauche) à 1 (droite). */
export function sfx(name, arg, pan = 0) { if (!on || !armed || !S[name]) return; try { ac(); dest = place(pan); S[name](arg); } catch { /* audio indisponible */ } }
let hap = true;
export const setHaptics = v => { hap = v; };
export const buzz = p => { if (hap && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(p); } catch { /* non pris en charge */ } };
