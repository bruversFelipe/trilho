import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const css = read('src/styles.css');
const html = read('index.html');

test('nothing is hidden unless the motion script is running', () => {
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/(?<![-\w])opacity:\s*0(?![.\d])|scaleX\(0\)/.test(body)) {
      for (const part of selector.split(',')) assert.match(part.trim(), /^(\.js |from$|0%$)/, part.trim());
    }
  }
});

test('motion is opt-in, skipped for reduced motion, and recovers if the script fails', () => {
  assert.match(html, /prefers-reduced-motion: no-preference/);
  assert.match(html, /classList\.remove\('js'\)/);
  assert.match(html, /<script type="module" src="\/src\/main\.js"><\/script>/);
});

test('only transform and opacity are animated', () => {
  assert.doesNotMatch(css, /transition:\s*all/);
  for (const [, list] of css.matchAll(/transition:\s*([^;]+);/g)) {
    for (const item of list.split(/,(?![^(]*\))/)) assert.match(item.trim(), /^(transform|opacity|none)\b/, item);
  }
});

test('the year goals are real text with their progress', () => {
  assert.match(html, /Ler 12 livros[\s\S]*?3\/5/);
  assert.match(html, /Tirar o inglês do papel[\s\S]*?1\/4/);
  assert.ok(!html.includes('metas-ano'));
});
