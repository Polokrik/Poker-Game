// Sons synthétisés : aucun fichier audio, aucun échantillon d'époque.
let ctx, out, on = true, vol = 0.7, armed = false;
// Les navigateurs n'autorisent le son qu'après un premier geste.
export const arm = () => { armed = true; };
export const isArmed = () => armed;
// En arrière-plan, le jeu se tait.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
export function setSound(enabled, v = vol) { on = enabled; vol = v; if (out) out.gain.value = vol; }
function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const c = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = vol; out.connect(c); c.connect(ctx.destination);
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
  return ctx;
}
export const audio = () => ({ ctx: ac(), out });
function tone(f, t = 0, d = 0.15, { type = 'sine', g = 0.2, to, a = 0.004 } = {}) {
  const c = ac(), s = c.currentTime + t, o = c.createOscillator(), e = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  e.gain.setValueAtTime(0.0001, s); e.gain.exponentialRampToValueAtTime(g, s + a); e.gain.exponentialRampToValueAtTime(0.0001, s + d);
  o.connect(e); e.connect(out); o.start(s); o.stop(s + d + 0.02);
}
let buf;
function noise(t, d, f, g = 0.2, q = 1, to) {
  const c = ac();
  if (!buf) { buf = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = buf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const s = c.currentTime + t, n = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain();
  n.buffer = buf; b.type = 'bandpass'; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + d); b.Q.value = q;
  e.gain.setValueAtTime(g, s); e.gain.exponentialRampToValueAtTime(0.0001, s + d);
  n.connect(b); b.connect(e); e.connect(out); n.start(s, Math.random() * 0.5, d + 0.02);
}
const bell = (f, t, d = 0.9, g = 0.13) => { tone(f, t, d, { g }); tone(f * 2.01, t, d * 0.6, { g: g * 0.35 }); tone(f * 3.98, t, d * 0.25, { g: g * 0.18 }); };
const SCALE = [0, 2, 4, 7, 9]; // pentatonique : la montée des points sonne toujours juste
const note = i => 392 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);
const S = {
  clic: () => { noise(0, 0.02, 3200, 0.25, 2); noise(0.03, 0.02, 2300, 0.12, 2); },
  carte: () => noise(0, 0.07, 2600, 0.22, 0.8, 1200),
  choisir: () => { noise(0, 0.035, 3000, 0.14, 1.2); tone(520, 0, 0.06, { g: 0.05, to: 700 }); },
  poser: () => { noise(0, 0.035, 2200, 0.12, 1.2); tone(560, 0, 0.06, { g: 0.04, to: 400 }); },
  jeton: () => { [0, 0.045, 0.1].forEach((t, i) => { noise(t, 0.022, 5200 - i * 500, 0.16, 5); tone(2300 - i * 180, t, 0.03, { type: 'triangle', g: 0.05 }); }); },
  retourne: () => { noise(0, 0.06, 1800, 0.22, 0.9, 3400); tone(300, 0.03, 0.09, { type: 'triangle', g: 0.08, to: 450 }); },
  points: i => { tone(note(Math.min(i, 17)), 0, 0.12, { type: 'triangle', g: 0.17 }); noise(0, 0.015, 4500, 0.08, 3); },
  mult: i => { tone(note(Math.min(i, 17)) / 2, 0, 0.16, { type: 'square', g: 0.06 }); tone(note(Math.min(i, 17)), 0, 0.2, { g: 0.12 }); },
  fois: i => { bell(note(Math.min(i, 15)), 0, 0.5, 0.15); bell(note(Math.min(i + 2, 17)), 0.05, 0.5, 0.12); },
  total: () => { [0, 4, 7].forEach((s, i) => tone(262 * 2 ** (s / 12), i * 0.02, 0.35, { type: 'triangle', g: 0.12 })); },
  gagne: () => { [392, 494, 587, 784].forEach((f, i) => bell(f, i * 0.09, 1.1)); },
  victoire: () => { [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.11, 1.8, 0.14)); },
  perdu: () => { tone(110, 0, 0.9, { type: 'sawtooth', g: 0.12 }); tone(116, 0, 0.9, { type: 'sawtooth', g: 0.1 }); noise(0, 0.5, 300, 0.12, 0.5); },
  virus: () => { [0, 0.16, 0.32].forEach(t => { tone(330, t, 0.13, { type: 'square', g: 0.07 }); tone(349, t, 0.13, { type: 'square', g: 0.07 }); }); },
  erreur: () => { tone(196, 0, 0.16, { type: 'triangle', g: 0.2 }); tone(147, 0.09, 0.22, { type: 'triangle', g: 0.2 }); },
  achat: () => { bell(880, 0, 0.3, 0.12); bell(1175, 0.07, 0.5, 0.12); },
  ko: i => tone(988 * 2 ** (Math.min(i, 8) / 12), 0, 0.08, { type: 'triangle', g: 0.12 }),
  bulle: () => { tone(620, 0, 0.09, { g: 0.13, to: 900 }); tone(930, 0.08, 0.13, { g: 0.12 }); }
};
export function sfx(name, arg) { if (!on || !armed) return; try { S[name]?.(arg); } catch { /* audio indisponible */ } }
let hap = true;
export const setHaptics = v => { hap = v; };
export const buzz = p => { if (hap && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(p); } catch { /* non pris en charge */ } };
