import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidNewPassword, loginFilter, normalizeEmail } from './account.js';
import User from '../models/User.js';

test('normalizes the e-mail and rejects what is not one', () => {
  assert.equal(normalizeEmail('  Ana@Exemplo.COM '), 'ana@exemplo.com');
  for (const bad of ['', undefined, 'ana', 'ana@x', 'a b@x.com', {}]) assert.equal(normalizeEmail(bad), null);
});

test('new passwords need 6 characters', () => {
  assert.equal(isValidNewPassword('12345'), false);
  assert.equal(isValidNewPassword('123456'), true);
  assert.equal(isValidNewPassword(123456), false);
});

test('login accepts username or e-mail', () => {
  assert.deepEqual(loginFilter(' Ana@Exemplo.com '), { email: 'ana@exemplo.com' });
  assert.deepEqual(loginFilter(' Ana-Souza '), { username: 'ana-souza' });
});

test('accounts without e-mail never collide on the unique index', () => {
  const [, options] = User.schema.indexes().find(([fields]) => fields.email);
  assert.equal(options.unique, true);
  assert.deepEqual(options.partialFilterExpression, { email: { $type: 'string' } });
  assert.equal(new User({ name: 'a', username: 'a', passwordHash: 'h' }).email, undefined);
});

test('a huge crafted e-mail is rejected quickly', () => {
  const start = performance.now();
  assert.equal(normalizeEmail(`a@${'.'.repeat(60_000)} x`), null);
  assert.equal(normalizeEmail(`${'a'.repeat(250)}@x.com`), null); // over the 254 limit
  assert.ok(performance.now() - start < 100);
});
