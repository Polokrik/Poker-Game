// Tout ce qui n'est pas une extension : fichiers, utilitaires, matériel, jeux, virus, disques.
import { tr } from '../lang.js';
import { HANDS, SUIT, isFace } from './cards.js';

// Extension de fichier posée sur une carte à jouer
export const FILES = {
  zip: { nom: '.ZIP', desc: tr('+40 points when it scores', '+40 points quand elle compte') },
  exe: { nom: '.EXE', desc: tr('+6 mult when it scores', '+6 mult quand elle compte') },
  tmp: { nom: '.TMP', desc: tr('×2 when it scores, then the card is deleted', '×2 quand elle compte, puis la carte est supprimée') },
  gif: { nom: '.GIF', desc: tr('Counts as every suit at once', 'Vaut toutes les couleurs à la fois') },
  dat: { nom: '.DAT', desc: tr('+2 KB when it scores', '+2 Ko quand elle compte') }
};

const convert = (x, nom, icon) => ({ nom, icon, n: 2, desc: tr(`Up to 2 cards become ${FILES[x].nom} (${FILES[x].desc.replace(/^C/, 'c')})`, `Jusqu’à 2 cartes deviennent ${FILES[x].nom} (${FILES[x].desc.toLowerCase()})`), apply: (run, cs) => cs.forEach(c => { c.x = x; }) });
const paint = s => ({ nom: tr(`Paint ${SUIT[s].pl}`, `Pinceau ${SUIT[s].nom}`), icon: 'applications-graphics', n: 3, desc: tr(`Up to 3 cards become ${SUIT[s].pl}`, `Jusqu’à 3 cartes deviennent des ${SUIT[s].pl}`), apply: (run, cs) => cs.forEach(c => { c.s = s; }) });

// n : nombre maximum de cartes ciblées (0 = effet immédiat)
export const UTILS = {
  compresser: convert('zip', tr('Compress', 'Compresser'), 'package-x-generic'),
  compiler:   convert('exe', tr('Compile', 'Compiler'), 'application-x-executable'),
  temporaire: convert('tmp', tr('Temporary file', 'Fichier temporaire'), 'text-x-generic-template'),
  animer:     convert('gif', tr('Animate', 'Animer'), 'image-x-generic'),
  donnees:    convert('dat', tr('Database', 'Base de données'), 'x-office-address-book'),
  peindre_s: paint('s'), peindre_h: paint('h'), peindre_d: paint('d'), peindre_c: paint('c'),
  incrementer:{ nom: tr('Increment', 'Incrémenter'), icon: 'go-up', n: 3, desc: tr('Up to 3 cards go up one rank (an ace becomes a two)', 'Jusqu’à 3 cartes gagnent un rang (un as devient un deux)'), apply: (run, cs) => cs.forEach(c => { c.r = (c.r + 1) % 13; }) },
  supprimer:  { nom: tr('Delete', 'Supprimer'), icon: 'edit-delete', n: 3, desc: tr('Removes up to 3 cards from your deck', 'Efface jusqu’à 3 cartes de votre jeu'), apply: (run, cs) => { const ids = new Set(cs.map(c => c.id)); run.deck = run.deck.filter(c => !ids.has(c.id)); } },
  copier:     { nom: tr('Copy and paste', 'Copier-coller'), icon: 'edit-copy', n: 1, desc: tr('Adds a copy of a card to your deck', 'Ajoute une copie d’une carte à votre jeu'), apply: (run, cs) => cs.forEach(c => run.deck.push({ ...c, id: ++run.uid })) },
  remplacer:  { nom: tr('Find and replace', 'Rechercher-remplacer'), icon: 'edit-find-replace', n: 2, exact: true, desc: tr('The first card you pick becomes a copy of the second', 'La première carte choisie devient une copie de la seconde'), apply: (run, [a, b]) => { a.r = b.r; a.s = b.s; a.x = b.x; } },
  bulle:      { nom: tr('Dot-com bubble', 'Bulle Internet'), icon: 'go-top', n: 0, desc: tr('Doubles your KB (+15 at most)', 'Double vos Ko (+15 au plus)'), apply: run => { run.ko += Math.min(15, Math.max(0, run.ko)); } }
};
for (const [id, u] of Object.entries(UTILS)) u.id = id;

export const HARDWARE = {
  slot:    { nom: tr('Expansion port', 'Port d’extension'), icon: 'emblem-system', desc: tr('+1 add-on slot', '+1 emplacement d’extension'), apply: r => { r.slots++; } },
  cpu:     { nom: tr('Processor', 'Processeur'), icon: 'computer', desc: tr('+1 hand per level', '+1 main par niveau'), apply: r => { r.base.hands++; } },
  radiateur:{ nom: tr('Heat sink', 'Radiateur'), icon: 'view-refresh', desc: tr('+1 discard per level', '+1 défausse par niveau'), apply: r => { r.base.discards++; } },
  ecran:   { nom: tr('19-inch monitor', 'Écran 19 pouces'), icon: 'video-display', desc: tr('+1 card in hand', '+1 carte en main'), apply: r => { r.base.hole++; } },
  fibre:   { nom: tr('Fiber', 'Fibre'), icon: 'network-transmit', desc: tr('Playing on the flop: +0.5 to the speed multiplier', 'Abattre au flop : +0,5 au multiplicateur de vitesse'), apply: r => { r.speed[0] += 0.5; } },
  adsl:    { nom: tr('DSL', 'ADSL'), icon: 'network-receive', desc: tr('Playing on the turn: +0.5 to the speed multiplier', 'Abattre à la turn : +0,5 au multiplicateur de vitesse'), apply: r => { r.speed[1] += 0.5; } },
  fidelite:{ nom: tr('Loyalty card', 'Carte de fidélité'), icon: 'contact-new', desc: tr('Everything is 25% cheaper', 'Tout est 25 % moins cher'), apply: r => { r.promo = 0.75; } },
  cache:   { nom: tr('Cache memory', 'Mémoire cache'), icon: 'media-flash', desc: tr('Interest goes up to 10 KB instead of 5', 'Les intérêts montent jusqu’à 10 Ko au lieu de 5'), apply: r => { r.cap = 10; } }
};
for (const [id, h] of Object.entries(HARDWARE)) h.id = id;

export const PACKS = {
  pilotes: { nom: tr('drivers.zip', 'pilotes.zip'), desc: tr('Pick 1 of 3 add-ons', '1 extension parmi 3'), prix: 6, poids: 2 },
  maj:     { nom: tr('updates.zip', 'mises_a_jour.zip'), desc: tr('Pick 1 of 3 upgrades', '1 mise à jour parmi 3'), prix: 4, poids: 4 },
  outils:  { nom: tr('utilities.zip', 'utilitaires.zip'), desc: tr('Pick 1 of 3 utilities', '1 utilitaire parmi 3'), prix: 4, poids: 4 },
  cartes:  { nom: tr('cards.zip', 'cartes.zip'), desc: tr('Pick 1 of 3 modified cards to add to your deck', '1 carte modifiée parmi 3, à ajouter au jeu'), prix: 4, poids: 3 }
};
for (const [id, p] of Object.entries(PACKS)) p.id = id;

export const DECKS = {
  standard: { nom: 'Standard', desc: tr('52 cards. The deck everyone knows.', '52 cartes. Le jeu de tout le monde.'), dos: 'bleu' },
  belote:   { nom: tr('Piquet', 'Belote'), desc: tr('32 cards, from 7 to ace. Pairs everywhere, flushes are scarce.', '32 cartes, du 7 à l’as. Les paires pleuvent, les couleurs se font rares.'), dos: 'rouge', keep: c => c.r >= 5, unlock: { stat: 'disqueMax', n: 3, txt: tr('Reach drive F:', 'Atteindre le disque F:') } },
  bicolore: { nom: tr('Two-tone', 'Bicolore'), desc: tr('Only spades and hearts, two of each.', 'Que des piques et des cœurs, en double.'), dos: 'noir', map: c => ({ ...c, s: c.s === 'c' ? 's' : c.s === 'd' ? 'h' : c.s }), full: true },
  anonyme:  { nom: tr('Faceless', 'Sans visage'), desc: tr('40 cards, no face cards, and one extra discard.', '40 cartes, aucune tête, et une défausse de plus.'), dos: 'gris', keep: c => !isFace(c), setup: r => { r.base.discards++; }, full: true },
  turbo:    { nom: 'Turbo', desc: tr('Flop ×3, turn ×1.5, river ×0.5. For people who do not wait.', 'Flop ×3, turn ×1,5, river ×0,5. Pour ceux qui n’attendent pas.'), dos: 'orange', setup: r => { r.speed = [3, 1.5, 0.5]; }, full: true },
  occasion: { nom: tr('Used PC', 'PC d’occasion'), desc: tr('Starts with 2 add-ons, but one slot fewer.', 'Commence avec 2 extensions, mais un emplacement de moins.'), dos: 'beige', setup: r => { r.slots--; r.startExts = 2; }, full: true }
};
for (const [id, d] of Object.entries(DECKS)) d.id = id;

export const DIFFS = [
  { nom: 'Normal', desc: tr('The original run.', 'La partie d’origine.'), k: 1, g: 1 },
  { nom: 'Expert', desc: tr('Targets climb faster.', 'Les objectifs grimpent plus vite.'), k: 1.15, g: 1.07, full: true },
  { nom: tr('Overheat', 'Surchauffe'), desc: tr('Expert, with one discard fewer.', 'Expert, avec une défausse de moins.'), k: 1.15, g: 1.07, full: true, setup: r => { r.base.discards--; } }
];

export const DISKS = ['C:', 'D:', 'E:', 'F:', 'G:', 'H:', 'I:', 'J:'];
export const diskName = i => (i < 8 ? DISKS[i] : i < 24 ? String.fromCharCode(67 + i) + ':' : `Z${i}:`);
export const LEVELS = [
  { id: 'fichier', nom: tr('File', 'Fichier'), k: 1, gain: 3 },
  { id: 'dossier', nom: tr('Folder', 'Dossier'), k: 1.5, gain: 4 },
  { id: 'virus', nom: 'Virus', k: 2, gain: 5 }
];

// min : premier disque où le virus peut apparaître. Les virus « final » gardent le disque J:.
export const VIRUSES = {
  monochrome: { nom: 'monochrome.vbs', suit: true, desc: v => tr(`${SUIT[v.suit].pl.replace(/^./, c => c.toUpperCase())} are infected: they score nothing`, `Les ${SUIT[v.suit].pl} sont infectés : ils ne rapportent rien`), bad: (c, v) => c.s === v.suit && c.x !== 'gif' },
  latence:   { nom: tr('latency.exe', 'latence.exe'), desc: () => tr('Playing early no longer pays: everything counts ×1', 'Abattre tôt ne rapporte plus rien : tout compte ×1'), speed: () => [1, 1, 1], k: 0.6 },
  gel:       { nom: tr('frozen_screen.scr', 'ecran_fige.scr'), desc: () => tr('No discards', 'Aucune défausse'), start: r => { r.discards = 0; } },
  troyen:    { nom: tr('trojan_horse.exe', 'cheval_de_troie.exe'), desc: () => tr('One card fewer in hand', 'Une carte de moins en main'), hole: -1 },
  cache:     { nom: tr('dirty_cache.tmp', 'cache_sale.tmp'), desc: () => tr('One flop card stays hidden until you play', 'Une carte du flop reste cachée jusqu’à l’abattage'), hide: true },
  doublon:   { nom: tr('duplicate.bat', 'doublon.bat'), min: 1, desc: () => tr('A hand type already played this level scores nothing', 'Un type de main déjà abattu dans ce niveau ne rapporte rien'), zero: (type, r) => r.usedTypes.includes(type) },
  rancon:    { nom: tr('ransomware.exe', 'rancongiciel.exe'), min: 1, desc: () => tr('Every hand played costs 2 KB', 'Chaque main abattue coûte 2 Ko'), ko: -2 },
  figures:   { nom: 'anonymizer.dll', min: 1, desc: () => tr('Face cards are infected: they score nothing', 'Les têtes sont infectées : elles ne rapportent rien'), bad: c => isFace(c) },
  court:     { nom: tr('short_circuit.sys', 'court_circuit.sys'), min: 2, desc: () => tr('One hand fewer', 'Une main de moins'), start: r => { r.hands--; } },
  ver:       { nom: tr('tapeworm.exe', 'ver_solitaire.exe'), min: 2, desc: () => tr('A random add-on is unplugged with every hand', 'Une extension au hasard est débranchée à chaque main'), worm: true },
  zeroday:   { nom: 'zero_day.exe', final: true, desc: () => tr('Much higher target', 'Objectif bien plus élevé'), k: 1.5 },
  rootkit:   { nom: 'rootkit.sys', final: true, desc: () => tr('Your hand types drop to half their level', 'Vos types de main retombent à la moitié de leur niveau'), halve: true },
  boucle:    { nom: tr('infinite_loop.exe', 'boucle_infinie.exe'), final: true, desc: () => tr('No discards and one hand fewer', 'Aucune défausse et une main de moins'), start: r => { r.discards = 0; r.hands--; }, k: 0.9 }
};
for (const [id, v] of Object.entries(VIRUSES)) v.id = id;

export const handLevel = (run, id) => {
  const h = HANDS.find(x => x.id === id);
  let l = run.lv[id];
  if (run.phase === 'play' && run.virusOn && VIRUSES[run.virus.id].halve) l = Math.max(1, Math.ceil(l / 2));
  return { pts: h.pts + h.lp * (l - 1), mult: h.mult + h.lm * (l - 1), lvl: l };
};
