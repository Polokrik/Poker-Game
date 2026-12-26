// Refait assets/sons.mp3, src/ui/sprites.js et assets/music/ à partir des originaux (demande ffmpeg).
// Usage : node scripts/sons.mjs <dossier> [effets] ; « effets » laisse les musiques telles quelles ; le dossier contient cartes/, jingles/ et ui/ (paquets de Kenney) et mus/ (musiques), voir assets/music/SOURCES.md.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const src = process.argv[2], SR = 44100;
const n = (dir, name, list) => list.map(i => `${dir}/${name}${i}.ogg`), K = 'cartes/Audio', J = 'jingles/OGG/jingles_';
/** Chaque son a plusieurs prises : [fichiers, crête, durée maximale]. */
const SONS = {
  glisse: [n(K, 'card-slide-', [1, 2, 3, 5, 6, 7]), 0.6], pose: [n(K, 'card-place-', [1, 2, 3, 4]), 0.6], pousse: [n(K, 'card-shove-', [1, 2, 4]), 0.55], eventail: [n(K, 'card-fan-', [1]), 0.5], melange: [n(K, 'card-shuffle', ['']), 0.5, 1.5],
  jeton: [n(K, 'chip-lay-', [1, 2, 3]), 0.6], pile: [n(K, 'chips-stack-', [1, 2, 3, 4, 5, 6]), 0.6], tas: [n(K, 'chips-handle-', [1, 2, 4, 5, 6]), 0.6], choc: [n(K, 'chips-collide-', [1, 2, 3, 4]), 0.6],
  touche: [['ui/click1.wav', 'ui/click2.wav'], 0.4],
  saxgagne: [[`${J}SAX/jingles_SAX10.ogg`, `${J}SAX/jingles_SAX15.ogg`], 0.5], saxperd: [[`${J}SAX/jingles_SAX11.ogg`], 0.4], saxrate: [[`${J}SAX/jingles_SAX07.ogg`], 0.5], cordes: [[`${J}PIZZA/jingles_PIZZA10.ogg`], 0.5]
};
const read = f => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(src, f), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
/** Retire le silence du début (le son doit partir au moment du geste) et de la fin, puis règle la crête. */
function trim(x, peak, max = 9) {
  const top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), lim = top * 0.012; let a = 0, b = x.length;
  while (a < b && Math.abs(x[a]) < lim * 4) a++; while (b > a && Math.abs(x[b - 1]) < lim) b--;
  const y = x.slice(Math.max(0, a - 40), Math.min(b + 400, a + max * SR)), out = Math.min(y.length, Math.round(max < 9 ? 0.35 * SR : 0.012 * SR));
  return y.map((v, i) => v * peak / top * Math.min(1, (y.length - i) / out));
}
// un clac de repère au début : le MP3 décale tout de quelques dizaines de millisecondes, différemment selon les navigateurs
const REPERE = 0.1, parts = [], map = {}; let at = 0.5;
for (const [k, [files, peak, max]] of Object.entries(SONS)) map[k] = files.map(f => { const y = trim(read(f), peak, max), s = at; parts.push([s, y]); at += y.length / SR + 0.08; return [+s.toFixed(4), +(y.length / SR).toFixed(3)]; });
const all = new Float32Array(Math.ceil((at + 0.1) * SR)); for (let i = 0; i < 60; i++) all[Math.round(REPERE * SR) + i] = i % 2 ? -0.95 : 0.95;
for (const [s, y] of parts) all.set(y, Math.round(s * SR));
const raw = path.join(tmpdir(), 'sons.f32'); writeFileSync(raw, Buffer.from(all.buffer));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', raw, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', 'assets/sons.mp3']); unlinkSync(raw);
writeFileSync('src/ui/sprites.js', `// Écrit par scripts/sons.mjs : où se trouve chaque prise dans assets/sons.mp3, en secondes [début, durée].\nexport const REPERE = ${REPERE};\nexport const SPRITES = {\n${Object.entries(map).map(([k, v]) => `  ${k}: ${JSON.stringify(v).replace(/,/g, ', ')}`).join(',\n')}\n};\n`);

/** Les musiques : même volume perçu pour toutes, début et fin adoucis. */
const MUS = { 'chill-lofi': 'chill-lofi-inspired.ogg', jazz: 'jazz-1.ogg', 'rainy-forest': 'lofi-compilation-04.mp3', bartender: 'lofi-compilation-02.mp3', 'cup-of-tea': 'lofi-compilation-00.mp3', cue: 'lofi-compilation-01.mp3', 'morning-rain': 'lofi-compilation-08.mp3', 'bossa-nova': 'bossa-nova.mp3', 'mocha-frapp': 'mocha-frapp.mp3', 'raspberry-jam': 'raspberry-jam.ogg', 'buy-something': 'shop-theme.mp3', 'jazzy-battle': 'jazzy-battle-theme.ogg' };
mkdirSync('assets/music', { recursive: true });
if (process.argv[3] !== 'effets') for (const [k, f] of Object.entries(MUS)) {
  const p = path.join(src, 'mus', f), r = spawnSync('ffmpeg', ['-hide_banner', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const I = +[...r.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()[1], [, h, m, s] = r.match(/Duration: (\d+):(\d+):([\d.]+)/), d = h * 3600 + m * 60 + +s;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', p, '-vn', '-map_metadata', '-1', '-af', `volume=${(-20 - I).toFixed(2)}dB,alimiter=limit=0.84:level=false,afade=t=in:d=0.15,afade=t=out:st=${(d - 3).toFixed(2)}:d=3`, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '80k', '-joint_stereo', '1', `assets/music/${k}.mp3`]);
}
const size = readdirSync('assets/music').reduce((a, f) => a + statSync('assets/music/' + f).size, 0);
console.log(`sons.mp3 : ${(statSync('assets/sons.mp3').size / 1024).toFixed(0)} Ko, ${at.toFixed(1)} s ; musiques : ${(size / 1e6).toFixed(1)} Mo`);
