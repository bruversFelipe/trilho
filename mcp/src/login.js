// Login do MCP: a senha e digitada aqui no terminal e nunca e salva.
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { clearConfig, configPath, DEFAULT_API_URL, saveConfig } from './config.js';

if (process.argv.includes('--logout')) {
  clearConfig();
  console.log('Login removido.');
  process.exit(0);
}

let hidden = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk, encoding);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: !!process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();

async function ask(question, secret = false) {
  process.stdout.write(question);
  hidden = secret;
  const { value = '' } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return value;
}

const apiUrl = (process.env.TRILHO_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');
const username = (await ask('Usuario do Trilho: ')).trim();
const password = await ask('Senha: ', true);
rl.close();

const res = await fetch(`${apiUrl}/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username, password }),
});
const data = await res.json().catch(() => null);
if (!res.ok) {
  console.error(`Login falhou: ${data?.error || res.status}`);
  process.exitCode = 1;
} else {
  saveConfig({ apiUrl, token: data.token, username: data.user.username });
  console.log(`Logado como ${data.user.username}. Token salvo em ${configPath()}`);
}
