// Servidor MCP (stdio) do Trilho. Nao escreva em stdout: e o canal do protocolo.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createApi } from './api.js';
import { loadConfig } from './config.js';
import { createTools } from './tools.js';

// O login e lido a cada chamada: da pra logar sem reiniciar o Claude.
const tools = createTools((...args) => createApi(loadConfig())(...args));

const server = new McpServer({ name: 'trilho', version: '1.0.0' });
const date = z.string().describe('YYYY-MM-DD');

function register(name, description, inputSchema, readOnly) {
  server.registerTool(
    name,
    { description, inputSchema, annotations: { readOnlyHint: readOnly, destructiveHint: false } },
    async (args) => {
      try {
        return { content: [{ type: 'text', text: await tools[name](args) }] };
      } catch (err) {
        return { content: [{ type: 'text', text: err.message }], isError: true };
      }
    }
  );
}

register('ver_dia', 'Tarefas e ToDos de um dia do Trilho (padrao: hoje).', { data: date.optional() }, true);
register(
  'ver_semana',
  'Tarefas e metas da semana (domingo a sabado) que contem a data (padrao: hoje).',
  { data: date.optional() },
  true
);
register('ver_pendencias', 'Pendencias sem data e o que "ficou pra tras".', {}, true);
register('ver_metas_ano', 'Metas do ano com progresso (padrao: ano atual).', { ano: z.number().int().optional() }, true);
register(
  'anotar',
  'Cria um item no Trilho. pendencia: sem data. tarefa: num dia, com ou sem horario. todo: nota rapida num dia. meta_semana. meta_ano.',
  {
    titulo: z.string(),
    tipo: z.enum(['pendencia', 'tarefa', 'todo', 'meta_semana', 'meta_ano']),
    data: z.string().optional().describe('YYYY-MM-DD; padrao hoje. Em meta_ano so o ano conta. Nao usar em pendencia.'),
    horario: z.string().optional().describe('Inicio HH:mm, so para tarefa'),
    fim: z.string().optional().describe('Fim HH:mm; padrao 1h depois do inicio'),
    categoria: z.string().optional().describe('Nome da categoria; criada se nao existir'),
    meta_ano_id: z.string().optional().describe('id de uma meta do ano, para ligar o item a ela'),
  },
  false
);
register(
  'concluir',
  'Marca ou desmarca um item como concluido, pelo id mostrado nas listagens.',
  {
    id: z.string(),
    concluido: z.boolean(),
    data: z.string().optional().describe('YYYY-MM-DD; obrigatoria em item recorrente: o dia da ocorrencia'),
  },
  false
);

register(
  'mover',
  'Move um item de um dia para outro. Em item recorrente move so aquela ocorrencia, a serie continua.',
  { id: z.string(), de: date.describe('YYYY-MM-DD; dia atual do item'), para: date.describe('YYYY-MM-DD; novo dia') },
  false
);

await server.connect(new StdioServerTransport());
