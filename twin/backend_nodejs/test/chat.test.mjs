import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Completions } from 'openai/resources/chat/completions';

process.env.USE_S3 = 'false';
const { config } = await import('../dist/config.js');
const { chat } = await import('../dist/services/chat.service.js');
const { conversationStore } = await import('../dist/storage/index.js');

async function prepareChat(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'twin-chat-'));
  const previous = { dataDir: config.dataDir, memoryDir: config.memoryDir };
  const previousKey = process.env.OPENAI_API_KEY;
  config.dataDir = path.join(directory, 'data');
  config.memoryDir = path.join(directory, 'memory');
  process.env.OPENAI_API_KEY = 'test-key-not-a-real-secret';
  t.after(async () => {
    Object.assign(config, previous);
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
    await rm(directory, { recursive: true, force: true });
  });
  await mkdir(config.dataDir);
  await Promise.all([
    writeFile(path.join(config.dataDir, 'facts.json'), JSON.stringify({ full_name: 'Camille Exemple', name: 'Camille' })),
    writeFile(path.join(config.dataDir, 'summary.txt'), 'Développement web.'),
    writeFile(path.join(config.dataDir, 'style.txt'), 'Concis.'),
  ]);
  return t.mock.method(Completions.prototype, 'create', async () => ({
    choices: [{ message: { content: 'Réponse de test' } }],
  }));
}

test('N5 crée une session puis réutilise son historique et son contexte', async t => {
  const create = await prepareChat(t);
  const first = await chat({ message: 'Bonjour' });
  assert.equal(first.response, 'Réponse de test');
  assert.match(first.session_id, /^[0-9a-f-]{36}$/);
  assert.match(create.mock.calls[0].arguments[0].messages[0].content, /Camille Exemple/);
  const second = await chat({ message: 'Ma question précédente ?', session_id: first.session_id });
  assert.equal(second.session_id, first.session_id);
  assert.deepEqual(create.mock.calls[1].arguments[0].messages.slice(1), [
    { role: 'user', content: 'Bonjour' },
    { role: 'assistant', content: 'Réponse de test' },
    { role: 'user', content: 'Ma question précédente ?' },
  ]);
  const history = await conversationStore.load(first.session_id);
  assert.equal(history.length, 4);
  assert.ok(history.every(message => Number.isFinite(Date.parse(message.timestamp))));
});

test('N5 conserve uniquement les 100 derniers messages', async t => {
  await prepareChat(t);
  const id = randomUUID();
  const history = Array.from({ length: 100 }, (_, index) => ({
    role: index % 2 ? 'assistant' : 'user', content: `Message ${index}`,
    timestamp: '2026-12-28T10:00:00.000Z',
  }));
  await conversationStore.save(id, history);
  await chat({ message: 'Suite', session_id: id });
  const saved = await conversationStore.load(id);
  assert.equal(saved.length, 100);
  assert.deepEqual(saved.slice(0, 98), history.slice(2));
  assert.equal(saved[98].content, 'Suite');
  assert.equal(saved[99].content, 'Réponse de test');
});

test('N5 préserve le fichier si OpenAI échoue ou répond vide', async t => {
  const create = await prepareChat(t);
  const id = randomUUID();
  await conversationStore.save(id, []);
  const file = path.join(config.memoryDir, `${id}.json`);
  const before = await readFile(file, 'utf8');
  create.mock.mockImplementation(async () => { throw new Error('API indisponible'); });
  await assert.rejects(chat({ message: 'Bonjour', session_id: id }), /API indisponible/);
  assert.equal(await readFile(file, 'utf8'), before);
  create.mock.mockImplementation(async () => ({ choices: [] }));
  await assert.rejects(chat({ message: 'Bonjour', session_id: id }), /réponse vide/);
  assert.equal(await readFile(file, 'utf8'), before);
});

test('N5 propage un échec de sauvegarde', async t => {
  await prepareChat(t);
  t.mock.method(conversationStore, 'save', async () => { throw new Error('Stockage indisponible'); });
  await assert.rejects(chat({ message: 'Bonjour' }), /Stockage indisponible/);
});
