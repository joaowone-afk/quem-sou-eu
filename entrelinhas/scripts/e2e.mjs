// Joga partidas inteiras pela interface, em navegador real. Uso: npm run build && npm run test:e2e
// Sobe dois servidores: um sem IA configurada e outro apontando para uma API simulada de teste.
import { spawn, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mockApi } from '../test/mock-api.mjs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const OUT = 'e2e-output'; mkdirSync(OUT, { recursive: true });
const ok = (v, msg) => { if (!v) throw new Error(msg); };
const real = new Set(readdirSync('public/cards').map((f) => createHash('sha1').update(readFileSync(`public/cards/${f}`)).digest('hex')));
let fakes = 0, moves = 0;
const failed = new Set(); // a primeira pista das partidas com 4 e 6 jogadores falha de propósito
const api = await mockApi(({ body }) => {
  const imgs = body.messages[0].content.filter((p) => p.type === 'image');
  ok(imgs.length >= 2 && imgs.every((i) => real.has(createHash('sha1').update(Buffer.from(i.source.data, 'base64')).digest('hex'))), 'a IA não recebeu as imagens reais');
  if (/jogador de ENTRELINHAS/.test(body.messages[0].content.at(-1).text)) return { text: { imagem: String(1 + (++moves % imgs.length)) } };
  const n = body.messages[0].content.at(-1).text.match(/Há (\d) jog/)[1];
  if ('46'.includes(n) && !failed.has(n)) { failed.add(n); return { status: 400, json: { type: 'error', error: { type: 'invalid_request_error', message: 'x' } } }; }
  fakes++; return { text: { imagem: String((fakes % 6) + 1), leitura: 'Resposta simulada de teste.', pista: `Pista simulada de teste ${fakes}` } };
});
const procs = [];
const serve = async (port, vars) => {
  const p = spawn('npx', ['wrangler', 'dev', '--port', port, '--inspector-port', port + 1000, '--persist-to', `.wrangler/e2e-${port}`, ...vars.flatMap((v) => ['--var', v])], { detached: true, stdio: 'ignore' });
  procs.push(p);
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://localhost:${port}/api/ai/status`)).ok) return `http://localhost:${port}`; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  throw new Error('servidor não subiu');
};
const browser = await pw.chromium.launch();
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, SMALL = { ...PHONE, viewport: { width: 320, height: 568 } }, TABLET = { ...PHONE, viewport: { width: 820, height: 1180 } }, DESK = { viewport: { width: 1280, height: 800 } };
const NAMES = ['Ana', 'Bento', 'Clara', 'Davi', 'Elis', 'Fábio', 'Gabi', 'Heitor'];

async function game({ n, mode = 'Narrador humano', rounds, base, view, shots, calm = true, ai = false, code, hiccup, claude, bots = 0 }) {
  const ctx = await browser.newContext(view), pg = await ctx.newPage(), errors = [], log = { n, mode, turns: 0 }; let who = 'eu';
  pg.setDefaultTimeout(6000);
  let asked = 0; // imita o Claude que o claude.ai oferece à página
  if (claude) {
    await pg.exposeFunction('__pergunta', (prompt, hashes, max) => {
      ok(max < 6 ? hashes.length === max : hashes.length >= 2 && hashes.every((h) => real.has(h)), 'o Claude não recebeu as imagens reais');
      ok(prompt.includes('ENTRELINHAS') && prompt.includes('JSON'), 'instruções incompletas');
      if (hiccup && ++asked === 1) return null;
      if (/jogador de ENTRELINHAS/.test(prompt)) return { imagem: 1 + (++asked % hashes.length) };
      return { imagem: (++asked % 6) + 1, leitura: 'Resposta simulada de teste.', pista: `Pista simulada de teste ${asked}` };
    });
    await pg.addInitScript((max) => {
      const json = async (prompt, { images }) => {
        const hashes = await Promise.all(images.map(async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await b.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('')));
        const r = await window.__pergunta(prompt, hashes, max); if (!r) throw { code: 'rate_limited', message: 'x' }; return r;
      };
      window.claude = { use: async () => ({ json, limits: async () => ({ images: { maxCount: max } }) }) };
    }, claude);
  }
  pg.on('pageerror', (e) => errors.push(String(e))); pg.on('console', (m) => m.type() === 'error' && !/503|502|401/.test(m.text()) && errors.push(m.text()));
  const shot = async (s) => { if (shots) { await pg.waitForTimeout(calm ? 120 : 900); await pg.screenshot({ path: `${OUT}/${shots}-${s}.png` }); } };
  const btn = (name) => pg.getByRole('button', { name, exact: typeof name === 'string' });
  const opt = (t) => pg.locator('label').filter({ has: pg.getByText(t, { exact: true }) }).click();
  const fits = async (where) => ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `rolagem lateral em ${where}`);
  await pg.goto(base); await shot('01-inicio'); await fits('início');
  if (calm || code) { await btn('Configurações').click(); if (calm) await pg.getByLabel('Reduzir animações').check(); if (code) await pg.getByLabel('Código de acesso da IA').fill(code); await shot('02-config'); await btn('Voltar').click(); }
  if (shots) { await btn('Regras').click(); await shot('03-regras'); await btn('Voltar').click(); }
  await btn('Nova Partida').click();
  for (let i = 4; i < n; i++) await btn('Aumentar jogadores').click();
  for (let i = 4; i > n; i--) await btn('Diminuir jogadores').click();
  await btn('Continuar').click(); ok(await pg.getByRole('alert').isVisible(), 'aceitou nome vazio');
  for (let i = 0; i < bots; i++) await btn('Adicionar jogador IA').click();
  ok(await pg.locator('.people li').count() === n, 'número de jogadores mudou');
  for (let i = 0; i < n - bots; i++) await pg.getByLabel(`Nome do jogador ${i + 1}`).fill(NAMES[i]);
  await shot('04-jogadores'); await fits('jogadores');
  if (shots) { await btn('Avatar e cor de Ana').click(); await shot('05-avatar'); await btn('Pronto').click(); }
  await btn('Continuar').click();
  await opt(mode);
  if (mode === 'Escolher rodadas' && ai) await opt('1');
  if (mode !== 'Narrador humano' && !ai) {
    ok(await pg.getByText('A IA precisa ser configurada').isVisible(), 'sem aviso de IA não configurada');
    ok(await btn('Iniciar partida').isDisabled(), 'deixou iniciar sem IA'); await shot('06-ia-nao-configurada');
    await btn('Usar narrador humano').click();
  }
  if (rounds) { await opt('Número de rodadas'); for (let i = n * 2; i > rounds; i--) await btn('Diminuir rodadas').click(); }
  await shot('07-partida'); await fits('partida'); await btn('Iniciar partida').click();

  for (let guard = 0; guard < 2000; guard++) {
    const h = pg.locator('h1, .hint, .dock button').first(); await h.waitFor();
    if (await pg.locator('.final').count()) break;
    if (await pg.locator('.pass, #pista').count() || await pg.getByText(/combina com a pista\?|inspirou a pista\?/).count()) { const pass = await pg.locator('.pass').count(); ok(pass || n - bots === 1, 'pulou a tela de privacidade');
     if (!pass) log.turns++;
     else {
      ok(await pg.locator('.pass ~ *, .grid').count() === 0, 'cartas visíveis na tela de privacidade');
      who = (await pg.locator('.pass .btn').innerText()).replace('Sou ', ''); log.turns++;
      if (log.turns === 1) { await shot('08-passe'); await pg.reload(); await btn('Continuar partida').click().catch(() => pg.getByRole('button', { name: /Continuar partida/ }).click()); ok(await pg.locator('.pass').count() || await pg.locator('.pass').waitFor().then(() => 1), 'retomou sem tela de privacidade'); }
      await pg.locator('.pass .btn').click();
     }
      const narr = await pg.locator('#pista').count(), vote = await pg.getByText('inspirou a pista?').count(), cards = pg.locator('.grid .card');
      await cards.first().waitFor(); const total = await cards.count(); let pick = Math.floor(Math.random() * total);
      if (!vote) ok(total === 6, `mão com ${total} cartas`);
      const tag = narr ? '09-narrador' : vote ? '12-votacao' : '10-escolha', first = !log[tag]; log[tag] = (log[tag] ?? 0) + 1;
      if (vote) {
        ok(await pg.locator('.own').count() === 1, 'a própria carta não está marcada');
        const mine = await cards.evaluateAll((l) => l.findIndex((c) => c.querySelector('.own')));
        if (first) { await shot(tag); await cards.nth(mine).click(); ok(await btn('Esta carta é sua').isDisabled(), 'deixou votar na própria carta'); await btn('Fechar').click(); }
        if (pick === mine) pick = (pick + 1) % total;
      }
      if (narr) await pg.locator('#pista').fill(['Nem todo silêncio é vazio', 'Quase lá', 'O que fica quando a festa acaba?'][log[tag] % 3]);
      await cards.nth(pick).click(); await pg.locator('.viewer[open] .slide.on').waitFor();
      if (first) await shot(tag + '-visor'); await fits(tag);
      await pg.locator('.viewer footer .btn').click();
      if (narr) { if (first) await shot(tag); await pg.locator('form .btn').click(); }
      if (first) await shot(tag + '-confirma'); else if (!vote && !narr && log[tag] === 2) { await btn('Trocar').click(); await shot('10-escolha'); await cards.nth(pick).click(); await pg.locator('.viewer footer .btn').click(); }
      await pg.locator('.sheet[open] .btn.main').click();
      if (vote) ok(who && !(await pg.getByText('Era a Carta').count()), 'revelou antes da hora');
      await pg.locator('.sheet[open]').waitFor({ state: 'detached' });
    } else if (await btn('Começar votação').count()) { ok(!(await pg.locator('.own, .who').count()), 'mesa entrega donos'); if (!log.table) { log.table = 1; await shot('11-mesa'); await fits('mesa'); } await btn('Começar votação').click(); }
    else if (await btn('Revelar').count()) { await btn('Revelar').click(); if (!log.res) { log.res = 1; await pg.waitForTimeout(calm ? 0 : 1200); await shot('13-resultado'); await fits('resultado'); } await btn('Ver os pontos').click();
      if (shots) { await pg.waitForTimeout(calm ? 0 : 3200); await shot('14-pontos'); } await fits('pontos'); log.rounds = (log.rounds ?? 0) + 1; await pg.locator('.points-stage .dock .btn').click(); }
    else if (await pg.locator('.oracle').count()) { if (!log.ai) { log.ai = 1; await shot('15-ia'); }
      await pg.locator('.pass, #pista, .grid, .points-stage, .final').or(pg.getByText('A pista não veio')).or(pg.getByText(/não conseguiu/)).or(btn('Revelar')).first().waitFor();
      if (await pg.getByText(/não conseguiu/).count()) { log.recovered = 1; await shot('19-jogador-ia-erro'); await btn(hiccup === 'human' ? /^Sortear/ : 'Tentar de novo').click(); await pg.getByText(/não conseguiu/).waitFor({ state: 'detached' }); }
      if (await pg.getByText('A pista não veio').count()) { log.recovered = 1; await shot('16-ia-erro'); await btn(hiccup === 'human' ? / narra esta rodada/ : 'Tentar de novo').click(); await pg.getByText('A pista não veio').waitFor({ state: 'detached' }); } }
  }
  await shot('17-final'); await fits('final');
  const scores = await pg.locator('.rank strong').allInnerTexts(); ok(scores.length === n, 'classificação incompleta');
  ok(rounds ? log.rounds <= rounds : Number(scores[0]) >= 30, `fim errado: ${scores}`);
  if (shots) await pg.screenshot({ path: `${OUT}/${shots}-18-final-inteira.png`, fullPage: true });
  await btn('Jogar Novamente').click(); await pg.locator('.pass, .oracle, #pista').first().waitFor();
  ok(!errors.length, errors.join('\n')); await ctx.close();
  ok(!hiccup || log.recovered, 'a falha da IA não apareceu');
  return `${n} jogadores, ${mode}${bots ? `, ${bots} jogadores IA` : ''}${ai ? ' (IA simulada)' : ''}: ${log.rounds} rodadas, ${log.turns} vezes, placar ${scores.join('/')}`;
}

let code = 0;
try {
  const [plain, smart] = await Promise.all([serve(8801, []), serve(8802, ['ANTHROPIC_API_KEY:teste', `ANTHROPIC_BASE_URL:${api.url}`, 'AI_ACCESS_CODE:çódigo'])]);
  const post = (c) => fetch(`${smart}/api/ai/clue`, { method: 'POST', headers: { 'X-Codigo-IA': encodeURIComponent(c) }, body: '{}' });
  ok((await post('errado')).status === 401 && (await post('çódigo')).status === 400, 'código de acesso não protege a IA');
  const ai = { base: smart, ai: true, code: 'çódigo' };
  const jobs = [
    { n: 4, base: plain, view: PHONE }, { n: 4, base: plain, view: PHONE, shots: 'iphone', calm: false, rounds: 2 }, { n: 3, base: plain, view: SMALL, rounds: 2, shots: 'mini' },
    { n: 5, base: plain, view: DESK, rounds: 2, shots: 'desktop' }, { n: 6, base: plain, view: TABLET, mode: 'Narrador IA', rounds: 2, shots: 'tablet' }, { n: 7, base: plain, view: PHONE, rounds: 2 }, { n: 8, base: plain, view: PHONE, rounds: 2, shots: 'oito' },
    { n: 3, ...ai, view: PHONE, mode: 'Narrador IA', rounds: 2, shots: 'ia' }, { n: 8, ...ai, view: SMALL, mode: 'Alternar', rounds: 2, shots: 'ia-oito' }, { n: 5, ...ai, view: PHONE, mode: 'Escolher rodadas', rounds: 2 },
    { n: 4, ...ai, view: PHONE, mode: 'Narrador IA', rounds: 1, shots: 'erro', hiccup: 'retry' }, { n: 6, ...ai, view: PHONE, mode: 'Narrador IA', rounds: 1, hiccup: 'human' },
    { n: 3, base: plain, ai: true, claude: 6, view: PHONE, mode: 'Narrador IA', rounds: 2, shots: 'claude' }, { n: 5, base: plain, ai: true, claude: 2, view: PHONE, mode: 'Alternar', rounds: 2, hiccup: 'retry' },
    { n: 4, bots: 2, base: plain, ai: true, claude: 6, view: PHONE, rounds: 4, shots: 'bots' }, { n: 3, bots: 2, base: plain, ai: true, claude: 6, view: SMALL, rounds: 3, hiccup: 'human' }, { n: 5, bots: 3, ...ai, view: PHONE, mode: 'Alternar', rounds: 3 },
  ];
  const only = process.argv.slice(2), queue = jobs.filter((j) => !only.length || only.includes(j.shots ?? ''));
  await Promise.all(Array.from({ length: 5 }, async () => { for (let j; (j = queue.shift()); ) { try { console.log('ok  ', await game(j)); } catch (e) { code = 1; console.log('FALHA', j.n, j.mode ?? '', j.shots ?? '', e.message.split('\n').slice(0, 6).join(' | ')); } } }));
} catch (e) { code = 1; console.log('FALHA', e.message); }
finally { await browser.close(); api.close(); for (const p of procs) try { process.kill(-p.pid); } catch {} }
process.exit(code);
