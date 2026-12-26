// Assemble www/. `node scripts/build.mjs` : le site. `node scripts/build.mjs app` : l'application des stores,
// sans service worker ni clé de test.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const app = process.argv[2] === 'app', out = 'www';
/** Remplace un texte qui doit exister : une construction silencieusement fausse serait pire qu'un échec. */
async function swap(file, from, to) {
  const s = await readFile(file, 'utf8');
  if (!s.includes(from)) throw new Error(`${file} : « ${from} » introuvable`);
  await writeFile(file, s.replace(from, to));
}
await rm(out, { recursive: true, force: true });
await mkdir(out);
for (const f of ['index.html', 'icon.svg', 'css', 'src', 'assets', ...(app ? [] : ['manifest.json'])]) await cp(f, path.join(out, f), { recursive: true });

if (app) {
  await swap(path.join(out, 'src/config.js'), "TARGET = 'web'", "TARGET = 'app'");
  await swap(path.join(out, 'index.html'), '<link rel="manifest" href="manifest.json">\n', '');
} else {
  const files = [];
  const walk = async d => { for (const e of await readdir(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? await walk(p) : files.push(p); } };
  await walk(out);
  files.sort();
  const h = createHash('sha256');
  for (const f of files) h.update(f).update(await readFile(f));
  // les musiques (15 Mo) ne se téléchargent qu'à l'écoute
  const list = files.map(f => path.relative(out, f).split(path.sep).join('/')).filter(f => !f.startsWith('assets/music/'));
  await cp('sw.js', path.join(out, 'sw.js'));
  await swap(path.join(out, 'sw.js'), '__VERSION__', h.digest('hex').slice(0, 12));
  await swap(path.join(out, 'sw.js'), "['./']", JSON.stringify(['./', ...list]));
}
console.log(`www/ prêt (${app ? 'application' : 'site'})`);
