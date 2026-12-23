// Assemble www/. `node scripts/build.mjs` : le site (jeu + Académie). `node scripts/build.mjs app` : l'app des
// stores, sans l'Académie, sans service worker ni clé de test.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const app = process.argv[2] === 'app', out = 'www';
await rm(out, { recursive: true, force: true });
await mkdir(out);
for (const f of ['index.html', 'icon.svg', 'css', 'src', 'assets', ...(app ? [] : ['manifest.json', 'academie'])]) {
  await cp(f, path.join(out, f), { recursive: true, filter: s => !s.includes(path.join('academie', 'tests')) });
}

if (app) {
  const cfg = path.join(out, 'src/config.js'), s = await readFile(cfg, 'utf8');
  await writeFile(cfg, s.replace("TARGET = 'web'", "TARGET = 'app'").replace('ACADEMY = true', 'ACADEMY = false'));
  const idx = path.join(out, 'index.html'), h = await readFile(idx, 'utf8');
  await writeFile(idx, h.replace('<link rel="manifest" href="manifest.json">\n', ''));
} else {
  const files = [];
  const walk = async d => { for (const e of await readdir(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? await walk(p) : files.push(p); } };
  await walk(out);
  files.sort();
  const h = createHash('sha256');
  for (const f of files) h.update(f).update(await readFile(f));
  const list = files.map(f => path.relative(out, f).split(path.sep).join('/'));
  const sw = (await readFile('sw.js', 'utf8')).replace('__VERSION__', h.digest('hex').slice(0, 12)).replace("['./']", JSON.stringify(['./', ...list]));
  await writeFile(path.join(out, 'sw.js'), sw);
}
console.log(`www/ prêt (${app ? 'application' : 'site'})`);
