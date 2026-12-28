import test from 'node:test';
import assert from 'node:assert/strict';
import { Completions } from 'openai/resources/chat/completions';
import { config } from '../dist/config.js';
import { generateReply } from '../dist/services/openai.service.js';

function prepareClient(t, implementation) {
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key-not-a-real-secret';
  t.after(() => {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  });
  return t.mock.method(Completions.prototype, 'create', implementation);
}

test('N4 transmet le système, les dix derniers messages sans timestamp et la question', async t => {
  const create = prepareClient(t, async function (request) {
    assert.equal(this._client.timeout, 20_000);
    assert.equal(this._client.maxRetries, 0);
    return { choices: [{ message: { content: '  Bonjour !  ' } }] };
  });
  const history = Array.from({ length: 12 }, (_, index) => ({
    role: index % 2 ? 'assistant' : 'user',
    content: `Message ${index}`,
    timestamp: '2026-12-28T10:00:00.000Z',
  }));
  const originalHistory = structuredClone(history);
  assert.equal(await generateReply('Consignes', history, 'Question'), 'Bonjour !');
  assert.deepEqual(create.mock.calls[0].arguments[0], {
    model: config.openaiModel,
    messages: [
      { role: 'system', content: 'Consignes' },
      ...history.slice(-10).map(({ role, content }) => ({ role, content })),
      { role: 'user', content: 'Question' },
    ],
    max_completion_tokens: 500,
  });
  assert.deepEqual(history, originalHistory);
});

test('N4 refuse une réponse absente ou vide', async t => {
  let response;
  prepareClient(t, async () => response);
  for (response of [
    { choices: [] },
    { choices: [{ message: { content: null } }] },
    { choices: [{ message: { content: '  ' } }] },
  ]) {
    await assert.rejects(generateReply('Consignes', [], 'Question'), /réponse vide/);
  }
});

test('N4 propage les erreurs du SDK au gestionnaire serveur', async t => {
  const failure = new Error('API indisponible');
  prepareClient(t, async () => { throw failure; });
  await assert.rejects(generateReply('Consignes', [], 'Question'), error => error === failure);
});

test('N4 refuse une clé absente avant tout appel API', async t => {
  const create = prepareClient(t, async () => assert.fail('Appel API inattendu'));
  delete process.env.OPENAI_API_KEY;
  await assert.rejects(generateReply('Consignes', [], 'Question'), /OPENAI_API_KEY/);
  assert.equal(create.mock.callCount(), 0);
});
