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
  await click('Jogar');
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

  assert.deepEqual(errors, []);
  console.log('e2e ok');
} finally {
  await browser.close();
}
