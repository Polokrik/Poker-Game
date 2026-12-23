// Icônes et écran de démarrage Android, dessinés depuis le logo du jeu. Demande Playwright.
// Usage : node scripts/android-icons.cjs
const { chromium } = require('playwright');
const path = require('path');
const root = path.join(__dirname, '..'), res = path.join(root, 'android/app/src/main/res');
const DPI = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

(async () => {
  const { logo } = await import('file://' + path.join(root, 'src/ui/art.js'));
  const b = await chromium.launch(), p = await b.newPage();
  const shot = async (w, h, size, bg, radius, out) => {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<body style="margin:0;background:transparent"><div style="width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;border-radius:${radius};background:${bg}">${logo(size)}</div>`);
    await p.screenshot({ path: path.join(res, out), omitBackground: true });
  };
  const felt = 'radial-gradient(circle at 50% 35%,#3fa24a,#14532a)';
  for (const [d, k] of Object.entries(DPI)) {
    await shot(108 * k, 108 * k, 60 * k, 'transparent', '0', `mipmap-${d}/ic_launcher_foreground.png`);
    await shot(48 * k, 48 * k, 38 * k, felt, '20%', `mipmap-${d}/ic_launcher.png`);
    await shot(48 * k, 48 * k, 32 * k, felt, '50%', `mipmap-${d}/ic_launcher_round.png`);
    await shot(320 * k, 480 * k, 92 * k, '#000', '0', `drawable-port-${d}/splash.png`);
    await shot(480 * k, 320 * k, 92 * k, '#000', '0', `drawable-land-${d}/splash.png`);
  }
  await shot(480, 320, 92, '#000', '0', 'drawable/splash.png');
  await b.close();
})();
