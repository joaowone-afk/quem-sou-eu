/**
 * Deploy completo: build → cria o D1 se preciso → migrations → cartas → Worker.
 * `npm run deploy -- --embed` embute os arquivos do site no Worker, para ambientes em que o envio
 * de assets é bloqueado (por exemplo, proxies que trocam o cabeçalho Authorization).
 * Credenciais: `npx wrangler login` ou CLOUDFLARE_API_TOKEN (veja .env.example).
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DB_NAME, ROOT, wrangler } from './lib.mjs';

const env = resolve(ROOT, '.env');
if (existsSync(env)) process.loadEnvFile(env);
const step = (m) => console.log(`\n▶ ${m}`);

step('Compilando o site');
if (spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' }).status !== 0) process.exit(1);

step('Procurando o banco D1');
const find = () => JSON.parse(wrangler(['d1', 'list', '--json'], { capture: true })).find((d) => d.name === DB_NAME);
let db = find();
if (!db) { wrangler(['d1', 'create', DB_NAME, '--update-config=false']); db = find(); }
const id = db?.uuid ?? db?.database_id;
if (!id) throw new Error('Não encontrei o id do banco D1.');

const CONFIG = 'wrangler.deploy.toml';
let toml = readFileSync(resolve(ROOT, 'wrangler.toml'), 'utf8').replace('database_id = "local"', `database_id = "${id}"`);
if (process.env.CUSTOM_DOMAIN) toml += `\n[[routes]]\npattern = "${process.env.CUSTOM_DOMAIN}"\ncustom_domain = true\n`;
if (process.argv.includes('--embed')) toml = embed(toml);
writeFileSync(resolve(ROOT, CONFIG), toml);

step('Aplicando as migrations');
wrangler(['d1', 'migrations', 'apply', DB_NAME, '--remote', '--config', CONFIG]);
step('Gravando as cartas');
if (spawnSync('node', ['scripts/seed.mjs', '--remote', '--config', CONFIG], { cwd: ROOT, stdio: 'inherit' }).status !== 0) process.exit(1);
step('Publicando o Worker');
wrangler(['deploy', '--config', CONFIG]);
console.log('\nPronto. Abra https://SEU-ENDERECO/api/health: deve mostrar "ok": true e o número de cartas.');

/** Troca o binding de assets por um módulo gerado com os arquivos de dist/ em base64. */
function embed(config) {
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  const dist = resolve(ROOT, 'dist');
  const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => resolve(f.parentPath, f.name));
  const map = Object.fromEntries(files.map((f) => ['/' + relative(dist, f).replaceAll('\\', '/'), [TYPES[extname(f)] ?? 'application/octet-stream', readFileSync(f).toString('base64')]]));
  writeFileSync(resolve(ROOT, '.embed.ts'), `// Gerado por scripts/deploy.mjs --embed
import worker, { MusicRoom, type Env } from './src/worker/index';
export { MusicRoom };
const FILES: Record<string, [string, string]> = ${JSON.stringify(map)};
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (/^\\/(api|ws)\\//.test(pathname)) return worker.fetch(req, env);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
    const hashed = pathname.startsWith('/assets/');
    const file = FILES[pathname] ?? (hashed ? undefined : FILES['/index.html']);
    if (!file) return new Response('Não encontrado', { status: 404 });
    const body = Uint8Array.from(atob(file[1]), (c) => c.charCodeAt(0));
    return new Response(req.method === 'HEAD' ? null : body, { headers: { 'content-type': file[0], 'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache' } });
  },
};
`);
  return config.replace(/\[assets\][\s\S]*?\n\n/, '').replace('src/worker/index.ts', '.embed.ts');
}
