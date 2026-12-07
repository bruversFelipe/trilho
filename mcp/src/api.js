const LOGIN_HINT = 'Rode "npm run login" na pasta mcp/ do Trilho, num terminal.';

/** Cliente da API do Trilho. `config` vem do login (ou null). */
export function createApi(config, fetchImpl = fetch) {
  return async (method, path, body) => {
    if (!config?.token) throw new Error(`Sem login no Trilho. ${LOGIN_HINT}`);

    const res = await fetchImpl(`${config.apiUrl}${path}`, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${config.token}` },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });

    if (res.status === 401) throw new Error(`Login expirado ou invalido. ${LOGIN_HINT}`);
    if (res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`Trilho respondeu ${res.status}: ${data?.error || res.statusText}`);
    return data;
  };
}
