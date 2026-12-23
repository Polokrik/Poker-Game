// La boutique, dans la veine d'« Ajouter des programmes » : une liste, un prix, un bouton.
import { tr } from '../lang.js';
import { HANDS, cardName } from '../core/cards.js';
import { EXTS, RARITY } from '../core/extensions.js';
import { FILES, HARDWARE, LEVELS, PACKS, UTILS, VIRUSES, handLevel } from '../core/items.js';
import * as R from '../core/run.js';
import { trefle } from './art.js';
import { $, $$, h, icon, num } from './dom.js';
import { cardEl, handName, led, pcb } from './hw.js';
import { buzz, sfx } from './sfx.js';
import { dialog } from './dialog.js';
import { coach } from './game.js';

const KB = tr('KB', 'Ko');
const bonus = id => { const x = HANDS.find(a => a.id === id); return `+${x.lp} points, +${x.lm} mult`; };
/** Icône, nom et description d'un objet en vente ou dans une archive. */
export function describe(run, o) {
  if (o.kind === 'ext') { const d = EXTS[o.id]; return { ic: d.icon, nom: d.nom, desc: d.desc({ id: o.id }), tag: RARITY[d.rar].nom, rar: d.rar }; }
  if (o.kind === 'maj') { const l = handLevel(run, o.id); return { ic: 'software-update-available', nom: tr(`Upgrade: ${handName(o.id).toLowerCase()}`, `Mise à jour : ${handName(o.id).toLowerCase()}`), desc: tr(`${bonus(o.id)} (level ${l.lvl} → ${l.lvl + 1})`, `${bonus(o.id)} (niveau ${l.lvl} → ${l.lvl + 1})`) }; }
  if (o.kind === 'carte') return { carte: o.carte, nom: `${cardName(o.carte)} ${FILES[o.carte.x].nom}`, desc: FILES[o.carte.x].desc };
  const u = UTILS[o.id]; return { ic: u.icon, nom: u.nom, desc: u.desc };
}

export function shopView(run, api) {
  const s = run.shop, redo = () => { api.persist(); api.render(); };
  const ok = (r, el) => { if (!r) { sfx('erreur'); return false; } sfx('achat'); buzz(15); return true; };
  const row = (d, prix, sold, buy, why) => h('div.sale', { class: sold ? 'sold' : '' },
    d.carte ? h('div.mini', cardEl(d.carte, { tag: 'div' })) : icon(d.ic, 38),
    h('div.d', h('b', d.nom, d.rar ? h('em.r' + d.rar, d.tag) : null), h('span', d.desc)),
    sold ? h('span.mut.ok', tr('Installed', 'Installé')) : h('button.btn', { disabled: run.ko < prix || !!why, onclick: buy, 'aria-label': tr(`Buy ${d.nom}, ${prix} KB`, `Acheter ${d.nom}, ${prix} Ko`) }, why || `${prix} ${KB}`));
  const full = run.exts.length >= run.slots;
  const group = (t, ...rows) => h('section.grp', h('h3', t), rows);
  const cost = s.rerolls > 0 ? 0 : s.cost, hw = run.hwOffer, pk = s.pack, P = PACKS[pk.id];
  const next = LEVELS[run.level], tgt = R.targetFor(run);
  const v = h('div.view.shop',
    h('div.panel', led(run.ko, KB), h('button.face-btn', { html: trefle('content'), onclick: coach, 'aria-label': tr('Ask Clover for advice', 'Demander conseil à Trèfle') }),
      h('div.nextup', h('small', tr('Next level', 'Prochain niveau')), h('b', run.level === 2 ? VIRUSES[run.virus.id].nom : next.nom), h('span', tr(`Target ${num(tgt)}`, `Objectif ${num(tgt)}`)))),
    h('div.mobo', pcb(run, redo)),
    h('div.list',
      group(tr(`Add-ons (${run.exts.length}/${run.slots})`, `Extensions (${run.exts.length}/${run.slots})`), s.exts.map((o, i) => row(describe(run, { kind: 'ext', id: o.id }), o.prix, o.sold, () => ok(R.buyExt(run, i)) && redo(), full && !o.sold ? tr('Full', 'Complet') : null))),
      group(tr('Software', 'Logiciels'), s.items.map((o, i) => row(describe(run, o), o.prix, o.sold, async () => { const r = R.buyItem(run, i); if (!ok(r)) return; await after(run, api, r); redo(); })),
        row({ ic: 'package-x-generic', nom: P.nom, desc: P.desc }, pk.prix, pk.sold, async () => { if (!ok(R.buyPack(run))) return; api.persist(); await openPack(run, api); redo(); })),
      hw?.id ? group(tr('Hardware (one per drive)', 'Matériel (un par disque)'), row({ ic: HARDWARE[hw.id].icon, nom: HARDWARE[hw.id].nom, desc: HARDWARE[hw.id].desc }, R.price(run, 10), hw.sold, () => ok(R.buyHardware(run)) && redo())) : null),
    h('div.cmds.two', h('button.btn', { disabled: run.ko < cost, onclick: () => { if (R.reroll(run)) { sfx('carte'); redo(); } } }, tr('Refresh', 'Actualiser'), h('small', cost ? `${cost} ${KB}` : tr('free', 'gratuit'))),
      h('button.btn.go', { onclick: api.leave }, tr('Next level', 'Niveau suivant'), h('small', tr(`target ${num(tgt)}`, `objectif ${num(tgt)}`)))));
  // reprise d'une sauvegarde faite au milieu d'un choix
  queueMicrotask(async () => { if (!api.root() || $('.veil')) return; if (run.choose) { await chooseCards(run, api); redo(); } else if (run.offer) { await openPack(run, api); redo(); } });
  return v;
}

async function after(run, api, r) {
  if (r?.choose) { api.persist(); await chooseCards(run, api); }
}

/** Un utilitaire demande de désigner des cartes. */
function chooseCards(run, api) {
  const u = UTILS[run.choose.util], picked = [];
  const cards = run.choose.cards.map(id => run.deck.find(c => c.id === id)).filter(Boolean);
  return dialog({
    title: u.nom, w: 420, closable: false,
    body: h('div', h('p', u.desc + '.'), h('div.pickgrid', cards.map(c => cardEl(c, { onclick: e => {
      const el = e.currentTarget, i = picked.indexOf(c.id);
      if (i >= 0) { picked.splice(i, 1); sfx('poser'); } else if (picked.length < u.n) { picked.push(c.id); sfx('choisir'); } else return sfx('erreur');
      const g = el.parentNode;
      $$('.card', g).forEach(x => { const k = picked.indexOf(+x.dataset.id); x.classList.toggle('sel', k >= 0); u.exact && k >= 0 ? (x.dataset.n = k + 1) : delete x.dataset.n; });
      const b = $('footer .go', el.closest('.dlg')); b.disabled = u.exact ? picked.length !== u.n : !picked.length;
    } })))),
    buttons: [{ t: tr('Do nothing', 'Ne rien faire'), keep: true, fn: done => { R.applyUtil(run, []); done(); } }, { t: tr('Apply', 'Appliquer'), go: true, off: true, keep: true, fn: done => { if (R.applyUtil(run, picked)) { sfx('fois', 6); done(); } else sfx('erreur'); } }]
  });
}

/** Une archive : trois éléments, on en garde un. */
async function openPack(run, api) {
  const P = PACKS[run.offer.pack], items = run.offer.choix;
  let res = null;
  await dialog({
    title: tr(`Extracting ${P.nom}`, `Extraction de ${P.nom}`), w: 420, closable: false,
    onopen: done => { api._done = done; },
    body: h('div', h('p.mut', tr('Pick one item. The others will be deleted.', 'Choisissez un élément. Les autres seront supprimés.')), items.map((o, i) => {
      const d = describe(run, o), full = o.kind === 'ext' && run.exts.length >= run.slots;
      return h('button.offer', { disabled: full, onclick: () => { res = R.takeOffer(run, i); sfx('achat'); api._done(); } }, d.carte ? h('div.mini', cardEl(d.carte, { tag: 'div' })) : icon(d.ic, 40), h('div.d', h('b', d.nom), h('span', full ? tr('No free slot', 'Plus d’emplacement libre') : d.desc)));
    })),
    buttons: [{ t: tr('Take nothing', 'Ne rien prendre'), keep: true, fn: done => { R.takeOffer(run, null); done(); } }]
  });
  if (res?.choose) { api.persist(); await chooseCards(run, api); }
}
