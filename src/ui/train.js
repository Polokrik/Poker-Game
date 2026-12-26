// Les exercices : mains de départ, calculs, grille, situations, simulateur, probabilités.
import { dot, pc, tr } from '../lang.js';
import { catOf, cardKey, equity, equityVs, fullDeck, handLabel, handText, parseCards, score, shuffle } from '../poker/engine.js';
import { ACTION_NAMES, explainRange, labelText, mixOf, rangeAction, rangeGrid, rangePct } from '../poker/ranges.js';
import { SITUATIONS, TIERS } from '../poker/situations.js';
import { faceSVG } from './cardart.js';
import { $, fill, h, num } from './dom.js';
import { column, upLearn, verdict } from './learn.js';
import { trained } from './progress.js';
import { mini, minis } from './rich.js';
import { sfx } from './sfx.js';
import { store } from './store.js';

const up = () => h('a.up', { href: '#/train' }, tr('← Practice', '← Exercices'));
const part = (x, d = 0) => pc(dot((x * 100).toFixed(d)));
const seg = (label, items, cur, fn) => h('div.seg', { role: 'radiogroup', 'aria-label': label }, items.map(([k, t]) => h('button', { role: 'radio', 'aria-checked': String(k === cur), onclick: () => { sfx('clic'); fn(k); } }, t)));

export function trainView(app) {
  const t = store.get('train', {});
  app.append(h('div.page', upLearn(), h('h1', tr('Practice', 'Exercices')), h('p.soft', tr('Short decisions, graded right away.', 'Des décisions courtes, corrigées tout de suite.')),
    column('d', [{ to: '#/pre', t: tr('Starting hands', 'Mains de départ'), d: tr('Raise, call or fold?', 'Relancer, suivre ou se coucher ?'), r: t.pre ? tr(`${t.pre} right`, `${t.pre} justes`) : '' }, { to: '#/drill', t: tr('Math drills', 'Calculs'), d: tr('Pot odds, outs, combos, MDF, expected value', 'Cotes, outs, combinaisons, MDF, espérance'), r: t.drill ? tr(`${t.drill} right`, `${t.drill} justes`) : '' }]),
    h('h2', tr('Explore', 'Explorer')),
    column('c', [{ to: '#/ranges', t: tr('Starting hand chart', 'Grille de départ'), d: tr('All 169 hands, position by position', 'Les 169 mains, position par position') }, { to: '#/sit', t: 'Situations', d: tr('Thirteen duels, from the most common to the rarest', 'Treize duels, du plus courant au plus rare') }, { to: '#/sim', t: tr('Simulator', 'Simulateur'), d: tr('Your chances with any cards you choose', 'Vos chances avec les cartes de votre choix') }, { to: '#/probas', t: tr('Probabilities', 'Probabilités'), d: tr('Deal thousands of hands and count', 'Distribuez des milliers de mains et comptez') }])));
}

/* ---------- Une question, des réponses, une correction ---------- */
function quiz(app, { title, head, make, kind }) {
  let streak = 0, n = 0, ok = 0; const box = h('div.page'); app.append(box); ask();
  function ask() {
    const q = make(), fb = h('div', { 'aria-live': 'polite' }), btns = q.opts.map(o => h('button.ans', { onclick: e => pick(o, e.currentTarget) }, o.t));
    box.replaceChildren(h('div.qhead', up(), h('span.score', n ? tr(`${ok} of ${n}${streak > 2 ? `, ${streak} in a row` : ''}`, `${ok} sur ${n}${streak > 2 ? `, ${streak} de suite` : ''}`) : '')), h('h1', title), head ? head(ask) : '',
      h('section.sheet', q.body, h('div.answers', { class: q.opts.length === 2 ? 'two' : q.opts.length === 3 ? 'three' : 'two' }, btns), fb));
    function pick(o, b) {
      n++; if (o.ok) { ok++; streak++; trained(kind); } else streak = 0;
      btns.forEach((x, i) => { x.disabled = true; if (q.opts[i].ok) x.classList.add('good'); });
      if (!o.ok) b.classList.add('bad');
      $('.score', box).textContent = tr(`${ok} of ${n}${streak > 2 ? `, ${streak} in a row` : ''}`, `${ok} sur ${n}${streak > 2 ? `, ${streak} de suite` : ''}`);
      fb.replaceChildren(verdict(o.ok, q.e), h('div.end', h('button.btn.go', { onclick: () => { sfx('carte'); ask(); } }, tr('Next', 'Suivant'))));
      $('.btn', fb).focus({ preventScroll: true }); fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
}

/* ---------- Mains de départ ---------- */
const POS_AT = tr({ oUTG: 'first to act (UTG)', oMP: 'second to act (MP)', oCO: 'just before the button (CO)', oBTN: 'on the button (BTN)', oSB: 'in the small blind (SB)' }, { oUTG: 'premier à parler (UTG)', oMP: 'deuxième à parler (MP)', oCO: 'juste avant le bouton (CO)', oBTN: 'au bouton (BTN)', oSB: 'petite blind (SB)' });
const VS = tr({ BTNvCO: ['on the button', 'The cutoff'], BTNvE: ['on the button', 'The first player'], IPvE: ['in the cutoff', 'The first player'], SBvBTN: ['in the small blind', 'The button'], BBvBTN: ['in the big blind', 'The button'], BBvE: ['in the big blind', 'The first player'] }, { BTNvCO: ['au bouton', 'Le cutoff'], BTNvE: ['au bouton', 'Le premier à parler'], IPvE: ['juste avant le bouton', 'Le premier à parler'], SBvBTN: ['petite blind', 'Le bouton'], BBvBTN: ['grosse blind', 'Le bouton'], BBvE: ['grosse blind', 'Le premier à parler'] });
export function preView(app) {
  quiz(app, { title: tr('Starting hands', 'Mains de départ'), kind: 'pre', make() {
    const roll = Math.random(), sit = roll < 0.55 ? any(Object.keys(POS_AT)) : roll < 0.9 ? any(Object.keys(VS)) : '3bO'; let cards, label, n = 0;
    do { cards = shuffle(fullDeck()).slice(0, 2); label = handLabel(...cards); } while (++n < 200 && Math.max(...mixOf(sit, label)) > 0.93 && Math.random() > 0.15); // les mains limites reviennent plus souvent
    const good = rangeAction(sit, label), mix = mixOf(sit, label), plus = tr(sit[0] === 'o' ? 'Raise' : sit === '3bO' ? 'Raise again (4-bet)' : 'Reraise (3-bet)', sit[0] === 'o' ? 'Relancer' : sit === '3bO' ? 'Relancer encore (4-bet)' : 'Sur-relancer (3-bet)');
    return {
      body: h('div', h('div.pair', cards.map((c, i) => h('span.card.deal', { html: faceSVG(c), style: { '--d': i * 80 + 'ms' } }))),
        h('p.ctx', tr(sit[0] === 'o' ? `You are ${POS_AT[sit]}. Nobody has bet yet.` : sit === '3bO' ? 'You opened, and a player reraises to 4 times your bet.' : `You are ${VS[sit][0]}. ${VS[sit][1]} raised to 2.5 times the big blind.`, sit[0] === 'o' ? `Vous êtes ${POS_AT[sit]}. Personne n’a encore misé.` : sit === '3bO' ? 'Vous avez ouvert, un joueur sur-relance à 4 fois votre mise.' : `Vous êtes ${VS[sit][0]}. ${VS[sit][1]} a relancé à 2,5 fois la grosse blind.`))),
      opts: (sit[0] === 'o' && sit !== 'oSB' ? ['fold', 'raise'] : ['fold', 'call', 'raise']).map(a => ({ t: a === 'raise' ? plus : ACTION_NAMES[a], ok: a === good || mix[{ fold: 0, call: 1, raise: 2 }[a]] >= 0.35 })), e: `<b>${labelText(label)}.</b> ${explainRange(sit, label)}`
    };
  } });
}

/* ---------- Calculs ---------- */
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), any = a => a[rint(0, a.length - 1)];
function options(good, step, fmt) {
  const set = new Set([good]);
  for (let i = 0; set.size < 4 && i < 60; i++) set.add(Math.max(0, good + (rint(-3, 3) || 1) * step));
  for (let v = good + step; set.size < 4; v += step) set.add(v);
  return shuffle([...set]).map(v => ({ t: fmt(v), ok: v === good }));
}
 
const CALC = {
  odds() {
    const pot = rint(4, 30) * 10, bet = Math.max(5, Math.round(pot * any([0.33, 0.5, 0.66, 1]) / 5) * 5), a = Math.round(bet / (pot + 2 * bet) * 100);
    return { q: tr(`The pot is ${pot}. A player bets ${bet}. What chance of winning do you need for a call to be profitable?`, `Le pot est de ${pot}. Un joueur mise ${bet}. Quelles chances de gagner faut-il pour que suivre soit rentable ?`), opts: options(a, 4, pc), e: tr(`You pay ${bet} for a final pot of ${pot + 2 * bet} (pot ${pot}, their bet ${bet}, your call ${bet}): ${bet} ÷ ${pot + 2 * bet} = <b>${a}%</b>.`, `Vous payez ${bet} pour un pot final de ${pot + 2 * bet} (pot ${pot}, sa mise ${bet}, la vôtre ${bet}) : ${bet} ÷ ${pot + 2 * bet} = <b>${a} %</b>.`) };
  },
  outs() {
    const [t, outs] = any(tr([['a flush draw', 9], ['an open-ended straight draw', 8], ['a gutshot straight draw', 4], ['two cards above the board', 6], ['a flush draw and a gutshot', 12], ['a pocket pair and want to hit a set', 2]], [['un tirage couleur', 9], ['un tirage quinte par les deux bouts', 8], ['un tirage quinte par le ventre', 4], ['deux cartes au-dessus du board', 6], ['un tirage couleur et un tirage quinte par le ventre', 12], ['une paire servie, et vous cherchez le brelan', 2]])), k = any([4, 2]), a = outs * k;
    return { q: tr(`You have ${t} (${outs} outs) ${k === 4 ? 'on the flop' : 'on the turn'}. What are your chances of improving, using the rule of ${k}?`, `Vous avez ${t} (${outs} outs) ${k === 4 ? 'au flop' : 'à la turn'}. Quelles sont vos chances de l’améliorer, avec la règle du ${k} ?`), opts: options(a, 4, pc), e: tr(`${outs} outs × ${k} = <b>${a}%</b>. Multiply by 4 on the flop (two cards to come), by 2 on the turn. Above 8 outs, the rule slightly overestimates.`, `${outs} outs × ${k} = <b>${a} %</b>. On multiplie par 4 au flop (deux cartes à venir), par 2 à la turn. Au-delà de 8 outs, la règle surestime un peu.`) };
  },
  combos() {
    const [t, a, e] = any(tr([['a specific pocket pair, such as QQ', 6, 'Pick two suits out of four: 6.'], ['AK suited', 4, 'One per suit: 4.'], ['AK offsuit', 12, '4 aces × 3 kings of another suit = 12.'], ['AK, suited or not', 16, '12 offsuit + 4 suited = 16.'], ['KK, when one king is on the board', 3, '3 kings are left, so 3 possible pairs.'], ['KK, when two kings are on the board', 1, '2 kings are left: only one possible pair.'], ['AK offsuit, when an ace is on the board', 9, '3 aces × 4 kings = 12, minus the 3 suited ones = 9.']], [['une paire servie précise, comme QQ', 6, 'Deux couleurs à choisir parmi quatre : 6.'], ['AK assortis', 4, 'Une par couleur : 4.'], ['AK dépareillés', 12, '4 as × 3 rois d’une autre couleur = 12.'], ['AK, assortis ou non', 16, '12 dépareillés + 4 assortis = 16.'], ['KK, quand un roi est sur le board', 3, 'Il reste 3 rois, donc 3 paires possibles.'], ['KK, quand deux rois sont sur le board', 1, 'Il reste 2 rois : une seule paire possible.'], ['AK dépareillés, quand un as est sur le board', 9, '3 as × 4 rois = 12, moins les 3 couples assortis = 9.']]));
    return { q: tr(`How many combinations for ${t}?`, `Combien de combinaisons pour ${t} ?`), opts: options(a, a > 6 ? 3 : 1, String), e: `<b>${a}</b>. ${e}` };
  },
  mdf() {
    const pot = rint(2, 20) * 10, bet = Math.round(pot * any([0.33, 0.5, 0.66, 1, 1.5])), a = Math.round(pot / (pot + bet) * 100);
    return { q: tr(`A player bets ${bet} into a pot of ${pot}. What share of your hands must you defend so that their bluffs are not automatically profitable?`, `Un joueur mise ${bet} dans un pot de ${pot}. Quelle part de vos mains faut-il défendre pour que ses bluffs ne soient pas gagnants à coup sûr ?`), opts: options(a, 5, pc), e: tr(`This is the MDF: pot ÷ (pot + bet) = ${pot} ÷ ${pot + bet} = <b>${a}%</b>.`, `C’est la MDF : pot ÷ (pot + mise) = ${pot} ÷ ${pot + bet} = <b>${a} %</b>.`) };
  },
  ev() {
    const pot = rint(5, 20) * 10, bet = rint(2, 10) * 10, eq = rint(2, 8) * 10, a = Math.round(eq / 100 * pot - (1 - eq / 100) * bet), f = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), step = Math.max(5, Math.round(bet / 4));
    const set = shuffle([a, a + step, a - step, a + 2 * step]);
    return { q: tr(`The pot holds ${pot}, including your opponent’s bet. You pay ${bet} to call, with a ${eq}% chance of winning. How much do you win on average?`, `Le pot contient ${pot}, mise adverse comprise. Vous payez ${bet} pour voir, avec ${eq} % de chances de gagner. Combien gagnez-vous en moyenne ?`), opts: set.map(v => ({ t: f(v), ok: v === a })), e: tr(`${eq}% × ${pot} − ${100 - eq}% × ${bet} = <b>${f(a)}</b>. ${a > 0 ? 'Calling is profitable.' : a < 0 ? 'Calling loses money in the long run.' : 'Calling breaks even.'}`, `${eq} % × ${pot} − ${100 - eq} % × ${bet} = <b>${f(a)}</b>. ${a >= 0 ? 'Suivre est rentable.' : 'Suivre perd de l’argent à long terme.'}`) };
  }
};
const CALC_NAMES = tr([['mix', 'Mixed'], ['odds', 'Odds'], ['outs', 'Outs'], ['combos', 'Combos'], ['mdf', 'MDF'], ['ev', 'EV']], [['mix', 'Mélange'], ['odds', 'Cotes'], ['outs', 'Outs'], ['combos', 'Combinaisons'], ['mdf', 'MDF'], ['ev', 'Espérance']]);
let calc = 'mix';
export function drillView(app) {
  quiz(app, { title: tr('Math drills', 'Calculs'), kind: 'drill', head: again => seg(tr('Type of drill', 'Type de calcul'), CALC_NAMES, calc, k => { calc = k; again(); }), make() { const q = CALC[calc === 'mix' ? any(Object.keys(CALC)) : calc](); return { ...q, body: h('h2', q.q) }; } });
}

/* ---------- Grille de départ ---------- */
const chart = { spot: 'open', open: 'oBTN', vs: 'BTNvCO', sel: null };
export function rangesView(app) {
  const box = h('div.page'); app.append(box); draw();
  function draw() {
    const sit = { open: chart.open, vs: chart.vs, re: '3bO' }[chart.spot], grid = rangeGrid(sit), sel = grid.flat().find(c => c.label === chart.sel), set = o => { Object.assign(chart, o); draw(); };
    const key = (k, t) => h('span', h('i', { class: k }), t);
    fill(box, up(), h('h1', tr('Starting hand chart', 'Grille de départ')), h('p.soft', tr('What the pros did with each hand, over 10,000 deals played with Pluribus in 2019. Pairs run along the diagonal, suited hands (s) are above it, offsuit hands (o) below.', 'Ce que les pros ont fait de chaque main, sur 10 000 donnes jouées avec Pluribus en 2019. En diagonale les paires, au-dessus les mains assorties (s), en dessous les dépareillées (o).')),
      seg('Situation', tr([['open', 'Opening'], ['vs', 'Facing a raise'], ['re', 'Facing a 3-bet']], [['open', 'Ouvrir'], ['vs', 'Face à une relance'], ['re', 'Face à une 3-bet']]), chart.spot, spot => set({ spot, sel: null })),
      chart.spot === 'open' ? seg(tr('Your seat', 'Votre place'), Object.keys(POS_AT).map(p => [p, p.slice(1)]), chart.open, open => set({ open })) : chart.spot === 'vs' ? seg(tr('Your seat', 'Votre place'), tr([['BTNvCO', 'BTN vs CO'], ['SBvBTN', 'SB vs BTN'], ['BBvBTN', 'BB vs BTN']], [['BTNvCO', 'BTN face au CO'], ['SBvBTN', 'SB face au BTN'], ['BBvBTN', 'BB face au BTN']]), chart.vs, vs => set({ vs })) : null,
      h('div.rangebox', h('div.rgrid', grid.flat().map(c => h('button', { class: `${c.action}${c.label === chart.sel ? ' sel' : ''}`, 'aria-label': `${labelText(c.label)}${tr(':', ' :')} ${ACTION_NAMES[c.action]}`, onclick: () => { sfx('choisir'); set({ sel: c.label }); } }, c.label))),
        h('div.sheet', h('p.big', pc(Math.round(rangePct(sit)))), h('p', chart.spot === 're' ? tr('of hands continue here.', 'des mains continuent ici.') : tr('of hands are played here.', 'des mains se jouent ici.')), h('p.keys', key('raise', tr({ open: 'Raise', vs: '3-bet', re: '4-bet' }, { open: 'Relancer', vs: '3-bet', re: '4-bet' })[chart.spot]), chart.spot === 'open' && sit !== 'oSB' ? null : key('call', tr('Call', 'Suivre')), key('fold', tr('Fold', 'Se coucher'))),
          sel ? h('p', h('b', `${labelText(sel.label)}. `), explainRange(sit, sel.label)) : h('p.mut', tr('Tap a square to find out why.', 'Touchez une case pour savoir pourquoi.')))));
  }
}

/* ---------- Situations ---------- */
const eqBar = r => h('div', h('div.eqbar', h('i.w', { style: { width: r.win * 100 + '%' } }), h('i.t', { style: { width: r.tie * 100 + '%' } }), h('i.l', { style: { width: r.lose * 100 + '%' } })), h('p', h('b', tr(`You win ${part(r.win)}`, `Vous gagnez ${part(r.win)}`)), tr(`${r.tie > 0.005 ? `, tie ${part(r.tie)}` : ''}, lose ${part(r.lose)}.`, `${r.tie > 0.005 ? `, égalité ${part(r.tie)}` : ''}, vous perdez ${part(r.lose)}.`)));
export function situationsView(app) {
  app.append(h('div.page', up(), h('h1', 'Situations'), h('p.soft', tr('Thirteen duels, from the most common to the rarest. Guess your chances, then check.', 'Treize duels, du plus courant au plus rare. Devinez vos chances, puis vérifiez.')),
    TIERS.map((t, i) => [h('h2', t), SITUATIONS.filter(s => s.tier === i).map(s => {
      const out = h('div', h('button.btn', { onclick: () => { sfx('retourne'); out.replaceChildren(eqBar(equityVs(parseCards(s.hero), parseCards(s.vil), s.board ? parseCards(s.board) : [], 8000)), h('p.key', h('b', tr('Lesson: ', 'Leçon : ')), s.lesson)); } }, tr('Show my chances', 'Voir mes chances')));
      return h('section.sheet.sit', h('h3', s.t), h('div.duel', h('span', h('small', tr('You', 'Vous')), h('span', { html: minis(s.hero, 'big') })), h('span', h('small', tr('Opponent', 'Adversaire')), h('span', { html: minis(s.vil, 'big') })), s.board ? h('span', h('small', 'Board'), h('span', { html: minis(s.board, 'big') })) : null), h('p.mut', s.freq), out);
    })])));
}

/* ---------- Simulateur ---------- */
const sim = { cards: [], opps: 1 };
export function simView(app) {
  const box = h('div.page'); app.append(box); draw();
  function draw() {
    const used = new Set(sim.cards.map(cardKey)), slot = i => h('button.card', { 'aria-label': sim.cards[i] ? tr('Remove this card', 'Retirer cette carte') : tr('Empty slot', 'Emplacement vide'), class: sim.cards[i] ? '' : 'vide', onclick: () => { if (sim.cards[i]) { sim.cards.splice(i, 1); sfx('poser'); draw(); } }, html: sim.cards[i] ? faceSVG(sim.cards[i]) : '' });
    const n = sim.cards.length, okBoard = n === 2 || n >= 5, r = n >= 2 && okBoard ? equity(sim.cards.slice(0, 2), sim.cards.slice(2), sim.opps, 6000) : null, fair = 1 / (sim.opps + 1);
    box.replaceChildren(up(), h('h1', tr('Simulator', 'Simulateur')),
      h('div.simtop', h('div', h('small', tr('Your cards', 'Vos cartes')), h('span.slots', [0, 1].map(slot))), h('div', h('small', 'Board'), h('span.slots', [2, 3, 4, 5, 6].map(slot)))),
      h('section.sheet', r ? h('div', h('p.big', part(r.equity, 1)), h('p', tr(`chance of winning against ${sim.opps} random hand${sim.opps > 1 ? 's' : ''}. An average hand would have ${part(fair)}.`, `de chances de gagner contre ${sim.opps} main${sim.opps > 1 ? 's' : ''} au hasard. Une main moyenne aurait ${part(fair)}.`)), n >= 5 ? h('p', h('b', tr('Your hand: ', 'Votre main : ')), handText(score(sim.cards)).toLowerCase()) : null) : h('p', n < 2 ? tr('Tap two cards below: they will be yours. The next ones go to the board.', 'Touchez deux cartes ci-dessous : ce seront les vôtres. Les suivantes iront au board.') : tr(`${5 - n} more card${n < 4 ? 's' : ''} to complete the flop.`, `Encore ${5 - n} carte${n < 4 ? 's' : ''} pour compléter le flop.`)),
        h('div.end', h('button.btn', { onclick: () => { sim.cards = shuffle(fullDeck()).slice(0, 2); sfx('carte'); draw(); } }, tr('Random', 'Au hasard')), h('button.btn', { disabled: !n, onclick: () => { sim.cards = []; draw(); } }, tr('Clear', 'Effacer')),
          h('label.opt', tr('Opponents', 'Adversaires'), h('input', { type: 'number', min: 1, max: 9, value: String(sim.opps), onchange: e => { sim.opps = Math.min(9, Math.max(1, +e.target.value || 1)); draw(); } })))),
      h('div.picker', ['s', 'h', 'd', 'c'].flatMap(s => [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(k => { const c = { r: k, s }; return h('button', { disabled: used.has(cardKey(c)) || n >= 7, onclick: () => { sim.cards.push(c); sfx('choisir'); draw(); }, html: mini(c) }); }))));
  }
}

/* ---------- Probabilités ---------- */
const THEORY = tr([['Straight flush', 0.0311], ['Four of a kind', 0.168], ['Full house', 2.6], ['Flush', 3.03], ['Straight', 4.62], ['Three of a kind', 4.83], ['Two pair', 23.5], ['Pair', 43.82], ['High card', 17.41]], [['Quinte flush', 0.0311], ['Carré', 0.168], ['Full', 2.6], ['Couleur', 3.03], ['Quinte', 4.62], ['Brelan', 4.83], ['Double paire', 23.5], ['Paire', 43.82], ['Carte haute', 17.41]]);
const START = tr([['Being dealt a pair', '1 in 17'], ['Being dealt two aces', '1 in 221'], ['Being dealt AK, suited or not', '1 in 83'], ['Being dealt two suited cards', '1 in 4'], ['Flopping a set with a pair', '1 in 8.5'], ['Flopping at least a pair', '1 in 3'], ['Flopping a flush draw with two suited cards', '1 in 9'], ['Flopping a flush with two suited cards', '1 in 119']], [['Recevoir une paire', '1 fois sur 17'], ['Recevoir deux as', '1 fois sur 221'], ['Recevoir AK, assortis ou non', '1 fois sur 83'], ['Recevoir deux cartes assorties', '1 fois sur 4'], ['Toucher un brelan au flop avec une paire', '1 fois sur 8,5'], ['Toucher au moins une paire au flop', '1 fois sur 3'], ['Avoir un tirage couleur au flop avec deux cartes assorties', '1 fois sur 9'], ['Toucher la couleur dès le flop', '1 fois sur 119']]);
export function probasView(app) {
  let n = 0, on = false, id = 0; const counts = Array(9).fill(0), cells = THEORY.map(() => h('td', '–')), bars = THEORY.map(() => h('i')), total = h('span.soft', '');
  const btn = h('button.btn.go', { onclick: () => { on = !on; sfx('clic'); btn.textContent = on ? tr('Stop', 'Arrêter') : tr('Continue', 'Continuer'); if (on) loop(); } }, tr('Deal', 'Distribuer'));
  const loop = () => {
    const t0 = performance.now();
    while (performance.now() - t0 < 12) { const d = fullDeck(); for (let i = 0; i < 7; i++) { const j = i + Math.floor(Math.random() * (52 - i)); [d[i], d[j]] = [d[j], d[i]]; } counts[catOf(score(d.slice(0, 7)))]++; n++; }
    THEORY.forEach((_, i) => { const p = counts[8 - i] / n; cells[i].textContent = part(p, p < 0.01 ? 3 : 1); bars[i].style.width = p * 200 + '%'; });
    total.textContent = tr(`${num(n)} hands dealt`, `${num(n)} mains distribuées`);
    if (on) id = requestAnimationFrame(loop);
  };
  app.append(h('div.page', up(), h('h1', tr('Probabilities', 'Probabilités')), h('p.soft', tr('With all seven cards of a complete hand, what do you end up with? Deal at random and compare with theory.', 'Avec les sept cartes d’une main complète, sur quoi finit-on ? Distribuez au hasard et comparez à la théorie.')), h('p.go2', btn, total),
    h('section.sheet', h('div.scroll', h('table.tab.probas', h('thead', h('tr', tr(['Final hand', 'Measured', 'Theory', ''], ['Main finale', 'Mesuré', 'Théorie', '']).map(t => h('th', t)))), h('tbody', THEORY.map(([t, th], i) => h('tr', h('td', t), cells[i], h('td', pc(dot(th))), h('td.b', bars[i]))))))),
    h('h2', tr('Early in the hand', 'Au départ')), h('section.sheet', h('table.tab', h('tbody', START.map(([a, b]) => h('tr', h('td', a), h('td', b))))), h('p.key', h('b', tr('Remember: ', 'À retenir : ')), tr('most of the time, you end up with a pair or nothing. That is why you fold a lot before the flop, and why a well-timed bluff pays.', 'le plus souvent, on finit avec une paire ou rien. C’est pour cela qu’on se couche beaucoup avant le flop, et qu’un bluff bien placé rapporte.')))));
  return () => { on = false; cancelAnimationFrame(id); };
}
