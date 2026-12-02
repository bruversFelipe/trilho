import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from './lambda.js';

// Formato de evento de uma Lambda Function URL (payload 2.0).
function event(method, path, { body, headers = {} } = {}) {
  return {
    version: '2.0',
    rawPath: path,
    rawQueryString: '',
    headers: { host: 'x.lambda-url.us-east-1.on.aws', ...headers },
    requestContext: { http: { method, path, sourceIp: '127.0.0.1' } },
    body,
    isBase64Encoded: false,
  };
}

const connected = async () => {};

test('GET /health responde pela Lambda', async () => {
  const res = await createHandler(connected)(event('GET', '/health'), {});
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), { ok: true });
});

test('preflight OPTIONS responde com CORS', async () => {
  const res = await createHandler(connected)(
    event('OPTIONS', '/tasks', {
      headers: { origin: 'https://trilho.me', 'access-control-request-method': 'PUT' },
    }),
    {}
  );
  assert.equal(res.statusCode, 204);
  assert.equal(res.headers['access-control-allow-origin'], '*');
});

test('corpo JSON do POST chega ao Express', async () => {
  const body = JSON.stringify({ name: '!!!', password: 'x' });
  const res = await createHandler(connected)(
    event('POST', '/auth/register', {
      body,
      headers: { 'content-type': 'application/json', 'content-length': String(body.length) },
    }),
    {}
  );
  assert.equal(res.statusCode, 400);
  assert.deepEqual(JSON.parse(res.body), { error: 'nome invalido' });
});

test('conecta uma vez so entre invocacoes', async () => {
  let calls = 0;
  const handler = createHandler(async () => { calls += 1; });
  await handler(event('GET', '/health'), {});
  await handler(event('GET', '/health'), {});
  assert.equal(calls, 1);
});

test('falha de conexao nao fica em cache', async () => {
  let calls = 0;
  const handler = createHandler(async () => {
    calls += 1;
    if (calls === 1) throw new Error('atlas fora');
  });
  await assert.rejects(handler(event('GET', '/health'), {}), /atlas fora/);
  const res = await handler(event('GET', '/health'), {});
  assert.equal(res.statusCode, 200);
  assert.equal(calls, 2);
});
