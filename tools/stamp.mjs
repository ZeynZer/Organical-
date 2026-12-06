// Versionne les modules dans index.html (carte d'import) : chaque fichier reçoit l'empreinte de son contenu.
// GitHub Pages garde chaque fichier dix minutes en cache, indépendamment des autres : sans empreinte, un navigateur
// peut mélanger d'anciens et de nouveaux modules après une mise à jour, et le jeu ne démarre plus.
// À lancer avant chaque commit qui touche src/ ou vendor/ : node tools/stamp.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const h = (f) => createHash('sha1').update(readFileSync(join(root, f))).digest('hex').slice(0, 8);
const files = ['src', 'vendor'].flatMap((d) => readdirSync(join(root, d)).filter((f) => f.endsWith('.js')).sort().map((f) => `${d}/${f}`));
const map = Object.fromEntries(files.map((f) => [`./${f}`, `./${f}?v=${h(f)}`]));
// Préchargement des modules du démarrage (le labo 3D et son moteur restent chargés à la demande).
const pre = files.filter((f) => f.startsWith('src/') && f !== 'src/lab3d.js').map((f) => `<link rel="modulepreload" href="${map['./' + f]}">`).join('');
const block = `<!-- modules:start -->\n<script type="importmap">${JSON.stringify({ imports: map })}</script>\n${pre}\n<script type="module" src="${map['./src/main.js']}"></script>\n<!-- modules:end -->`;
const p = join(root, 'index.html');
let html = readFileSync(p, 'utf8');
const re = /<!-- modules:start -->[\s\S]*?<!-- modules:end -->/;
if (re.test(html)) html = html.replace(re, block);
else html = html.replace('<script type="module" src="src/main.js"></script>', block);
writeFileSync(p, html);
console.log(`${files.length} modules versionnés`);
