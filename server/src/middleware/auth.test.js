import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createRequireAuth } from './auth.js';

process.env.JWT_SECRET = 'test-secret';

async function run(payload, findVersion) {
  const token = jwt.sign(payload, 'test-secret');
  const req = { headers: { authorization: `Bearer ${token}` } };
  const out = { status: null, nextArg: 'not called', req };
  const res = { status(code) { out.status = code; return this; }, json() {} };
  await createRequireAuth(findVersion)(req, res, (err) => { out.nextArg = err; });
  return out;
}

test('a token from before versions passes while the version is 0', async () => {
  const out = await run({ sub: 'u1' }, async () => 0);
  assert.equal(out.nextArg, undefined);
  assert.equal(out.req.userId, 'u1');
});

test('an old version or a missing account gets 401', async () => {
  assert.equal((await run({ sub: 'u1', v: 0 }, async () => 1)).status, 401);
  assert.equal((await run({ sub: 'u1' }, async () => null)).status, 401);
});

test('a database error is not a 401', async () => {
  const boom = new Error('atlas fora');
  const out = await run({ sub: 'u1' }, async () => { throw boom; });
  assert.equal(out.status, null);
  assert.equal(out.nextArg, boom);
});
