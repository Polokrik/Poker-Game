// Une bossa d'attente téléphonique, jouée en direct par un petit séquenceur : aucun fichier à télécharger.
// La grille est écrite ; la mélodie est improvisée sur les notes des accords, donc elle ne boucle jamais à l'identique.
import { audio } from './sfx.js';

// [basse, quinte, accord, notes permises à la mélodie]
const G = {
  calme: [
    [38, 45, [53, 57, 60, 64], [69, 72, 74, 76, 77]], [43, 38, [53, 57, 59, 64], [69, 71, 74, 76, 79]],
    [36, 43, [52, 55, 59, 62], [67, 71, 72, 74, 76]], [33, 40, [55, 61, 65], [69, 70, 73, 77]],
    [41, 36, [57, 60, 64, 67], [69, 72, 76, 79]], [34, 41, [56, 60, 62, 65], [68, 72, 74, 77]],
    [40, 47, [55, 59, 62, 66], [67, 71, 74, 78]], [33, 40, [55, 59, 61, 64], [69, 71, 73, 76]]
  ],
  virus: [
    [38, 45, [53, 57, 59, 64], [69, 72, 74, 77]], [38, 44, [53, 56, 59, 62], [68, 71, 74, 77]],
    [43, 38, [55, 58, 62, 64], [67, 70, 74, 76]], [33, 39, [55, 58, 61, 64], [67, 70, 73, 76]]
  ]
};
const BPM = { calme: 108, virus: 126 };
const COMP = [[0, 3, 6, 10, 13], [0, 3, 7, 10, 14]]; // doubles-croches où tombe l'accord, une mesure sur deux
const CELLS = [[0, 3, 6], [2, 4, 6, 10], [0, 6, 8, 11], [4, 7, 10], [0]];
const hz = m => 440 * 2 ** ((m - 69) / 12);

let bus = null, timer = 0, next = 0, step = 0, bar = 0, mood = 'calme', last = 74, cell = [], rest = 0, hiss = null;

function build(ctx, out) {
  bus = ctx.createGain(); bus.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
  bus.connect(lp); lp.connect(out);
  hiss = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
  const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function osc(ctx, type, f, t, a, d, g, mod) {
  const o = ctx.createOscillator(), e = ctx.createGain();
  o.type = type; o.frequency.value = f;
  e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
  if (mod) { // un modulateur bref donne l'attaque de piano électrique
    const m = ctx.createOscillator(), mg = ctx.createGain(); m.frequency.value = f * mod;
    mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.18); m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + d);
  }
  o.connect(e); e.connect(bus); o.start(t); o.stop(t + d + 0.02);
}
function tick(ctx, t, f, d, g) {
  const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), e = ctx.createGain();
  n.buffer = hiss; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.4;
  e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
  n.connect(b); b.connect(e); e.connect(bus); n.start(t); n.stop(t + d);
}
function play(ctx, t, s16) {
  const grid = G[mood], [root, fifth, chord, tones] = grid[bar % grid.length], q = 60 / BPM[mood], s = step;
  if (s === 0 || s === 8) osc(ctx, 'triangle', hz(s ? fifth : root), t, 0.008, q * 1.5, 0.3);
  if (s === 6 || s === 14) osc(ctx, 'triangle', hz(s === 6 ? fifth : root), t, 0.008, q * 0.5, 0.2);
  if (COMP[bar % 2].includes(s)) chord.forEach((m, i) => osc(ctx, 'sine', hz(m), t + i * 0.006, 0.006, q * 0.9, 0.05, 2));
  if (s % 2 === 0) tick(ctx, t, 7800, 0.035, s % 4 === 2 ? 0.05 : 0.025);
  if ([0, 3, 6, 10, 12].includes(s) && bar % 4 !== 3) tick(ctx, t, 1900, 0.03, 0.09);
  if (mood === 'virus' && s % 4 === 0) osc(ctx, 'square', hz(root + 24), t, 0.004, 0.07, 0.035);
  if (s === 0) { // une phrase, puis une respiration
    if (rest > 0) { rest--; cell = []; } else { cell = CELLS[Math.floor(Math.random() * CELLS.length)]; if (Math.random() < 0.4) rest = 1 + Math.floor(Math.random() * 2); }
  }
  if (cell.includes(s)) {
    const near = tones.slice().sort((a, b) => Math.abs(a - last) - Math.abs(b - last)).filter(m => m !== last).slice(0, 3);
    last = near[Math.floor(Math.random() * near.length)];
    osc(ctx, 'sine', hz(last), t + Math.random() * 0.012, 0.005, q * 1.3, 0.11, 4);
  }
}
function loop() {
  const { ctx } = audio();
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.35) {
    const s16 = 15 / BPM[mood];
    play(ctx, next + (step % 2 ? s16 * 0.08 : 0), s16);
    next += s16; step = (step + 1) % 16; if (step === 0) bar++;
  }
}
export function startMusic() {
  if (timer) return;
  const { ctx, out } = audio(); if (!bus) build(ctx, out);
  bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(0.8, ctx.currentTime, 1.2);
  timer = setInterval(loop, 90);
}
export function stopMusic() {
  if (!timer) return;
  clearInterval(timer); timer = 0;
  const { ctx } = audio(); bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
}
export function setMood(m) { if (m !== mood) { mood = m; bar = 0; } }
