import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendResetEmail } from './mailer.js';

const message = { to: 'ana@x.com', name: 'Ana', link: 'https://trilho.me/?reset=abc' };

test('sends the link through Resend', async () => {
  process.env.RESEND_SECRET = 're_secret';
  let url, options;
  await sendResetEmail(message, async (u, o) => { url = u; options = o; return new Response('{}'); });
  assert.equal(url, 'https://api.resend.com/emails');
  assert.equal(options.headers.Authorization, 'Bearer re_secret');
  const body = JSON.parse(options.body);
  assert.equal(body.from, 'Trilho <nao-responda@trilho.me>');
  assert.deepEqual(body.to, ['ana@x.com']);
  assert.equal(body.subject, 'Redefinir sua senha do Trilho');
  assert.match(body.text, /https:\/\/trilho\.me\/\?reset=abc/);
  assert.match(body.text, /1 hora/);
});

test('a failure never carries the key', async () => {
  process.env.RESEND_SECRET = 're_secret';
  await assert.rejects(sendResetEmail(message, async () => new Response('re_secret', { status: 500 })), {
    message: 'Falha ao enviar e-mail (500)',
  });
});

test('the HTML version has the logo, the button and an escaped name', async () => {
  let body;
  await sendResetEmail({ ...message, name: '<a href="x">Ana</a>' }, async (u, o) => {
    body = JSON.parse(o.body);
    return new Response('{}');
  });
  assert.match(body.html, /<img src="https:\/\/trilho\.me\/logo-email\.png"/);
  assert.equal(body.html.split(`href="${message.link}"`).length - 1, 2); // button + plain link
  assert.match(body.html, /&lt;a href=&quot;x&quot;&gt;Ana/);
  assert.doesNotMatch(body.html, /<a href="x">/);
  assert.match(body.text, /reset=abc/); // plain text still goes along
});
