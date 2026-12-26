// Ce qui survit entre les parties : statistiques, déblocages, réglages, partie en cours.
import { EXTS } from '../core/extensions.js';
import { DECKS } from '../core/items.js';

const KEY = 'carte-mere:profil', RUN = 'carte-mere:partie';
const DEF = {
  v: 1, full: false, tuto: {}, daily: {}, nag: 0,
  stats: { parties: 0, victoires: 0, mains: 0, best: 0, bestType: null, paires: 0, pairesServies: 0, quintes: 0, couleurs: 0, flops: 0, virus: 0, disques: 0, disqueMax: 0, bsod: 0, niveauMax: 1, types: {} },
  set: { son: true, volume: 0.7, volMus: 0.5, vibre: true, rapide: false, tapis: 'vert', dos: 'bleu', tri: 'valeur' }
};
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible : la partie continue en mémoire */ } };

const raw = read(KEY, {});
export const P = { ...structuredClone(DEF), ...raw, stats: { ...DEF.stats, types: {}, ...raw.stats }, set: { ...DEF.set, ...raw.set } };
if (raw.set?.musique === false && raw.set.volMus == null) P.set.volMus = 0; // musique coupée avant la version 2.4
export const save = () => write(KEY, P);
export const saveRun = r => write(RUN, r);
export const loadRun = () => { const r = read(RUN, null); return r && r.v === 1 && DECKS[r.deckId] ? r : null; };

const met = u => !u || (P.stats[u.stat] || 0) >= u.n;
export const extUnlocked = id => met(EXTS[id].unlock);
export const pool = () => Object.keys(EXTS).filter(extUnlocked);
export const deckState = d => (d.full && !P.full ? 'complet' : met(d.unlock) ? 'ok' : 'bloque');

/** Ajoute aux statistiques et renvoie les extensions et jeux débloqués par ce changement. */
export function bump(changes) {
  const before = new Set(pool()), decks = Object.values(DECKS).filter(d => met(d.unlock)).map(d => d.id);
  for (const [k, v] of Object.entries(changes)) {
    if (k === 'niveauMax' || k === 'disqueMax' || k === 'best') { if (v > P.stats[k]) { P.stats[k] = v; if (k === 'best') P.stats.bestType = changes.bestType; } } else if (k !== 'bestType') P.stats[k] = (P.stats[k] || 0) + v;
  }
  save();
  return { exts: pool().filter(i => !before.has(i)), decks: Object.values(DECKS).filter(d => d.unlock && met(d.unlock) && !decks.includes(d.id)).map(d => d.id) };
}
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
