import fs from 'node:fs';
import path from 'node:path';
const out = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  if (['node_modules', '.git', 'dist'].includes(e.name)) return;
  const p = path.join(d, e.name);
  e.isDirectory() ? walk(p) : /\.(ts|tsx|css)$/.test(e.name) && out.push(`\n=== ${p} ===\n` + fs.readFileSync(p, 'utf8'));
});
walk('src');
fs.writeFileSync('tutta_sorgente.txt', out.join('\n'));
console.log('FATTO - BYTE:', fs.statSync('tutta_sorgente.txt').size);