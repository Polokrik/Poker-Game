// Extensions : les cartes qu'on enfiche sur la carte mère. Données + effets, sans état global.
//   card(c, x, e)  → effet quand une carte compte        hand(x, e) → effet sur la main entière
//   again(c, x, e) → nombre de recomptages d'une carte   after(x, e, run) → compteurs, après l'abattage
//   end(run, e)    → Ko gagnés en fin de niveau          mods → bonus permanents tant qu'elle est enfichée
// Un effet renvoie { pts, mult, x, ko }. x.exp vaut true quand on calcule une espérance (conseil, aperçu) :
// les effets aléatoires renvoient alors leur moyenne.
import { dot, tr } from '../lang.js';
import { contains, isFace } from './cards.js';

const suit = (s, nom, icon, carte) => ({
  nom: carte, icon, rar: 0, prix: 5, desc: () => tr(`+4 mult per scoring ${nom}`, `+4 mult par ${nom} qui compte`),
  card: c => (c.s === s || c.x === 'gif' ? { mult: 4 } : null)
});

export const EXTS = {
  souris:    { nom: tr('Ball mouse', 'Souris à boule'), icon: 'input-mouse', rar: 0, prix: 3, desc: () => '+5 mult', hand: () => ({ mult: 5 }) },
  clavier:   { nom: tr('Keyboard', 'Clavier'), icon: 'input-keyboard', rar: 0, prix: 3, desc: () => '+40 points', hand: () => ({ pts: 40 }) },
  son:       suit('h', tr('heart', 'cœur'), 'audio-card', tr('Sound card', 'Carte son')),
  reseau:    suit('c', tr('club', 'trèfle'), 'network-wired', tr('Network card', 'Carte réseau')),
  graphique: suit('d', tr('diamond', 'carreau'), 'video-display', tr('Graphics card', 'Carte graphique')),
  memoire:   suit('s', tr('spade', 'pique'), 'media-flash', tr('Memory card', 'Carte mémoire')),
  modem:     { nom: tr('56k modem', 'Modem 56k'), icon: 'network-offline', rar: 0, prix: 4, desc: () => tr('+20 mult if you play on the river', '+20 mult si vous abattez à la river'), hand: x => (x.street === 2 ? { mult: 20 } : null) },
  debit:     { nom: tr('Broadband', 'Haut débit'), icon: 'network-transmit-receive', rar: 0, prix: 5, desc: () => tr('+60 points if you play on the flop', '+60 points si vous abattez au flop'), hand: x => (x.street === 0 ? { pts: 60 } : null) },
  calculette:{ nom: tr('Calculator', 'Calculatrice'), icon: 'accessories-calculator', rar: 0, prix: 4, desc: () => tr('+8 mult if the hand contains a pair', '+8 mult si la main contient une paire'), hand: x => (contains(x.type, 'paire') ? { mult: 8 } : null) },
  tableur:   { nom: tr('Spreadsheet', 'Tableur'), icon: 'x-office-spreadsheet', rar: 0, prix: 4, desc: () => tr('+80 points if the hand contains two pair', '+80 points si la main contient deux paires'), hand: x => (contains(x.type, 'double') ? { pts: 80 } : null) },
  message:   { nom: tr('Email', 'Messagerie'), icon: 'internet-mail', rar: 0, prix: 4, desc: () => tr('+3 KB when you play just a high card', '+3 Ko quand vous abattez une simple carte haute'), hand: x => (x.type === 'haute' ? { ko: 3 } : null) },
  corbeille: { nom: tr('Recycle bin', 'Corbeille'), icon: 'user-trash-full', rar: 0, prix: 5, desc: e => tr(`+2 mult per card discarded this level`, `+2 mult par carte défaussée pendant ce niveau`), hand: x => (x.run.tossed ? { mult: 2 * x.run.tossed } : null) },
  blocnotes: { nom: tr('Notepad', 'Bloc-notes'), icon: 'accessories-text-editor', rar: 0, prix: 5, desc: () => tr('+4 mult per discard left', '+4 mult par défausse restante'), hand: x => (x.run.discards ? { mult: 4 * x.run.discards } : null) },
  disquette: { nom: tr('Floppy disk', 'Disquette'), icon: 'media-floppy', rar: 0, prix: 4, desc: () => tr('Scoring 2s, 3s, 4s and 5s: +10 points and +2 mult', 'Les 2, 3, 4 et 5 qui comptent : +10 points et +2 mult'), card: c => (c.r <= 3 ? { pts: 10, mult: 2 } : null) },
  imprimante:{ nom: tr('Printer', 'Imprimante'), icon: 'printer', rar: 1, prix: 6, desc: () => tr('+1 KB per scoring face card (J, Q, K)', '+1 Ko par tête (J, Q, K) qui compte'), card: c => (isFace(c) ? { ko: 1 } : null) },
  cdrom:     { nom: tr('CD drive', 'Lecteur CD'), icon: 'media-optical', rar: 0, prix: 4, desc: () => tr('Scoring aces: +20 points and +4 mult', 'Les as qui comptent : +20 points et +4 mult'), card: c => (c.r === 12 ? { pts: 20, mult: 4 } : null) },
  veille:    { nom: tr('Screensaver', 'Écran de veille'), icon: 'preferences-desktop-screensaver', rar: 0, prix: 5, desc: () => tr('+3 KB at the end of each level', '+3 Ko à la fin de chaque niveau'), end: () => 3 },
  meteo:     { nom: tr('Weather', 'Météo'), icon: 'weather-storm', rar: 0, prix: 4, desc: () => tr('Between +0 and +24 mult, at random', 'Entre +0 et +24 mult, au hasard'), hand: x => ({ mult: x.exp ? 12 : x.int(25) }) },
  calendrier:{ nom: tr('Calendar', 'Calendrier'), icon: 'office-calendar', rar: 0, prix: 5, desc: e => tr('+15 points per drive reached', '+15 points par disque atteint'), hand: x => ({ pts: 15 * (x.run.disk + 1) }) },
  webcam:    { nom: 'Webcam', icon: 'camera-photo', rar: 0, prix: 4, desc: () => tr('+30 points per scoring face card (J, Q, K)', '+30 points par tête (J, Q, K) qui compte'), card: c => (isFace(c) ? { pts: 30 } : null) },
  pairimpair:{ nom: tr('Peer-to-peer', 'Carte pair-à-pair'), icon: 'folder-remote', rar: 0, prix: 4, desc: () => tr('Scoring even cards (2 to 10): +3 mult', 'Les cartes paires (2 à 10) qui comptent : +3 mult'), card: c => (c.r <= 8 && c.r % 2 === 0 ? { mult: 3 } : null) },

  manette:   { nom: tr('Gamepad', 'Manette'), icon: 'input-gaming', rar: 1, prix: 7, desc: () => tr('×3 if the hand contains a straight', '×3 si la main contient une quinte'), hand: x => (contains(x.type, 'quinte') ? { x: 3 } : null) },
  palette:   { nom: tr('Drawing tablet', 'Palette graphique'), icon: 'applications-graphics', rar: 1, prix: 7, desc: () => tr('×2.5 if the hand contains a flush', '×2,5 si la main contient une couleur'), hand: x => (contains(x.type, 'couleur') ? { x: 2.5 } : null) },
  jumeaux:   { nom: tr('Dual monitor', 'Double écran'), icon: 'preferences-system-windows', rar: 1, prix: 6, desc: () => tr('×2 if your two cards are a pair', '×2 si vos deux cartes forment une paire'), hand: x => (x.pair[0].r === x.pair[1].r ? { x: 2 } : null) },
  ventilo:   { nom: tr('Fan', 'Ventilateur'), icon: 'view-refresh', rar: 1, prix: 5, desc: () => tr('+1 discard per level', '+1 défausse par niveau'), mods: { discards: 1 } },
  ram:       { nom: tr('RAM stick', 'Barrette de RAM'), icon: 'emblem-system', rar: 1, prix: 6, desc: () => tr('+1 card in hand', '+1 carte en main'), mods: { hole: 1 } },
  explorateur:{ nom: tr('File explorer', 'Explorateur'), icon: 'system-file-manager', rar: 1, prix: 6, desc: () => tr('+4 mult per card removed from your starting deck', '+4 mult par carte retirée de votre jeu de départ'), hand: x => { const n = Math.max(0, x.run.deck0 - x.run.deck.length); return n ? { mult: 4 * n } : null; } },
  comptable: { nom: tr('Accounting app', 'Logiciel de compta'), icon: 'x-office-document', rar: 1, prix: 6, desc: () => tr('+1 mult per KB you hold (25 at most)', '+1 mult par Ko en réserve (25 au plus)'), hand: x => (x.run.ko > 0 ? { mult: Math.min(25, x.run.ko) } : null) },
  spam:      { nom: 'Spam', icon: 'mail-mark-junk', rar: 1, prix: 5, desc: () => tr('1 chance in 3 to score ×3', '1 chance sur 3 de compter ×3'), hand: x => (x.exp ? { x: 5 / 3 } : x.chance(3) ? { x: 3 } : null) },
  navigateur:{ nom: tr('Web browser', 'Navigateur'), icon: 'internet-web-browser', rar: 1, prix: 6, desc: () => tr('×2 if all four suits are visible (your 2 cards and the board)', '×2 si les quatre couleurs sont visibles (vos 2 cartes et le board)'), hand: x => (new Set(x.pair.concat(x.board).map(c => c.s)).size === 4 ? { x: 2 } : null) },
  rss:       { nom: tr('RSS feed', 'Flux RSS'), icon: 'internet-news-reader', rar: 1, prix: 4, desc: () => tr('1 free refresh per shop', '1 actualisation gratuite par boutique'), mods: { reroll: 1 } },
  archive:   { nom: tr('Archiver', 'Archiveur'), icon: 'package-x-generic', rar: 1, prix: 6, desc: () => tr('Cards with a file extension (.ZIP, .EXE…) score one more time', 'Les cartes avec une extension de fichier (.ZIP, .EXE…) comptent une fois de plus'), again: c => (c.x ? 1 : 0) },
  horloge:   { nom: tr('System clock', 'Horloge interne'), icon: 'appointment-new', rar: 1, prix: 6, desc: e => tr(`Gains +1 mult with every hand played (now: +${e.n || 0})`, `Gagne +1 mult à chaque main abattue (actuel : +${e.n || 0})`), hand: (x, e) => (e.n ? { mult: e.n } : null), after: (x, e) => { e.n = (e.n || 0) + 1; } },
  defrag:    { nom: tr('Defragmenter', 'Défragmenteur'), icon: 'drive-harddisk', rar: 1, prix: 6, desc: e => tr(`Gains +12 points per scoring pair (now: +${e.n || 0})`, `Gagne +12 points par paire qui compte (actuel : +${e.n || 0})`), hand: (x, e) => (e.n ? { pts: e.n } : null), after: (x, e) => { if (contains(x.type, 'paire')) e.n = (e.n || 0) + 12; }, unlock: { stat: 'paires', n: 40, txt: tr('Play 40 hands containing a pair', 'Abattre 40 mains contenant une paire') } },
  onduleur:  { nom: tr('UPS battery', 'Onduleur'), icon: 'battery', rar: 1, prix: 5, desc: () => tr('Saves you once if you have at least half the target, then burns out', 'Vous sauve une fois si vous avez au moins la moitié de l’objectif, puis grille'), unlock: { stat: 'bsod', n: 3, txt: tr('Lose 3 runs', 'Perdre 3 parties') } },
  forum:     { nom: 'Forum', icon: 'internet-group-chat', rar: 1, prix: 6, desc: () => tr('Each face card among your two cards: ×1.5', 'Chaque tête parmi vos deux cartes : ×1,5'), hand: x => { const n = x.pair.filter(isFace).length; return n ? { x: 1.5 ** n } : null; } },
  mediaplayer:{ nom: tr('Media player', 'Lecteur multimédia'), icon: 'multimedia-player', rar: 1, prix: 6, desc: () => tr('The first scoring card scores two more times', 'La première carte qui compte est comptée deux fois de plus'), again: (c, x) => (c === x.scoring[0] ? 2 : 0) },

  terminal:  { nom: 'Terminal', icon: 'utilities-terminal', rar: 2, prix: 8, desc: e => tr(`Gains ×0.2 every time you play on the flop (now: ×${fmtX(1 + (e.n || 0) * 0.2)})`, `Gagne ×0,2 à chaque abattage au flop (actuel : ×${fmtX(1 + (e.n || 0) * 0.2)})`), hand: (x, e) => (e.n ? { x: 1 + e.n * 0.2 } : null), after: (x, e) => { if (x.street === 0) e.n = (e.n || 0) + 1; }, unlock: { stat: 'flops', n: 25, txt: tr('Play 25 hands on the flop', 'Abattre 25 mains au flop') } },
  moniteur:  { nom: tr('System monitor', 'Moniteur système'), icon: 'utilities-system-monitor', rar: 2, prix: 8, desc: () => tr('×1, plus ×0.75 per empty slot', '×1, plus ×0,75 par emplacement vide'), hand: x => { const n = x.run.slots - x.run.exts.length; return n > 0 ? { x: 1 + 0.75 * n } : null; } },
  recherche: { nom: tr('Search engine', 'Moteur de recherche'), icon: 'system-search', rar: 2, prix: 8, desc: () => tr('Straights and flushes need only 4 cards', 'Quintes et couleurs possibles avec 4 cartes'), opts: { four: true }, unlock: { stat: 'quintes', n: 15, txt: tr('Play 15 straights', 'Abattre 15 quintes') } },
  traducteur:{ nom: tr('Translator', 'Traducteur'), icon: 'preferences-desktop-locale', rar: 2, prix: 8, desc: () => tr('Hearts and diamonds count as one suit; so do spades and clubs', 'Cœurs et carreaux sont une même couleur ; piques et trèfles aussi'), opts: { merge: true }, unlock: { stat: 'couleurs', n: 15, txt: tr('Play 15 flushes', 'Abattre 15 couleurs') } },
  antivirus: { nom: 'Antivirus', icon: 'system-lock-screen', rar: 2, prix: 9, desc: () => tr('Neutralizes every virus', 'Neutralise tous les virus'), unlock: { stat: 'virus', n: 10, txt: tr('Remove 10 viruses', 'Supprimer 10 virus') } },
  raccourci: { nom: tr('Shortcut', 'Raccourci'), icon: 'emblem-symbolic-link', rar: 2, prix: 9, desc: () => tr('Copies the effect of the add-on to its left', 'Copie l’effet de l’extension à sa gauche'), unlock: { stat: 'disques', n: 12, txt: tr('Clean 12 drives', 'Nettoyer 12 disques') } },
  beta:      { nom: tr('Beta version', 'Version bêta'), icon: 'applications-development', rar: 2, prix: 7, desc: () => tr('×3. 1 chance in 6 to crash for good at the end of the level', '×3. 1 chance sur 6 de planter pour de bon à la fin du niveau'), hand: () => ({ x: 3 }) },
  multimedia:{ nom: tr('Multimedia kit', 'Kit multimédia'), icon: 'preferences-desktop-multimedia', rar: 2, prix: 8, desc: () => tr('Your two cards score one more time if they are part of the hand', 'Vos deux cartes comptent une fois de plus si elles font partie de la main'), again: (c, x) => (x.pair.includes(c) ? 1 : 0) },
  certificat:{ nom: tr('Certificate', 'Certificat'), icon: 'application-certificate', rar: 2, prix: 8, desc: () => tr('1 chance in 4 to upgrade the hand type you play', '1 chance sur 4 de mettre à jour le type de main abattu'), after: (x, e, run) => { if (x.chance(4)) { run.lv[x.type]++; x.note(e, tr('Upgraded!', 'Mise à jour !')); } }, unlock: { stat: 'niveauMax', n: 6, txt: tr('Get a hand type to level 6', 'Monter un type de main au niveau 6') } },
  piratage:  { nom: tr('Burned copy', 'Copie gravée'), icon: 'drive-optical', rar: 2, prix: 8, desc: () => tr('On the flop, if your two cards are a pair, burns a copy of the first one into your deck', 'Au flop, si vos deux cartes forment une paire, grave une copie de la première dans votre jeu'), after: (x, e, run) => { if (x.street === 0 && x.pair[0].r === x.pair[1].r) { x.copy(x.pair[0]); x.note(e, tr('Copied', 'Copiée')); } }, unlock: { stat: 'pairesServies', n: 10, txt: tr('Play 10 pocket pairs', 'Abattre 10 paires servies') } }
};
for (const [id, d] of Object.entries(EXTS)) d.id = id;

export const RARITY = [
  { nom: tr('Common', 'Courante'), poids: 70 }, { nom: tr('Uncommon', 'Peu courante'), poids: 25 }, { nom: 'Rare', poids: 6 }
];
export function fmtX(n) { return dot(Math.round(n * 100) / 100); }
export const extDesc = e => EXTS[e.id].desc(e);
export const sellPrice = e => Math.max(1, Math.floor(EXTS[e.id].prix / 2));
