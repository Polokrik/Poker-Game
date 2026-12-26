// La musique : une ambiance par jeu, chargée au moment où on l'écoute. Tous les morceaux sont en CC0 (voir assets/music/SOURCES.md).
// Un seul lecteur sert à tout : les iPhone n'autorisent que celui qui a démarré pendant un geste.
import { audio, isArmed, onArm, onDuck } from './sfx.js';

export const TRACKS = {
  'chill-lofi': ['Chill Lofi Inspired', 'omfgdude'], jazz: ['Jazz', 'Spring Spring'], 'rainy-forest': ['Rainy Forest', 'TAD'], bartender: ['Bartender', 'TAD'],
  'cup-of-tea': ['A Cup of Tea', 'TAD'], cue: ['Cue', 'TAD'], 'morning-rain': ['Morning Rain', 'TAD'],
  'bossa-nova': ['Bossa Nova', 'Joth'], 'mocha-frapp': ['Mocha Frapp', 'Pro Sensory'], 'raspberry-jam': ['Raspberry Jam', 'congusbongus'], 'buy-something': ['Buy Something!', 'Cleyton Kauffman'], 'jazzy-battle': ['Jazzy Battle Theme', 'MintoDog']
};
const LISTS = { table: ['chill-lofi', 'jazz', 'rainy-forest', 'bartender'], solitaire: ['cup-of-tea', 'cue', 'morning-rain'], special: ['bossa-nova', 'mocha-frapp', 'raspberry-jam'], boutique: ['buy-something'], virus: ['jazzy-battle'] };
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

let want = null, now = null, vol = 0.5, el = null, gain = null, turn = 0, tries = 0, live = false; // live : le morceau demandé s'entend vraiment
const at = {}, urls = new Map(), eco = () => navigator.connection?.saveData === true;
const ramp = (v, s) => { const c = audio(), t = c.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(v, t + s); };
function build() {
  if (el) return;
  const c = audio(); el = new Audio(); gain = c.createGain(); gain.gain.value = 0;
  c.createMediaElementSource(el).connect(gain); gain.connect(c.destination);
  el.addEventListener('ended', () => { if (live) skip(1500); });
}
/** Le fichier entier, gardé en mémoire tant qu'il sert : il se lit aussi hors ligne une fois écouté. */
async function file(k) {
  if (!urls.has(k)) {
    const r = await fetch(new URL(`assets/music/${k}.mp3`, document.baseURI)); if (!r.ok) throw new Error(r.status);
    urls.set(k, URL.createObjectURL(await r.blob()));
    if (urls.size > 3) { const old = urls.keys().next().value; URL.revokeObjectURL(urls.get(old)); urls.delete(old); }
  }
  return urls.get(k);
}
const spot = m => at[m] ||= [0, 0];
async function start(mood) {
  const me = ++turn; now = mood; live = false; const [i, t] = spot(mood), k = LISTS[mood][i];
  try {
    const u = await file(k); if (me !== turn) return;
    el.src = u; el.currentTime = t; await el.play(); if (me !== turn) return;
    tries = 0; live = true; ramp(vol, 1.4);
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: TRACKS[k][0], artist: TRACKS[k][1] });
  } catch {
    if (me !== turn) return;
    now = null; if (++tries < 4) { at[mood] = [(i + 1) % LISTS[mood].length, 0]; setTimeout(sync, 400 * tries); } // hors ligne, ou lecture refusée avant un vrai geste
  }
}
/** Accorde ce qu'on entend à ce qui est demandé. */
function sync() {
  if (!isArmed()) return;
  const goal = vol > 0 && !document.hidden && !eco() ? want : null;
  if (goal === now) { if (live) ramp(vol, 0.2); return; }
  build(); const me = ++turn;
  if (!now) return void start(goal);
  if (live) at[now][1] = el.currentTime;
  now = null; live = false; ramp(0, 0.45);
  setTimeout(() => { if (me !== turn) return; el.pause(); if (goal) start(goal); }, 480);
}
/** L'ambiance voulue : 'table', 'solitaire', 'special', 'boutique', 'virus', ou null pour le silence. */
export function music(mood) { if (want !== mood) { want = mood; tries = 0; sync(); } }
export function setMusic(v) { vol = v; tries = 0; sync(); }
/** Morceau suivant, après un court silence si celui-ci vient de finir. */
export function skip(ms = 0) {
  if (!now) return;
  const m = now, me = ++turn; live = false; at[m] = [(spot(m)[0] + 1) % LISTS[m].length, 0]; if (!ms) ramp(0, 0.2);
  setTimeout(() => { if (me === turn) start(m); }, ms || 220);
}
export const playing = () => { const m = now || want; return m && vol > 0 ? TRACKS[LISTS[m][spot(m)[0]]] : null; };
onArm(() => { try { build(); el.src = SILENCE; el.play().catch(() => {}); sync(); } catch { /* audio indisponible */ } });
onDuck(s => { if (!live) return; const t = audio().currentTime, g = gain.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(vol * 0.3, t + 0.06); g.setValueAtTime(vol * 0.3, t + s); g.linearRampToValueAtTime(vol, t + s + 0.9); });
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', sync);
