// Tout ce qui n'est pas une extension : fichiers, utilitaires, matériel, jeux, virus, disques.
import { HANDS, SUIT, isFace } from './cards.js';

// Extension de fichier posée sur une carte à jouer
export const FILES = {
  zip: { nom: '.ZIP', desc: '+40 points quand elle compte' },
  exe: { nom: '.EXE', desc: '+6 mult quand elle compte' },
  tmp: { nom: '.TMP', desc: '×2 quand elle compte, puis la carte est supprimée' },
  gif: { nom: '.GIF', desc: 'Vaut toutes les couleurs à la fois' },
  dat: { nom: '.DAT', desc: '+2 Ko quand elle compte' }
};

const convert = (x, nom, icon) => ({ nom, icon, n: 2, desc: `Jusqu’à 2 cartes deviennent ${FILES[x].nom} (${FILES[x].desc.toLowerCase()})`, apply: (run, cs) => cs.forEach(c => { c.x = x; }) });
const paint = s => ({ nom: `Pinceau ${SUIT[s].nom}`, icon: 'applications-graphics', n: 3, desc: `Jusqu’à 3 cartes deviennent des ${SUIT[s].pl}`, apply: (run, cs) => cs.forEach(c => { c.s = s; }) });

// n : nombre maximum de cartes ciblées (0 = effet immédiat)
export const UTILS = {
  compresser: convert('zip', 'Compresser', 'package-x-generic'),
  compiler:   convert('exe', 'Compiler', 'application-x-executable'),
  temporaire: convert('tmp', 'Fichier temporaire', 'text-x-generic-template'),
  animer:     convert('gif', 'Animer', 'image-x-generic'),
  donnees:    convert('dat', 'Base de données', 'x-office-address-book'),
  peindre_s: paint('s'), peindre_h: paint('h'), peindre_d: paint('d'), peindre_c: paint('c'),
  incrementer:{ nom: 'Incrémenter', icon: 'go-up', n: 3, desc: 'Jusqu’à 3 cartes gagnent un rang (un as devient un deux)', apply: (run, cs) => cs.forEach(c => { c.r = (c.r + 1) % 13; }) },
  supprimer:  { nom: 'Supprimer', icon: 'edit-delete', n: 3, desc: 'Efface jusqu’à 3 cartes de votre jeu', apply: (run, cs) => { const ids = new Set(cs.map(c => c.id)); run.deck = run.deck.filter(c => !ids.has(c.id)); } },
  copier:     { nom: 'Copier-coller', icon: 'edit-copy', n: 1, desc: 'Ajoute une copie d’une carte à votre jeu', apply: (run, cs) => cs.forEach(c => run.deck.push({ ...c, id: ++run.uid })) },
  remplacer:  { nom: 'Rechercher-remplacer', icon: 'edit-find-replace', n: 2, exact: true, desc: 'La première carte choisie devient une copie de la seconde', apply: (run, [a, b]) => { a.r = b.r; a.s = b.s; a.x = b.x; } },
  bulle:      { nom: 'Bulle Internet', icon: 'go-top', n: 0, desc: 'Double vos Ko (+15 au plus)', apply: run => { run.ko += Math.min(15, Math.max(0, run.ko)); } }
};
for (const [id, u] of Object.entries(UTILS)) u.id = id;

export const HARDWARE = {
  slot:    { nom: 'Port d’extension', icon: 'emblem-system', desc: '+1 emplacement d’extension', apply: r => { r.slots++; } },
  cpu:     { nom: 'Processeur', icon: 'computer', desc: '+1 main par niveau', apply: r => { r.base.hands++; } },
  radiateur:{ nom: 'Radiateur', icon: 'view-refresh', desc: '+1 défausse par niveau', apply: r => { r.base.discards++; } },
  ecran:   { nom: 'Écran 19 pouces', icon: 'video-display', desc: '+1 carte en main', apply: r => { r.base.hole++; } },
  fibre:   { nom: 'Fibre', icon: 'network-transmit', desc: 'Abattre au flop : +0,5 au multiplicateur de vitesse', apply: r => { r.speed[0] += 0.5; } },
  adsl:    { nom: 'ADSL', icon: 'network-receive', desc: 'Abattre à la turn : +0,5 au multiplicateur de vitesse', apply: r => { r.speed[1] += 0.5; } },
  fidelite:{ nom: 'Carte de fidélité', icon: 'contact-new', desc: 'Tout est 25 % moins cher', apply: r => { r.promo = 0.75; } },
  cache:   { nom: 'Mémoire cache', icon: 'media-flash', desc: 'Les intérêts montent jusqu’à 10 Ko au lieu de 5', apply: r => { r.cap = 10; } }
};
for (const [id, h] of Object.entries(HARDWARE)) h.id = id;

export const PACKS = {
  pilotes: { nom: 'pilotes.zip', desc: '1 extension parmi 3', prix: 6, poids: 2 },
  maj:     { nom: 'mises_a_jour.zip', desc: '1 mise à jour parmi 3', prix: 4, poids: 4 },
  outils:  { nom: 'utilitaires.zip', desc: '1 utilitaire parmi 3', prix: 4, poids: 4 },
  cartes:  { nom: 'cartes.zip', desc: '1 carte modifiée parmi 3, à ajouter au jeu', prix: 4, poids: 3 }
};
for (const [id, p] of Object.entries(PACKS)) p.id = id;

export const DECKS = {
  standard: { nom: 'Standard', desc: '52 cartes. Le jeu de tout le monde.', dos: 'bleu' },
  belote:   { nom: 'Belote', desc: '32 cartes, du 7 à l’as. Les paires pleuvent, les couleurs se font rares.', dos: 'rouge', keep: c => c.r >= 5, unlock: { stat: 'disqueMax', n: 3, txt: 'Atteindre le disque F:' } },
  bicolore: { nom: 'Bicolore', desc: 'Que des piques et des cœurs, en double.', dos: 'noir', map: c => ({ ...c, s: c.s === 'c' ? 's' : c.s === 'd' ? 'h' : c.s }), full: true },
  anonyme:  { nom: 'Sans visage', desc: '40 cartes, aucune tête, et une défausse de plus.', dos: 'gris', keep: c => !isFace(c), setup: r => { r.base.discards++; }, full: true },
  turbo:    { nom: 'Turbo', desc: 'Flop ×3, turn ×1,5, river ×0,5. Pour ceux qui n’attendent pas.', dos: 'orange', setup: r => { r.speed = [3, 1.5, 0.5]; }, full: true },
  occasion: { nom: 'PC d’occasion', desc: 'Commence avec 2 extensions, mais un emplacement de moins.', dos: 'beige', setup: r => { r.slots--; r.startExts = 2; }, full: true }
};
for (const [id, d] of Object.entries(DECKS)) d.id = id;

export const DIFFS = [
  { nom: 'Normal', desc: 'La partie d’origine.', k: 1, g: 1 },
  { nom: 'Expert', desc: 'Les objectifs grimpent plus vite.', k: 1.15, g: 1.07, full: true },
  { nom: 'Surchauffe', desc: 'Expert, avec une défausse de moins.', k: 1.15, g: 1.07, full: true, setup: r => { r.base.discards--; } }
];

export const DISKS = ['C:', 'D:', 'E:', 'F:', 'G:', 'H:', 'I:', 'J:'];
export const diskName = i => (i < 8 ? DISKS[i] : i < 24 ? String.fromCharCode(67 + i) + ':' : `Z${i}:`);
export const LEVELS = [
  { id: 'fichier', nom: 'Fichier', k: 1, gain: 3 },
  { id: 'dossier', nom: 'Dossier', k: 1.5, gain: 4 },
  { id: 'virus', nom: 'Virus', k: 2, gain: 5 }
];

// min : premier disque où le virus peut apparaître. Les virus « final » gardent le disque J:.
export const VIRUSES = {
  monochrome: { nom: 'monochrome.vbs', suit: true, desc: v => `Les ${SUIT[v.suit].pl} sont infectés : ils ne rapportent rien`, bad: (c, v) => c.s === v.suit && c.x !== 'gif' },
  latence:   { nom: 'latence.exe', desc: () => 'Abattre tôt ne rapporte plus rien : tout compte ×1', speed: () => [1, 1, 1], k: 0.6 },
  gel:       { nom: 'ecran_fige.scr', desc: () => 'Aucune défausse', start: r => { r.discards = 0; } },
  troyen:    { nom: 'cheval_de_troie.exe', desc: () => 'Une carte de moins en main', hole: -1 },
  cache:     { nom: 'cache_sale.tmp', desc: () => 'Une carte du flop reste cachée jusqu’à l’abattage', hide: true },
  doublon:   { nom: 'doublon.bat', min: 1, desc: () => 'Un type de main déjà abattu dans ce niveau ne rapporte rien', zero: (type, r) => r.usedTypes.includes(type) },
  rancon:    { nom: 'rancongiciel.exe', min: 1, desc: () => 'Chaque main abattue coûte 2 Ko', ko: -2 },
  figures:   { nom: 'anonymizer.dll', min: 1, desc: () => 'Les têtes sont infectées : elles ne rapportent rien', bad: c => isFace(c) },
  court:     { nom: 'court_circuit.sys', min: 2, desc: () => 'Une main de moins', start: r => { r.hands--; } },
  ver:       { nom: 'ver_solitaire.exe', min: 2, desc: () => 'Une extension au hasard est débranchée à chaque main', worm: true },
  zeroday:   { nom: 'zero_day.exe', final: true, desc: () => 'Objectif bien plus élevé', k: 1.5 },
  rootkit:   { nom: 'rootkit.sys', final: true, desc: () => 'Vos types de main retombent à la moitié de leur niveau', halve: true },
  boucle:    { nom: 'boucle_infinie.exe', final: true, desc: () => 'Aucune défausse et une main de moins', start: r => { r.discards = 0; r.hands--; }, k: 0.9 }
};
for (const [id, v] of Object.entries(VIRUSES)) v.id = id;

export const handLevel = (run, id) => {
  const h = HANDS.find(x => x.id === id);
  let l = run.lv[id];
  if (run.phase === 'play' && run.virusOn && VIRUSES[run.virus.id].halve) l = Math.max(1, Math.ceil(l / 2));
  return { pts: h.pts + h.lp * (l - 1), mult: h.mult + h.lm * (l - 1), lvl: l };
};
