// Joga partidas pela interface, em computador e celular, usando o build (dist/index.html).
// Uso: npm run build && npm run test:e2e [pasta-para-capturas]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const url = `file://${resolve(import.meta.dirname, '../dist/index.html')}`;
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const SAVE = 'rotas-destinos:partida:v1';

async function play(browser, label, context, { humans, total, shrink }) {
  const ctx = await browser.newContext(context);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (name) => shots && page.screenshot({ path: `${shots}/${label}-${name}.png` });
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE);
  const has = (loc) => loc.isVisible().catch(() => false);

  await page.goto(url);
  await page.waitForTimeout(700);
  await shot('menu');
  await page.getByRole('group', { name: 'Quantidade de jogadores' }).getByText(String(total), { exact: true }).click();
  for (let i = 1; i < humans; i++) await page.locator('.kind').nth(i).click();
  await page.fill('#nome-0', 'Ana');
  await page.getByRole('button', { name: 'Começar partida' }).click();
  await page.evaluate(() => localStorage.setItem('rotas-destinos:preferencias:v1', JSON.stringify({ sound: true, fast: true })));

  const seen = new Set();
  const once = async (name) => { if (!seen.has(name)) { seen.add(name); await page.waitForTimeout(350); await shot(name); } };
  let turns = 0;
  let resumed = false;
  for (let guard = 0; guard < 700; guard++) {
    if (await has(page.locator('.final'))) break;
    if (turns >= 5 && !resumed) {
      // encurta a partida salva e testa a retomada
      resumed = true;
      await page.evaluate(([k, w]) => {
        const g = JSON.parse(localStorage.getItem(k));
        g.players.forEach((p) => { p.wagons = w; });
        localStorage.setItem(k, JSON.stringify(g));
      }, [SAVE, shrink]);
      await page.reload();
      await page.getByRole('button', { name: /Continuar partida/ }).click();
      continue;
    }
    if (await has(page.locator('.handoff'))) {
      await once('passar');
      assert.equal(await page.locator('.stack').count(), 0, 'cartas visíveis na troca de aparelho');
      assert.equal(await page.locator('.tickets li').count(), 0, 'objetivos visíveis na troca de aparelho');
      await page.locator('.handoff button').click();
      continue;
    }
    if (await has(page.locator('.summary'))) { await once('resumo'); await page.locator('.summary button').click(); continue; }
    if (await has(page.locator('.chooser'))) {
      assert(await page.locator('.chooser .primary').isDisabled(), 'deveria exigir escolha');
      await once('objetivos');
      await page.locator('.offer').nth(0).click();
      if (await page.locator('.chooser .primary').isDisabled()) await page.locator('.offer').nth(1).click();
      await once('objetivos-escolhidos');
      await page.locator('.chooser .primary').click();
      await page.waitForTimeout(420);
      continue;
    }
    const s = await state();
    if (s.phase === 'over' || s.players[s.current].isBot) { await page.waitForTimeout(120); continue; }
    const can = page.locator('.canclaim:not([disabled])');
    if (s.phase === 'turn' && turns >= 2 && await has(can)) {
      await once('mesa');
      await can.click();
      await once('rotas');
      await page.locator('.routelist button').first().click();
      await once('pagar');
      const before = await state();
      await page.locator('.pays button').first().click();
      await page.waitForTimeout(60);
      const after = await state();
      const who = before.current;
      assert(after.players[who].wagons < before.players[who].wagons, 'vagões não diminuíram');
      assert.equal(Object.keys(after.claimed).length, Object.keys(before.claimed).length + 1);
      await page.waitForTimeout(400);
      await once('conquista');
      turns++;
      continue;
    }
    if (turns === 4 && s.phase === 'turn' && !seen.has('compra-objetivos')) {
      await page.locator('[data-tickets]').click();
      await once('compra-objetivos');
      turns++;
      continue;
    }
    // um bot pode ter acabado de jogar entre as checagens: reavalia a tela (um travamento real estoura o limite de voltas)
    if (await page.locator('[data-deck]').isDisabled().catch(() => true)) { await page.waitForTimeout(120); continue; }
    // clique duplo não pode comprar duas cartas
    await page.locator('[data-deck]').dblclick();
    await page.waitForTimeout(60);
    const t = await state();
    const size = (g, i) => Object.values(g.players[i].hand).reduce((a, b) => a + b, 0);
    assert.equal(size(t, s.current), size(s, s.current) + 1, 'clique duplo comprou mais de uma carta');
    if (s.phase === 'drawing') turns++;
    await page.waitForTimeout(420);
  }
  assert(await has(page.locator('.final')), 'a partida não chegou ao final');
  await page.waitForTimeout(2200);
  await shot('final');
  await page.getByRole('button', { name: 'Ver estatísticas da partida' }).click();
  await page.waitForTimeout(300);
  await shot('estatisticas');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(wide <= 0, `página larga demais: ${wide}px`);
  await page.getByRole('button', { name: 'Jogar novamente' }).click();
  await page.waitForTimeout(300);
  assert(Object.keys((await state()).claimed).length === 0 || (await state()).phase === 'over');
  await page.getByRole('button', { name: 'Menu', exact: true }).isVisible();
  assert.deepEqual(errors, []);
  console.log(`✓ ${label}: ${humans} pessoa(s) + ${total - humans} bot(s), ${turns} turnos pela interface`);
  await ctx.close();
}

const browser = await chromium.launch();
const only = process.env.ONLY; // ex.: ONLY=celular
const jobs = [
  ['computador', { viewport: { width: 1440, height: 900 } }, { humans: 2, total: 3, shrink: 9 }],
  ['celular', { ...devices['iPhone 13'], defaultBrowserType: undefined }, { humans: 1, total: 4, shrink: 9 }],
  ['tablet', { viewport: { width: 1024, height: 768 }, hasTouch: true }, { humans: 2, total: 2, shrink: 7 }],
  ['deitado', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, { humans: 1, total: 5, shrink: 9 }],
].filter(([label]) => !only || label === only);
const results = await Promise.allSettled(jobs.map(([label, ctx, opt]) => play(browser, label, ctx, opt)));
await browser.close();
results.forEach((r, i) => r.status === 'rejected' && console.error(`✗ ${jobs[i][0]}: ${r.reason?.stack ?? r.reason}`));
process.exit(results.some((r) => r.status === 'rejected') ? 1 : 0);
