import test from 'node:test';
import assert from 'node:assert/strict';

// Teste le contrat HTTP à travers l'adaptateur Lambda, sans port réseau,
// sans clé, sans compte AWS et sans appel payant.
process.env.USE_S3 = 'false';
const { handler } = await import('../dist/lambda.js');

async function request(method, url, body) {
  return handler({
    version: '2.0', routeKey: '$default', rawPath: url, rawQueryString: '',
    headers: { 'content-type': 'application/json', host: 'localhost' },
    requestContext: {
      accountId: 'local', apiId: 'local', domainName: 'localhost',
      requestId: 'test', routeKey: '$default', stage: '$default',
      http: { method, path: url, protocol: 'HTTP/1.1', sourceIp: '127.0.0.1', userAgent: 'test' },
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    isBase64Encoded: false,
  }, {});
}

test('health traverse API Gateway v2 -> adaptateur -> Express sans OpenAI', async () => {
  const result = await request('GET', '/health');
  assert.equal(result.statusCode, 200);
  assert.deepEqual(JSON.parse(result.body), { status: 'healthy', use_s3: false });
});

test('les messages invalides sont refusés avant tout appel à un service', async () => {
  for (const body of [null, [], {}, { message: '  ' }, { message: 42 }, { message: 'x'.repeat(4001) }]) {
    assert.equal((await request('POST', '/chat', body)).statusCode, 400);
  }
});

test('un session_id ne peut pas traverser les répertoires', async () => {
  const result = await request('POST', '/chat', { message: 'Bonjour', session_id: '../../.env' });
  assert.equal(result.statusCode, 400);
});

test('une route inconnue renvoie une erreur JSON', async () => {
  const result = await request('GET', '/inconnue');
  assert.equal(result.statusCode, 404);
  assert.deepEqual(JSON.parse(result.body), { detail: 'Route introuvable.' });
});
