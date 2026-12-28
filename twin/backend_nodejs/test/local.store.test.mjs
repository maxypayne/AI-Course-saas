import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../dist/config.js';
import { LocalConversationStore } from '../dist/storage/local.store.js';

async function prepareStore(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'twin-memory-'));
  const previousDirectory = config.memoryDir;
  config.memoryDir = path.join(directory, 'memory');
  t.after(async () => {
    config.memoryDir = previousDirectory;
    await rm(directory, { recursive: true, force: true });
  });
  return new LocalConversationStore();
}

test('N3 conserve les messages entre deux instances et remplace un historique', async t => {
  const store = await prepareStore(t);
  const id = randomUUID();
  assert.deepEqual(await store.load(id), []);
  const messages = [
    { role: 'user', content: 'Bonjour', timestamp: '2026-12-28T10:00:00.000Z' },
    { role: 'assistant', content: 'Bienvenue', timestamp: '2026-12-28T10:00:01.000Z' },
  ];
  await store.save(id, messages);
  assert.deepEqual(await new LocalConversationStore().load(id), messages);
  await store.save(id, []);
  assert.deepEqual(await store.load(id), []);
  assert.deepEqual(await readdir(config.memoryDir), [`${id}.json`]);
});

test('N3 refuse les identifiants invalides en lecture et écriture', async t => {
  const store = await prepareStore(t);
  await assert.rejects(store.load('../secret'), /UUID/);
  await assert.rejects(store.save('../secret', []), /UUID/);
});

test('N3 signale les historiques corrompus et les erreurs de lecture', async t => {
  const store = await prepareStore(t);
  const id = randomUUID();
  await mkdir(config.memoryDir);
  const file = path.join(config.memoryDir, `${id}.json`);
  await writeFile(file, '{');
  await assert.rejects(store.load(id), SyntaxError);
  for (const value of [{}, [null], [{ role: 'system', content: '', timestamp: '2026-12-28' }],
    [{ role: 'user', content: 42, timestamp: '2026-12-28' }],
    [{ role: 'user', content: 'Bonjour', timestamp: 'invalide' }]]) {
    await writeFile(file, JSON.stringify(value));
    await assert.rejects(store.load(id), /Historique local invalide/);
  }
  await rm(file);
  await mkdir(file);
  await assert.rejects(store.load(id), { code: 'EISDIR' });
});

test('N3 nettoie le temporaire si le renommage échoue', async t => {
  const store = await prepareStore(t);
  const id = randomUUID();
  await mkdir(path.join(config.memoryDir, `${id}.json`), { recursive: true });
  await assert.rejects(store.save(id, []));
  assert.deepEqual(await readdir(config.memoryDir), [`${id}.json`]);
});
