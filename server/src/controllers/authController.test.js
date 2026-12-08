import { test, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { createHash } from 'node:crypto';
import { changePassword, forgotPassword, resetPassword, updateMe } from './authController.js';

process.env.JWT_SECRET = 'test-secret';
afterEach(() => mock.restoreAll());

const response = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});

// The account the controller loads; save() only records that it happened.
function account(fields = {}) {
  const user = new User({ name: 'Ana', username: 'ana', passwordHash: bcrypt.hashSync('senha-atual', 4), ...fields });
  user.save = mock.fn(async () => user);
  mock.method(User, 'findById', async () => user);
  mock.method(User, 'findOne', async () => null);
  return user;
}

async function call(handler, body) {
  const res = response();
  await handler({ userId: 'u1', body }, res);
  return res;
}

test('the first e-mail needs no password', async () => {
  account();
  const res = await call(updateMe, { email: ' Ana@X.com ' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.email, 'ana@x.com');
});

test('changing the e-mail needs the current password, and a wrong one is 400', async () => {
  const user = account({ email: 'ana@x.com' });
  assert.equal((await call(updateMe, { email: 'b@x.com' })).statusCode, 400);
  assert.equal((await call(updateMe, { email: 'b@x.com', currentPassword: 'errada' })).statusCode, 400);
  assert.equal(user.save.mock.callCount(), 0);
  assert.equal((await call(updateMe, { email: 'b@x.com', currentPassword: 'senha-atual' })).body.email, 'b@x.com');
});

test('changing the name never changes the username', async () => {
  account({ email: 'ana@x.com' });
  const res = await call(updateMe, { name: 'Ana Souza', username: 'outro' });
  assert.equal(res.body.name, 'Ana Souza');
  assert.equal(res.body.username, 'ana');
});

test('rejects empty name, bad e-mail and an e-mail in use', async () => {
  account();
  assert.equal((await call(updateMe, { name: '  ' })).statusCode, 400);
  assert.equal((await call(updateMe, { email: 'nao' })).statusCode, 400);
  User.findOne.mock.mockImplementation(async () => ({ _id: 'other' }));
  assert.equal((await call(updateMe, { email: 'b@x.com' })).statusCode, 409);
});

test('password change checks the current one and bumps the version', async () => {
  const user = account({ reset: { tokenHash: 'h' } });
  assert.equal((await call(changePassword, { currentPassword: 'errada', newPassword: '123456' })).statusCode, 400);
  assert.equal((await call(changePassword, { currentPassword: 'senha-atual', newPassword: '12345' })).statusCode, 400);
  const res = await call(changePassword, { currentPassword: 'senha-atual', newPassword: '123456' });
  assert.equal(jwt.verify(res.body.token, 'test-secret').v, 1);
  assert.equal(bcrypt.compareSync('123456', user.passwordHash), true);
  assert.equal(user.reset?.tokenHash, undefined);
});

test('forgot answers ok for an unknown account and sends nothing', async () => {
  mock.method(User, 'findOneAndUpdate', async () => null);
  const send = mock.method(globalThis, 'fetch', async () => new Response('{}'));
  const res = await call(forgotPassword, { identifier: 'ninguem' });
  assert.deepEqual(res.body, { ok: true });
  assert.equal(send.mock.callCount(), 0);
});

test('forgot sends a link whose hash is what got stored, at most once a minute', async () => {
  const claim = mock.method(User, 'findOneAndUpdate', async () => ({ _id: 'u1', name: 'Ana', email: 'ana@x.com' }));
  const send = mock.method(globalThis, 'fetch', async () => new Response('{}'));
  await call(forgotPassword, { identifier: ' Ana@X.com ' });
  const [filter, update] = claim.mock.calls[0].arguments;
  assert.equal(filter.email, 'ana@x.com');
  const cutoff = filter.$or[1]['reset.sentAt'].$lt;
  assert.ok(Math.abs(Date.now() - 60_000 - cutoff.getTime()) < 5000);
  const token = JSON.parse(send.mock.calls[0].arguments[1].body).text.match(/reset=([0-9a-f]{64})/)[1];
  assert.equal(update.reset.tokenHash, createHash('sha256').update(token).digest('hex'));
});

test('forgot answers ok when sending fails and frees a new attempt', async () => {
  mock.method(User, 'findOneAndUpdate', async () => ({ _id: 'u1', name: 'Ana', email: 'ana@x.com' }));
  mock.method(globalThis, 'fetch', async () => new Response('x', { status: 500 }));
  mock.method(console, 'error', () => {});
  const clear = mock.method(User, 'updateOne', async () => {});
  const res = await call(forgotPassword, { identifier: 'ana' });
  assert.deepEqual(res.body, { ok: true });
  assert.deepEqual(clear.mock.calls[0].arguments[1], { $unset: { reset: 1 } });
});

test('an unknown, used or expired link is 400', async () => {
  const find = mock.method(User, 'findOneAndUpdate', async () => null);
  const res = await call(resetPassword, { token: 'abc', password: '123456' });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error, 'Link invalido ou expirado');
  const [filter, update] = find.mock.calls[0].arguments;
  assert.equal(filter['reset.tokenHash'], createHash('sha256').update('abc').digest('hex'));
  assert.ok(filter['reset.expiresAt'].$gt instanceof Date);
  assert.deepEqual(update.$unset, { reset: 1 });
  assert.deepEqual(update.$inc, { passwordVersion: 1 });
});
