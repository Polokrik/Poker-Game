// Parties complètes jouées au clic dans un vrai navigateur, sur quatre écrans. Demande Playwright.
// Usage : node tests/ui.cjs [dossier] [secondes] [table|special|solitaire]   (par défaut : www, 30 secondes, tout)
// LANGUE=fr joue en français ; sans elle, en anglais, et aucun texte français ne doit apparaître.
// Vérifie qu'aucune erreur ne survient, que rien ne déborde, et qu'un rechargement reprend la partie à l'identique.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.resolve(process.argv[2] || 'www'), BUDGET = (+process.argv[3] || 30) * 1000, ONLY = process.argv[4];
const FR = process.env.LANGUE === 'fr', TITRES = FR ? ['Partie gagnée', 'Partie perdue', 'Sur mesure'] : ['Run won', 'Run lost', 'Custom'];
const FRANCAIS = /[àâçèêëîïôûùœÀÉÈÊ«»]|[ \u00a0][:;?!%](\s|$)|\d,\d(?!\d\d)|\b(le|la|les|des|une|vous|votre|vos|avec|pour|dans|est|sont|carte|cartes|niveau|partie|jeu|mise|Ko)\b/m;
const SHOTS = process.env.SHOTS || require('os').tmpdir();
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const server = http.createServer((q, r) => {
  const f = path.join(DIR, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); fs.createReadStream(f).pipe(r);
});

const PROFILE = { tuto: { t1: 1, t2: 1, t3: 1, t4: 1, hello: 1, cards: 1, speed: 1, goal: 1, virus: 1, shop: 1 }, set: { son: true, volMus: 0.1, volume: 0.1, rapide: true, vibre: true, dos: 'bleu', tapis: 'vert', tri: 'valeur' } };
const SIZES = [['téléphone', 390, 780, true], ['petit téléphone', 360, 560, true], ['couché', 780, 360, true], ['PC', 1366, 700, false]];
const T = { timeout: 3000 };

/** Une page prête à jouer, qui note toutes les erreurs dans `errs`. */
async function open(browser, [, width, height, mobile]) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile, locale: 'fr-FR', reducedMotion: 'reduce' });
  await ctx.addInitScript(([p, fr]) => { if (!localStorage['carte-mere:profil']) localStorage['carte-mere:profil'] = JSON.stringify(p); if (fr) localStorage['ha:lang'] = '"fr"'; }, [PROFILE, FR]);
  const p = await ctx.newPage(), errs = new Set(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.add('exception : ' + e.message));
  p.on('console', m => m.type() === 'error' && errs.add('console : ' + m.text()));
  p.on('response', r => r.status() >= 400 && errs.add(`${r.status()} ${r.url()}`));
  return { ctx, p, errs };
}
/** Débordement horizontal, et éléments qui doivent rester entiers à l'écran. */
async function look(p, errs, where, sel = '') {
  // Largeur demandée, pas innerWidth : sur mobile, une page trop large élargit aussi innerWidth.
  const r = await p.evaluate(([sel, width]) => {
    const bad = (e, r) => r.width && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || r.top < -20);
    return { text: document.body.innerText.replace(/Français|Chloé/g, ''), over: document.documentElement.scrollWidth > width + 1, top: [...document.querySelectorAll('#top .btn')].filter(e => { const r = e.getBoundingClientRect(), n = document.querySelector('#nav').getBoundingClientRect(); return r.width && n.width && r.bottom > n.top && n.bottom > r.top && r.right > n.left + 1 && n.right > r.left + 1; }).map(e => e.id).join(', '), cut: sel ? [...document.querySelectorAll(sel)].filter(e => !e.getAnimations().length && bad(e, e.getBoundingClientRect())).map(e => e.id || e.className).join(', ') : '', img: [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src).join(', ') };
  }, [sel, p.viewportSize().width]);
  const t = FR ? null : (r.text.match(new RegExp('.{0,30}(' + FRANCAIS.source + ').{0,30}', 'm')) || [])[0];
  if (t) errs.add(`français (${where}) : ${t}`);
  if (r.top) errs.add(`recouvert par la navigation (${where}) : ${r.top}`);
  if (r.over) errs.add('débordement horizontal : ' + where);
  if (r.cut) errs.add(`hors écran (${where}) : ${r.cut}`);
  if (r.img) errs.add(`image cassée (${where}) : ${r.img}`);
}
async function dialogOk(p, errs, where) {
  await p.waitForSelector('.dlg'); await look(p, errs, where);
  if (await p.$eval('.dlg', d => { const r = d.getBoundingClientRect(); return d.scrollWidth > d.clientWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1; })) errs.add(`dialogue coupé : ${where}`);
}

const ROUTES = ['home', 'progress', 'learn', ...[1, 2, 3, 4, 5, 6].map(i => 'learn/' + i), 'legends', 'train', 'pre', 'drill', 'ranges', 'sit', 'sim', 'probas', 'quiz', 'quiz/1', 'special'];
async function table(browser, size) {
  const { ctx, p, errs } = await open(browser, size), seen = { mains: 0, tours: 0, relances: 0, reprises: 0, tables: new Set() };
  try {
    await p.goto(base);
    for (const r of ROUTES) {
      await p.evaluate(r => { location.hash = '#/' + r; }, r); await p.waitForTimeout(120);
      if (await p.evaluate(() => document.querySelector('#app').innerText.trim().length) < 40) errs.add('page vide : ' + r);
      await look(p, errs, r);
    }
    await p.evaluate(() => { location.hash = '#/home'; });
    for (const off of ['true', 'false']) { await p.click('#top .mute', T); if (await p.getAttribute('#top .mute', 'aria-pressed') !== off) errs.add('le bouton du son ne répond pas'); }
    await p.click('.poker .go', T); await p.click('.lvlbtn', T); await p.click('.levels button:nth-child(4)', T);
    const end = Date.now() + BUDGET, state = () => p.evaluate(() => localStorage['ha:table']), done = () => p.evaluate(() => JSON.parse(localStorage['ha:play'] || '{}').hands || 0);
    let n = 0, sheets = 0;
    while (Date.now() < end || !sheets) {
      await p.waitForSelector('.ctl:not(.off) #a-call, #a-next, .off .btn.go', { timeout: 15000 });
      seen.tables.add((await p.textContent('.lvlbtn')).trim());
      await look(p, errs, 'table', '.my .card,.slot5,.seat,.acts3 .btn,.coachbtn,.pot,.tbar .btn');
      n++;
      if (await p.$('#a-next')) {
        seen.mains++;
        if (await done() !== seen.mains) errs.add(`compte des mains : ${await done()} au lieu de ${seen.mains}`);
        if (seen.mains % 3 === 1 && await p.$('.rev')) { await p.click('.rev', T); await dialogOk(p, errs, 'revue'); await p.click('.dlg footer .btn:first-child', T); await p.waitForTimeout(80); await dialogOk(p, errs, 'habitudes'); while (await p.$('.dlg')) await p.locator('.dlg footer .go').last().click(T); }
        if (seen.mains === 4 || (!sheets && Date.now() > end)) { // les fiches, puis une table sur mesure
          sheets = 1; await p.click('.seat[data-i="3"]', T); await dialogOk(p, errs, 'fiche'); await p.locator('.guess button').first().click(T); await dialogOk(p, errs, 'profil'); await p.click('.dlg .go', T);
          await p.click('.lvlbtn', T); await dialogOk(p, errs, 'tables'); await p.click('.perso summary', T); await p.selectOption('.sieges select >> nth=1', 'pro'); await p.click('.perso .btn', T); await p.waitForTimeout(150);
          if (!(await p.textContent('.lvlbtn')).includes(TITRES[2])) errs.add('la table sur mesure ne s’ouvre pas');
          continue;
        }
        await p.click('#a-next', T); continue;
      }
      if (await p.$('.off .btn.go')) { await p.click('.off .btn.go', T).then(() => { seen.mains++; }, () => {}); continue; } // le dernier adversaire a pu jouer entre-temps
      seen.tours++;
      if (n % 5 === 0) { const a = await state(); await p.reload(); await p.waitForSelector('.ctl:not(.off) #a-call'); if (a !== await state()) errs.add('la reprise modifie la main'); seen.reprises++; }
      if (n % 3 === 0) { await p.click('.coachbtn', T); await p.waitForSelector('.say'); await look(p, errs, 'conseil', '.say'); await p.click('.say .go', T); }
      const pick = n % 7 === 0 ? '#a-raise' : n % 11 === 0 ? '#a-fold' : '#a-call', b = await p.$(pick + ':not([disabled])');
      await p.click(b ? pick : '#a-call', T);
      if (b && pick === '#a-raise' && await p.locator('#a-go').isVisible().catch(() => false)) { // choisir un montant, revenir en arrière une fois, puis miser
        await look(p, errs, 'relance', '.sizes button,.slide .btn,.slide input'); seen.relances++;
        if (seen.relances === 1) { await p.click('#a-back', T); if (await p.locator('#a-go').isVisible()) errs.add('la relance ne se referme pas'); await p.click('#a-raise', T); }
        await p.locator('.sizes button').nth(seen.relances % 3).click(T); await p.click('#a-go', T);
      }
      if (n % 9 === 0 && !await p.$('.veil')) { await p.locator('.tbl .tbar .btn').last().click(T); await dialogOk(p, errs, 'menu'); await p.locator('.menu button').first().click(T); await dialogOk(p, errs, 'historique'); await p.click('.dlg footer .go', T); }
    }
    if (seen.mains < 3) errs.add(`seulement ${seen.mains} mains jouées`);
  } catch (e) { errs.add('bloqué : ' + e.message.split('\n').filter(l => /Timeout|intercept|waiting for|Error/.test(l)).slice(0, 3).join(' | ')); await p.screenshot({ path: `${SHOTS}/bloque-table-${size[0]}.png` }); }
  await ctx.close();
  return [`${size[0]}, table : ${seen.mains} mains, ${seen.tours} décisions, ${seen.relances} relances, ${seen.reprises} reprises [${[...seen.tables].join(', ')}]`, errs];
}

async function special(browser, size, i) {
  const loseFirst = i % 2 === 0, { ctx, p, errs } = await open(browser, size), seen = { mains: 0, boutiques: 0, pertes: 0, victoires: 0, reprises: 0, phases: new Set() };
  let at = {}, n = 0;
  const fresh = async () => { await p.goto(base + '#/special'); await p.locator('.go2 .btn').last().click(T); await p.click('.dlg .go', T); await p.waitForSelector('.run .view'); };
  try {
    await p.goto(base); await fresh();
    const end = Date.now() + BUDGET, state = () => p.evaluate(() => localStorage['carte-mere:partie']);
    while (Date.now() < end) {
      n++;
      while (await p.$('.toast')) await p.click('.toast', T).catch(() => {}); // une annonce se ferme au toucher
      await look(p, errs, 'mode spécial', '.cmds .btn,.hole .card,.board .card');
      at = await p.evaluate(() => { const q = s => document.querySelector(s); return { veil: q('.veil .pickgrid') ? 'cartes' : q('.veil .offer') ? 'archive' : q('.veil') ? 'dialogue' : '', view: q('.run .view')?.className || '' }; });
      seen.phases.add(at.veil || at.view.replace('view ', ''));
      if (at.veil === 'cartes') { await p.locator('.pickgrid .card').nth(0).click(T); if (await p.locator('.veil .go').isDisabled()) await p.locator('.pickgrid .card').nth(1).click(T); await p.locator('.veil .go').click(T); continue; }
      if (at.veil === 'archive') { const o = p.locator('.offer:not(:disabled)'); await (await o.count() ? o.first() : p.locator('.veil footer .btn').first()).click(T); continue; }
      if (at.veil) {  const t = await p.locator('.dlg h2').last().textContent(); if (t === TITRES[0]) seen.victoires++; if (t === TITRES[1]) seen.pertes++; await dialogOk(p, errs, 'mode spécial'); await p.locator('.veil footer .btn').last().click(T); continue; }
      if (at.view.includes('select')) { await p.locator('.lvl .btn').first().click(T); continue; }
      if (at.view.includes('shop')) {
        seen.boutiques++;
        for (let i = 0; i < 3; i++) { const b = p.locator('.sale:not(.sold) .btn:not(:disabled)'); if (!await b.count()) break; await b.nth(n % Math.min(3, await b.count())).click(T); if (await p.locator('.veil').count()) break; }
        if (!await p.locator('.veil').count()) await p.locator('.cmds .go').click(T);
        continue;
      }
      if (at.view.includes('play')) {
        // un joueur assisté : il suit le conseil, l'objectif est abaissé pour aller loin, sauf à la première partie d'un écran sur deux, perdue exprès
        await p.evaluate(async easy => { const g = await import(new window.URL('src/ui/game.js', document.baseURI).href), r = g.current(); r.tips = 9; r.target = easy ? Math.min(r.target, 60) : 1e9; }, seen.pertes > 0 || !loseFirst);
        if (n % 5 === 0) { const a = await state(); await p.reload(); await p.waitForSelector('.run .view'); if (a !== await state()) errs.add('la reprise modifie la partie'); seen.reprises++; continue; }
        if (n % 7 === 0) { await p.locator('.hole .card').last().click(T); if (await p.locator('#b-toss').isEnabled()) { await p.locator('#b-toss').click(T); await p.waitForTimeout(260); } else await p.locator('.hole .card').last().click(T); }
        if (n % 4 === 0) await p.locator('#b-next').click(T);
        // le conseil ne répond pas pendant qu'une défausse s'anime : on réessaie
        for (let i = 0; i < 6 && !await p.locator('.say .btn').count(); i++) { await p.locator('.face-btn').click(T); await p.waitForTimeout(120); }
        await p.locator('.say .btn').first().click(T);
        await p.locator('#b-show').click(T); seen.mains++;
        await p.locator('.view').first().click({ position: { x: 5, y: 5 }, ...T }).catch(() => {});
        await p.waitForFunction(() => document.querySelector('.veil') || !document.querySelector('.run.busy'), null, { timeout: 15000 });
        await p.waitForTimeout(60); continue;
      }
      if (!at.view) { await fresh(); continue; }
      await p.waitForTimeout(150);
    }
  } catch (e) { errs.add(`bloqué dans « ${at.veil || at.view} » : ${e.message.split('\n').filter(l => /Timeout|intercept|waiting for/.test(l)).slice(0, 3).join(' | ')}`); await p.screenshot({ path: `${SHOTS}/bloque-special-${size[0]}.png` }); }
  await ctx.close();
  return [`${size[0]}, mode spécial : ${seen.mains} mains, ${seen.boutiques} boutiques, ${seen.pertes} défaites, ${seen.victoires} victoires, ${seen.reprises} reprises [${[...seen.phases].join(', ')}]`, errs];
}

/** Deux donnes gagnées en suivant une solution : au toucher quand la carte va d'elle-même au bon endroit, sinon en la glissant. */
async function solitaire(browser, size, i) {
  const { ctx, p, errs } = await open(browser, size), seen = { coups: 0, glisses: 0, gagnees: 0, reprises: 0 };
  const R = await import('../src/solitaire/rules.js'), V = await import('../src/solitaire/solver.js');
  const state = () => p.evaluate(() => JSON.parse(localStorage['ha:solitaire'])), where = c => p.evaluate(c => { const r = document.querySelectorAll('.sc1')[c].getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, c);
  const still = () => p.waitForFunction(() => !document.getAnimations().some(a => a.effect?.target?.closest?.('.stage2')));
  try {
    await p.goto(base); await look(p, errs, 'accueil'); await p.click('a[href="#/solitaire"]', T);
    for (const draw of i % 2 ? [1, 3] : [3, 1]) {
      await p.locator('.soli .tbar .btn').nth(1).click(T); await dialogOk(p, errs, 'nouvelle donne'); await p.locator('.newsoli .seg button').nth(draw === 1 ? 0 : 1).click(T); await p.click('.dlg .go', T);
      let g = await state(); if (g.draw !== draw || g.m.length) errs.add('la nouvelle donne ne commence pas à zéro');
      const S = R.deal(g.n, draw), way = V.solve(S, 40000); if (!way) { errs.add('donne sans solution : ' + g.n); break; }
      for (const [k, m] of way.entries()) {
        await still(); await look(p, errs, 'solitaire', '.sc1,.sl,.soctl .btn');
        if (k === 20) { await p.click('#s-hint', T); if (!await p.$('.soli .hint')) errs.add('indice absent'); }
        if (k === 30) { await p.click('#s-undo', T); await still(); if ((await state()).m.length !== k - 1) errs.add('annuler ne retire pas un coup'); const z = way[k - 1]; await p.evaluate(async z => { const g = JSON.parse(localStorage['ha:solitaire']); g.m.push(z); sessionStorage.s = JSON.stringify(g); }, z); await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForSelector('.home'); await p.evaluate(() => { localStorage['ha:solitaire'] = sessionStorage.s; }); await p.reload(); await p.click('a[href="#/solitaire"]', T); await still(); seen.reprises++; }
        if (await p.locator('#s-end').isVisible()) { await p.click('#s-end', T); break; }
        const c = R.cards(S, m)[0];
        if (m[0] < 0) { S.w < S.t.length ? await p.locator('.sc1').nth(S.t[S.w]).click(T) : await p.click('.stock', T); } else {
          const [x, y, w, ht] = await where(c), a = R.target(S, m[0], m[2]), h = Math.min(8, ht / 8);
          if (a && a[1] === m[1] && k % 3) await p.mouse.click(x + w / 2, y + h); else {
            const to = m[1] >= R.BASE ? await p.locator('.sl.base').nth(R.suit(c)).boundingBox() : S.cols[m[1]].c.length ? await where(S.cols[m[1]].c.at(-1)).then(([x, y]) => ({ x, y: y + 15 })) : await p.locator('.sl.col').nth(m[1]).boundingBox();
            await p.mouse.move(x + w / 2, y + h); await p.mouse.down(); await p.mouse.move(x + w / 2 + 20, y + h + 20, { steps: 2 }); await p.mouse.move(to.x + w / 2, to.y + h, { steps: 3 }); await p.mouse.up(); seen.glisses++;
          }
        }
        R.play(S, m); seen.coups++;
        g = await state(); if (g.m.length !== k + 1 || String(g.m[k]) !== String(m)) { errs.add(`coup ${k + 1} : ${g.m[k]} joué au lieu de ${m} (${g.m.length} coups)`); break; }
      }
      await p.waitForSelector('.dlg', { timeout: 20000 }); await dialogOk(p, errs, 'gagné'); if ((await state()).done) seen.gagnees++; else errs.add('partie non gagnée');
      if ((await p.textContent('.dlg h2')) !== (FR ? 'Partie gagnée' : 'You won')) errs.add('titre de fin inattendu'); await p.keyboard.press('Escape');
    }
    const st = await p.evaluate(() => JSON.parse(localStorage['ha:patience'])); if (st[1]?.w !== 1 || st[3]?.w !== 1) errs.add('statistiques : ' + JSON.stringify(st));
  } catch (e) { errs.add('bloqué : ' + e.message.split('\n').slice(0, 2).join(' | ')); await p.screenshot({ path: `${SHOTS}/bloque-solitaire-${size[0]}.png` }); }
  await ctx.close();
  return [`${size[0]}, solitaire : ${seen.gagnees} donnes gagnées, ${seen.coups} coups dont ${seen.glisses} glissés, ${seen.reprises} reprises`, errs];
}

let base = '';
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch();
  const jobs = [['table', table], ['special', special], ['solitaire', solitaire]].filter(([k]) => !ONLY || k === ONLY).flatMap(([, f]) => SIZES.map((s, i) => f(b, s, i)));
  const all = await Promise.all(jobs);
  await b.close(); server.close(); server.closeAllConnections();
  for (const [t, errs] of all) { console.log((errs.size ? '✗ ' : '✓ ') + t); errs.forEach(e => console.log('    ' + e)); }
  process.exit(all.some(([, e]) => e.size) ? 1 : 0);
})();
