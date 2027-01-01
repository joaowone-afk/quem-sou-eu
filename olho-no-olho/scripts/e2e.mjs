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
  const ask = async (id) => { await click('Perguntar'); await page.locator(`[data-question="${id}"]`).click(); };
  const lowered = () => page.locator('[data-card][aria-pressed="true"]').count();

  await page.goto(FILE);
  await page.screenshot({ path: 'e2e-output/inicio.png' });
  await click('Dois jogadores, um celular');
  assert.equal(await page.locator('[data-card]').count(), 0);
  await click('Sou o Jogador 1');

  await ask('oculos');
  await click(/Abaixar/);
  const mine = await lowered();
  assert.ok(mine > 0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'e2e-output/partida.png' });

  await click('Passar o celular');
  await page.screenshot({ path: 'e2e-output/passe.png' });
  assert.equal(await page.getByText('Seu personagem secreto').count(), 0);
  await click('Sou o Jogador 2');
  assert.equal(await lowered(), 0); // as cartas de cada um ficam separadas
  await ask('mulher');
  await click('Passar o celular');
  await click('Sou o Jogador 1');
  assert.equal(await lowered(), mine);

  await click('Dar palpite');
  await page.locator('[data-card="0"]').click();
  await click('Confirmar palpite');
  await page.getByText('O personagem do rival era').waitFor();
  await click('Jogar de novo');
  await click('Sou o Jogador 2'); // quem começa alterna
  assert.equal(await lowered(), 0);

  await page.goto(FILE);
  await click('Difícil');
  await ask('mulher');
  await page.getByTestId('log').getByText(/Computador:/).waitFor();

  assert.deepEqual(errors, []);
  console.log('e2e ok');
} finally {
  await browser.close();
}
