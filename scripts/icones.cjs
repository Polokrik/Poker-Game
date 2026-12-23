// Icônes du site et de l'application, écran de démarrage Android : tout part de mark(). Demande Playwright.
// Usage : node scripts/icones.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), res = path.join(root, 'android/app/src/main/res'), FELT = '#0a7333';
const DPI = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

(async () => {
  const { mark } = await import('file://' + path.join(root, 'src/ui/art.js'));
  const inner = mark(64).replace(/^<svg[^>]*>|<\/svg>$/g, '');
  fs.writeFileSync(path.join(root, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${FELT}"/><g transform="translate(5.8 5.8) scale(.82)">${inner}</g></svg>\n`);
  const b = await chromium.launch(), p = await b.newPage();
  const shot = async (w, h, size, bg, radius, out) => {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<body style="margin:0;background:transparent"><div style="width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;border-radius:${radius};background:${bg}">${mark(size)}</div>`);
    await p.screenshot({ path: out, omitBackground: true });
  };
  const web = f => path.join(root, 'assets', f), droid = f => path.join(res, f);
  await shot(192, 192, 158, FELT, '18%', web('icon-192.png'));
  await shot(512, 512, 420, FELT, '18%', web('icon-512.png'));
  await shot(512, 512, 330, FELT, '0', web('icon-maskable.png'));
  for (const [d, k] of Object.entries(DPI)) {
    await shot(108 * k, 108 * k, 60 * k, 'transparent', '0', droid(`mipmap-${d}/ic_launcher_foreground.png`));
    await shot(48 * k, 48 * k, 39 * k, FELT, '20%', droid(`mipmap-${d}/ic_launcher.png`));
    await shot(48 * k, 48 * k, 33 * k, FELT, '50%', droid(`mipmap-${d}/ic_launcher_round.png`));
    await shot(320 * k, 480 * k, 110 * k, FELT, '0', droid(`drawable-port-${d}/splash.png`));
    await shot(480 * k, 320 * k, 110 * k, FELT, '0', droid(`drawable-land-${d}/splash.png`));
  }
  await shot(480, 320, 110, FELT, '0', droid('drawable/splash.png'));
  await b.close();
})();
