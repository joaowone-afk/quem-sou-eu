/**
 * Deploy completo: build → cria o D1 se preciso → migrations → cartas → Worker.
 * Credenciais: `npx wrangler login` ou CLOUDFLARE_API_TOKEN (veja .env.example).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
writeFileSync(resolve(ROOT, CONFIG), toml);

step('Aplicando as migrations');
wrangler(['d1', 'migrations', 'apply', DB_NAME, '--remote', '--config', CONFIG]);
step('Gravando as cartas');
if (spawnSync('node', ['scripts/seed.mjs', '--remote', '--config', CONFIG], { cwd: ROOT, stdio: 'inherit' }).status !== 0) process.exit(1);
step('Publicando o Worker');
wrangler(['deploy', '--config', CONFIG]);
console.log('\nPronto. Abra https://SEU-ENDERECO/api/health: deve mostrar "ok": true e o número de cartas.');
