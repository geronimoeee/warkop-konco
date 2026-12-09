/* global __dirname */
// Vercel tidak mengunggah folder bernama node_modules, padahal Expo menaruh sebagian
// gambar dan huruf di dist/assets/node_modules. Folder itu diganti nama setelah export.
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
const lama = path.join(dist, 'assets', 'node_modules');
if (!fs.existsSync(lama)) process.exit(0);
// disalin lalu dihapus: di Windows, rename folder sering ditolak (EPERM)
fs.cpSync(lama, path.join(dist, 'assets', 'vendor'), { recursive: true });
fs.rmSync(lama, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });

const telusuri = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? telusuri(path.join(d, e.name)) : [path.join(d, e.name)]));
let n = 0;
for (const f of telusuri(dist).filter((x) => /\.(js|html|json|css)$/.test(x))) {
  const s = fs.readFileSync(f, 'utf8');
  if (!s.includes('assets/node_modules')) continue;
  fs.writeFileSync(f, s.split('assets/node_modules').join('assets/vendor'));
  n++;
}
console.log(`aset dipindah ke assets/vendor, ${n} file disesuaikan`);
