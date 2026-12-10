import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const config = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('clean urls, matching the canonical of the privacy page', () => {
  assert.equal(config('../vercel.json').cleanUrls, true);
});

test('reset links already sent keep working from trilho.me', () => {
  const redirect = config('../vercel.json').redirects.find((r) => r.source === '/');
  assert.deepEqual(redirect.has, [{ type: 'query', key: 'reset' }]);
  assert.equal(redirect.destination, 'https://app.trilho.me/'); // Vercel carries the query over
  assert.equal(redirect.permanent, false);
});

test('only the app host is hidden from search engines', () => {
  const [rule] = config('../../client/vercel.json').headers;
  assert.deepEqual(rule.has, [{ type: 'host', value: 'app.trilho.me' }]);
  assert.deepEqual(rule.headers, [{ key: 'X-Robots-Tag', value: 'noindex' }]);
});
