// Abre o arquivo único direto do disco, sem rede. Rode antes: npm run build
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const FILE = new URL('../olho-no-olho.html', import.meta.url).href;
mkdirSync('e2e-output', { recursive: true });

const browser = await chromium.launch();
const errors = [];
try {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], offline: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const click = (name) => page.getByRole('button', { name }).click();
  const lowered = () => page.locator('[data-card][aria-pressed="true"]').count();
  const noSecret = async () => assert.equal(await page.getByText('seu personagem é').count(), 0);

  await page.goto(FILE);
  await page.screenshot({ path: 'e2e-output/inicio.png' });
  await click('Jogar em um aparelho só');
  for (const n of [1, 2]) {
    await noSecret();
    await click(`Sou o Jogador ${n}`);
    await click('Já vi, passar o celular');
  }

  await click('Sou o Jogador 1');
  assert.equal(await page.getByRole('button', { name: 'Perguntar' }).count(), 0);
  await page.locator('[data-card="1"]').click();
  await page.locator('[data-card="2"]').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'e2e-output/partida.png' });
  await click('Passar o celular');
  await noSecret();
  await click('Sou o Jogador 2');
  assert.equal(await lowered(), 0); // as cartas de cada um ficam separadas
  await click('Passar o celular');
  await click('Sou o Jogador 1');
  assert.equal(await lowered(), 2);

  await click('Dar palpite');
  await page.locator('[data-card="0"]').click();
  await click('Confirmar palpite');
  await page.getByText('venceu!').waitFor();
  await click('Jogar de novo');
  await click('Sou o Jogador 2'); // quem começa alterna

  // Dois aparelhos, com um banco de mentira compartilhado no lugar do banco do Claude.
  let stored = null;
  const screens = [];
  const device = async (kind) => {
    const c = await browser.newContext({ ...devices[kind] });
    await c.exposeFunction('dbSet', async (data) => {
      stored = data;
      await Promise.all(screens.map((p) => p.evaluate((d) => window.push?.(d), data)));
    });
    await c.exposeFunction('dbGet', () => stored);
    await c.addInitScript(() => {
      const snap = (d) => ({ exists: d !== null, data: () => d, metadata: { fromCache: false } });
      window.claude = { use: async () => ({ doc: () => ({
        set: (d) => window.dbSet(d),
        onSnapshot: (next) => { window.push = (d) => next(snap(d)); window.dbGet().then(window.push); return () => {}; },
      }) }) };
    });
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    screens.push(p);
    await p.goto(FILE);
    return p;
  };
  const phone = await device('iPhone 13');
  const tablet = await device('iPad Mini');
  await phone.getByRole('button', { name: 'Sou o Jogador 1' }).click();
  await phone.getByText('Jogador 1, seu personagem é').waitFor();
  await tablet.getByRole('button', { name: 'Sou o Jogador 2' }).click();
  await tablet.getByText('Vez do Jogador 1').waitFor();
  await tablet.locator('[data-card="3"]').click();

  await phone.getByRole('button', { name: 'Passar a vez para o Jogador 2' }).click();
  await phone.getByText('Vez do Jogador 2').waitFor();
  await tablet.getByRole('button', { name: 'Passar a vez para o Jogador 1' }).waitFor();
  assert.equal(await tablet.locator('[data-card][aria-pressed="true"]').count(), 1);
  assert.equal(await phone.locator('[data-card][aria-pressed="true"]').count(), 0);

  await tablet.getByRole('button', { name: 'Dar palpite' }).click();
  await tablet.locator(`[data-card="${stored.secrets[0]}"]`).click();
  await tablet.getByRole('button', { name: 'Confirmar palpite' }).click();
  await phone.getByText('Jogador 2 venceu!').waitFor();
  await phone.screenshot({ path: 'e2e-output/dois.png' });
  await phone.getByRole('button', { name: 'Jogar de novo' }).click();
  await tablet.getByRole('button', { name: 'Passar a vez para o Jogador 1' }).waitFor();
  assert.equal(await tablet.locator('[data-card][aria-pressed="true"]').count(), 0);

  assert.deepEqual(errors, []);
  console.log('e2e ok');
} finally {
  await browser.close();
}
