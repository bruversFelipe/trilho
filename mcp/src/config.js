import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const DEFAULT_API_URL = 'https://ddy3yy6pwqzpt2ygmxrlfpttuq0mieus.lambda-url.us-east-1.on.aws';

export function configPath() {
  return process.env.TRILHO_CONFIG || join(homedir(), '.trilho', 'mcp.json');
}

/** `{ apiUrl, token, username }`, ou null se ainda nao fez login. */
export function loadConfig() {
  try {
    return JSON.parse(readFileSync(configPath(), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

export function saveConfig(config) {
  mkdirSync(dirname(configPath()), { recursive: true });
  writeFileSync(configPath(), JSON.stringify(config, null, 2), { mode: 0o600 });
}

export function clearConfig() {
  rmSync(configPath(), { force: true });
}
