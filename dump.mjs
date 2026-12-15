import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const outName = 'tutta_sorgente_attuale.txt';
const outPath = path.join(rootDir, outName);

const allowedExt = new Set(['.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.json', '.md']);
const ignoredDirs = new Set([
  'node_modules',
  'dist',
  'build',
  '.git',
  '.vite',
  '.next',
  'cassetto_documentale',
]);
const ignoredFiles = new Set([outName, 'tutta_sorgente.txt', 'package-lock.json']);

const collected = [];

function walk(currentDir) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (ignoredDirs.has(entry.name)) continue;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (entry.isFile()) {
      if (ignoredFiles.has(entry.name)) continue;
      if (entry.name.endsWith('.jms')) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (allowedExt.has(ext)) {
        collected.push(fullPath);
      }
    }
  }
}

walk(rootDir);
collected.sort();

const chunks = collected.map((filePath) => {
  const relPath = path.relative(rootDir, filePath).replaceAll('\\', '/');
  const content = fs.readFileSync(filePath, 'utf8');
  return [
    '================================================================================',
    `FILE: ${relPath}`,
    '================================================================================',
    content,
    '',
  ].join('\n');
});

fs.writeFileSync(outPath, chunks.join('\n'), 'utf8');
console.log(`Creato ${outName} con ${collected.length} file.`);