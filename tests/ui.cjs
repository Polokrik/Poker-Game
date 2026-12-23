// Parties complètes jouées au clic dans un vrai navigateur. Usage : node tests/ui.cjs [url] (demande Playwright).
// Vérifie qu'aucune erreur ne survient, que rien ne déborde et que la reprise après rechargement est fidèle.
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8080/', BUDGET = +process.argv[3] || 40000;

const PROFILE = { tuto: { hello: 1, cards: 1, speed: 1, goal: 1, virus: 1, shop: 1 }, set: { son: true, musique: true, volume: 0.1, rapide: true, vibre: true, theme: 'bleu', tri: 'valeur' } };
const SIZES = [['téléphone', 390, 780, true], ['petit téléphone', 360, 560, true], ['couché', 780, 360, true], ['PC', 1366, 700, false]];

async function session(browser, [name, width, height, mobile], i) {
  const loseFirst = i % 2 === 0;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile, locale: 'fr-FR', reducedMotion: 'reduce' });
  await ctx.addInitScript(p => { try { if (!localStorage['carte-mere:profil']) localStorage['carte-mere:profil'] = JSON.stringify(p); } catch { /* iframe */ } }, PROFILE);
  const p = await ctx.newPage(), errs = new Set(), seen = { mains: 0, boutiques: 0, pertes: 0, victoires: 0, reprises: 0, phases: new Set() };
  p.on('pageerror', e => errs.add('exception : ' + e.message));
  p.on('console', m => m.type() === 'error' && errs.add('console : ' + m.text()));
  p.on('response', r => r.status() >= 400 && errs.add(`${r.status()} ${r.url()}`));
  await p.goto(URL + '?vite'); await p.waitForSelector('#boot', { state: 'detached' });
  await p.locator('.dicon').first().click(); await p.locator('.veil .go').click();
  const end = Date.now() + BUDGET;
  const state = () => p.evaluate(() => JSON.parse(localStorage['carte-mere:partie'] || 'null'));
  let n = 0;
  while (Date.now() < end) {
    n++;
    const at = await p.evaluate(() => {
      const q = s => document.querySelector(s), over = document.documentElement.scrollWidth > innerWidth + 1;
      // commandes toujours visibles à l'écran
      const cut = [...document.querySelectorAll('.cmds .btn,.hole .card,.board .card')].filter(e => { const r = e.getBoundingClientRect(); return !e.getAnimations().length && r.width && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < -20 || r.left < -1); }).map(e => e.id || e.className + ' ' + JSON.stringify(e.getBoundingClientRect())).join(' ; ');
      return { over, cut, bsod: !!q('.bsod'), veil: q('.veil .pickgrid') ? 'cartes' : q('.veil .offer') ? 'archive' : q('.veil') ? 'dialogue' : '', view: q('.gamewin .view')?.className || '', busy: q('#b-next')?.disabled && q('#b-show')?.disabled && !q('.hole .card:not(.aside)') };
    });
    const crop = await p.evaluate(() => { const f = document.querySelector('.gamewin .felt')?.getBoundingClientRect(); return f ? [...document.querySelectorAll('.hole .card,.board .card')].filter(e => { const r = e.getBoundingClientRect(); return !e.getAnimations().length && r.width && (r.left < f.left - 1 || r.right > f.right + 1); }).length : 0; });
    if (crop) errs.add(`${crop} carte(s) rognée(s) par le bord du tapis`);
    if (at.over) errs.add('débordement horizontal : ' + at.view);
    if (at.cut) errs.add(`hors écran (${at.view}) : ${at.cut}`);
    seen.phases.add(at.veil || at.view.replace('view ', ''));
    try {
      const T = { timeout: 1500 };
      if (at.bsod) { seen.pertes++; await p.locator('.bsod button').first().click(T); continue; }
      if (at.veil === 'cartes') { await p.locator('.pickgrid .card').nth(0).click(T); if (await p.locator('.veil .go').isDisabled()) await p.locator('.pickgrid .card').nth(1).click(T); await p.locator('.veil .go').click(T); continue; }
      if (at.veil === 'archive') { const o = p.locator('.offer:not(:disabled)'); await (await o.count() ? o.first() : p.locator('.veil .foot .btn').first()).click(T); continue; }
      if (at.veil) { if (await p.getByText('Huit disques propres').count()) seen.victoires++; await p.locator('.veil .foot .btn').last().click(T); continue; }
      if (at.view.includes('select')) { await p.locator('.lvl.now .btn').click(T); continue; }
      if (at.view.includes('shop')) {
        seen.boutiques++;
        for (let i = 0; i < 3; i++) { const b = p.locator('.sale:not(.sold) .btn:not(:disabled)'); if (!await b.count()) break; await b.nth(n % Math.min(3, await b.count())).click(T); if (await p.locator('.veil').count()) break; }
        if (await p.locator('.veil').count()) continue;
        await p.locator('.cmds .go').click(T); continue;
      }
      if (at.view.includes('play')) {
        // un joueur assisté : il suit le conseil, l'objectif est abaissé pour aller loin, sauf à la première partie d'un écran sur deux, perdue exprès
        await p.evaluate(async easy => { const g = await import(new window.URL('src/ui/game.js', document.baseURI).href), r = g.current(); r.tips = 9; r.target = easy ? Math.min(r.target, 60) : 1e9; }, seen.pertes > 0 || !loseFirst);
        if (n % 5 === 0) {
          const a = await state(); await p.reload(); await p.waitForSelector('.gamewin .view'); const b = await state();
          if (JSON.stringify(a) !== JSON.stringify(b)) errs.add('la reprise modifie la partie'); seen.reprises++; continue;
        }
        if (n % 7 === 0 && await p.locator('.status').innerText().then(t => !t.includes('Défausses : 0'))) { await p.locator('.hole .card').last().click(T); await p.locator('#b-toss').click(T); await p.waitForTimeout(260); }
        if (n % 4 === 0) await p.locator('#b-next').click(T);
        // le conseil ne répond pas pendant qu'une défausse s'anime : on réessaie
        for (let i = 0; i < 6 && !await p.locator('.say .btn').count(); i++) { await p.locator('.face-btn').click(T); await p.waitForTimeout(120); }
        await p.locator('.say .btn').first().click(T);
        await p.locator('#b-show').click(T); seen.mains++;
        await p.locator('.view').first().click({ position: { x: 5, y: 5 }, ...T }).catch(() => {});
        // fin du décompte : la donne suivante, un dialogue ou l'écran bleu
        await p.waitForFunction(() => document.querySelector('.bsod,.veil') || !document.querySelector('.game.busy'), null, { timeout: 15000 });
        await p.waitForTimeout(60); continue;
      }
      if (!at.view) { await p.locator('.dicon').first().click(T); continue; }
      await p.waitForTimeout(150);
    } catch (e) { errs.add(`bloqué dans « ${at.veil || at.view} » : ${e.message.split('\n').filter(l => /Timeout|intercept|waiting for/.test(l)).slice(0, 3).join(' | ')}`); await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/bloque-${name}.png` }); break; }
  }
  await ctx.close();
  console.log(`${name} : ${seen.mains} mains, ${seen.boutiques} boutiques, ${seen.pertes} défaites, ${seen.victoires} victoires, ${seen.reprises} reprises [${[...seen.phases].join(', ')}]`);
  errs.forEach(e => console.log('  ✗ ' + e));
  return errs.size;
}
(async () => {
  const b = await chromium.launch();
  // les quatre écrans jouent en parallèle
  const r = await Promise.all(SIZES.map((s, i) => session(b, s, i)));
  await b.close();
  process.exit(r.some(Boolean) ? 1 : 0);
})();
