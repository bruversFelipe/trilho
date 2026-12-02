import serverless from 'serverless-http';
import app from './app.js';
import { connectDB } from './config/db.js';

/** Handler da Lambda. A conexao com o Mongo e reaproveitada entre invocacoes
 * do mesmo container; se falhar, a proxima invocacao tenta de novo. */
export function createHandler(connect = connectDB) {
  const run = serverless(app);
  let ready;

  return async (event, context) => {
    // O pool do Mongo mantem o event loop ocupado: nao esperar ele esvaziar.
    context.callbackWaitsForEmptyEventLoop = false;
    ready ??= connect().catch((err) => {
      ready = undefined;
      throw err;
    });
    await ready;
    return run(event, context);
  };
}

export const handler = createHandler();
