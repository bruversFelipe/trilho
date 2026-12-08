// Publica a API na AWS: empacota src + dependencias de producao e aplica o
// template do CloudFormation. Segredos vem de server/.env (nunca sao impressos).
import { execFileSync, execSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const REGION = 'us-east-1';
const STACK = 'trilho-api';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const env = dotenv.parse(readFileSync('.env'));
for (const key of ['MONGODB_URI', 'JWT_SECRET', 'RESEND_SECRET']) {
  if (!env[key]) throw new Error(`${key} ausente em server/.env`);
}

function aws(args, { capture = false } = {}) {
  try {
    const out = execFileSync('aws', [...args, '--region', REGION], {
      encoding: 'utf8',
      stdio: ['ignore', capture ? 'pipe' : 'inherit', 'pipe'],
    });
    return out?.trim();
  } catch (err) {
    // Nao repassar err.message: ele contem a linha de comando com os segredos.
    const failure = new Error(`aws ${args[0]} ${args[1]} falhou:\n${err.stderr}`);
    failure.stderr = err.stderr;
    throw failure;
  }
}

rmSync('.build', { recursive: true, force: true });
mkdirSync('.build/app', { recursive: true });
cpSync('src', '.build/app/src', { recursive: true, filter: (path) => !path.endsWith('.test.js') });
cpSync('package.json', '.build/app/package.json');
cpSync('package-lock.json', '.build/app/package-lock.json');
execSync('npm ci --omit=dev --no-audit --no-fund', { cwd: '.build/app', stdio: 'inherit' });

const account = aws(['sts', 'get-caller-identity', '--query', 'Account', '--output', 'text'], { capture: true });
const bucket = `${STACK}-artifacts-${account}`;
try {
  aws(['s3api', 'head-bucket', '--bucket', bucket], { capture: true });
} catch {
  aws(['s3', 'mb', `s3://${bucket}`]);
}

aws([
  'cloudformation', 'package',
  '--template-file', 'infra/template.yaml',
  '--s3-bucket', bucket,
  '--output-template-file', '.build/packaged.yaml',
]);
aws([
  'cloudformation', 'deploy',
  '--template-file', '.build/packaged.yaml',
  '--stack-name', STACK,
  '--capabilities', 'CAPABILITY_IAM',
  '--no-fail-on-empty-changeset',
  '--parameter-overrides', `MongoUri=${env.MONGODB_URI}`, `JwtSecret=${env.JWT_SECRET}`,
  `ResendSecret=${env.RESEND_SECRET}`,
]);

const url = aws([
  'cloudformation', 'describe-stacks', '--stack-name', STACK,
  '--query', "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue", '--output', 'text',
], { capture: true });
console.log(`\nAPI publicada em: ${url}`);
