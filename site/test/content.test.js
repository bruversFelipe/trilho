import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const home = read('index.html');
const privacy = read('privacidade.html');
const flat = (html) => html.replace(/\s+/g, ' ');

test('one H1 with the agreed headline and support line', () => {
  assert.equal(home.match(/<h1[\s>]/g).length, 1);
  const text = flat(home.replace(/<[^>]+>/g, ' '));
  assert.ok(text.includes('Tudo o que você tem pra fazer, num lugar só.'));
  assert.ok(text.includes('Pendências, tarefas e os compromissos do Google Agenda na mesma semana.'));
});

test('sections come in the agreed order', () => {
  const ids = [...home.matchAll(/<(?:section|footer)[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['topo', 'pendencias', 'semana', 'metas', 'celular', 'perguntas', 'fim']);
});

test('the buttons open the app, signup straight in signup mode', () => {
  assert.match(home, /href="https:\/\/app\.trilho\.me\/\?criar"[^>]*>\s*Criar conta/);
  assert.match(home, /href="https:\/\/app\.trilho\.me\/"[^>]*>\s*Entrar/);
});

test('portuguese pages with a contact, and no promise of sync', () => {
  for (const page of [home, privacy]) {
    assert.match(page, /<html lang="pt-BR">/);
    assert.ok(page.includes('contato@trilho.me'));
    assert.doesNotMatch(page, /sincroniz/i);
    assert.ok(!page.includes('—'), 'no em-dash');
  }
});

test('keeps serving the logo the reset e-mail points to', () => {
  assert.ok(existsSync(new URL('../public/logo-email.png', import.meta.url)));
});
