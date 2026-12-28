import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../dist/config.js';
import { loadResources } from '../dist/services/resources.service.js';

// Données fictives : ces tests ne lisent ni ne modifient twin/data.
async function prepareResources(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'twin-resources-'));
  const previousDirectory = config.dataDir;
  config.dataDir = directory;
  t.after(async () => {
    config.dataDir = previousDirectory;
    await rm(directory, { recursive: true, force: true });
  });
  await Promise.all([
    writeFile(path.join(directory, 'facts.json'), JSON.stringify({ full_name: 'Camille Exemple', name: 'Camille' })),
    writeFile(path.join(directory, 'summary.txt'), 'Développement web.'),
    writeFile(path.join(directory, 'style.txt'), 'Clair et concis.'),
  ]);
  return directory;
}

test('N1 charge les quatre ressources et décode les faits', async t => {
  const directory = await prepareResources(t);
  await writeFile(path.join(directory, 'linkedin.txt'), 'Expérience professionnelle.');
  assert.deepEqual(await loadResources(), {
    facts: { full_name: 'Camille Exemple', name: 'Camille' },
    summary: 'Développement web.',
    style: 'Clair et concis.',
    linkedin: 'Expérience professionnelle.',
  });
});

test('N1 accepte uniquement l’absence du fichier LinkedIn facultatif', async t => {
  await prepareResources(t);
  assert.equal((await loadResources()).linkedin, 'Profil non fourni');
});

test('N1 signale un fichier obligatoire absent', async t => {
  const directory = await prepareResources(t);
  await rm(path.join(directory, 'summary.txt'));
  await assert.rejects(loadResources, { code: 'ENOENT' });
});

test('N1 refuse un JSON corrompu', async t => {
  const directory = await prepareResources(t);
  await writeFile(path.join(directory, 'facts.json'), '{');
  await assert.rejects(loadResources, SyntaxError);
});

test('N1 vérifie la structure et les champs obligatoires des faits', async t => {
  const directory = await prepareResources(t);
  for (const facts of [null, [], 'texte', {}, { full_name: 42, name: 'Camille' }, { full_name: 'Camille Exemple', name: '  ' }]) {
    await writeFile(path.join(directory, 'facts.json'), JSON.stringify(facts));
    await assert.rejects(loadResources, /facts\.json/);
  }
});

test('N1 propage les erreurs LinkedIn autres que ENOENT', async t => {
  const directory = await prepareResources(t);
  await mkdir(path.join(directory, 'linkedin.txt'));
  await assert.rejects(loadResources, { code: 'EISDIR' });
});
