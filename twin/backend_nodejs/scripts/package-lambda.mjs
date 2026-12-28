import { build } from 'esbuild';
import { mkdir, rm, copyFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = path.join(root, '.build', 'lambda');
const archive = path.join(root, '.build', 'lambda.zip');
await rm(destination, { recursive: true, force: true });
await rm(archive, { force: true });
await mkdir(path.join(destination, 'data'), { recursive: true });

await build({
  entryPoints: [path.join(root, 'src', 'lambda.ts')],
  outfile: path.join(destination, 'index.cjs'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  minify: false,
  sourcemap: false,
});

// Liste explicite : ni .env, ni conversations, ni autres fichiers personnels.
const dataDir = path.resolve(root, process.env.DATA_DIR ?? '../data');
for (const name of ['facts.json', 'summary.txt', 'style.txt']) {
  await copyFile(path.join(dataDir, name), path.join(destination, 'data', name));
}
try {
  await access(path.join(dataDir, 'linkedin.txt'));
  await copyFile(path.join(dataDir, 'linkedin.txt'), path.join(destination, 'data', 'linkedin.txt'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  console.log('linkedin.txt absent : le contexte LinkedIn sera facultatif.');
}

// zip est présent par défaut sur macOS ; aucune interpolation shell.
execFileSync('zip', ['-q', '-r', archive, 'index.cjs', 'data'], { cwd: destination });
console.log(`Archive créée : ${archive}`);
console.log('Handler AWS : index.handler. Les TODO doivent être terminés avant le déploiement.');
