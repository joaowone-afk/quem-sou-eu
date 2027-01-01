// Dois navegadores numa sala real + uma partida contra o computador.
// Rode antes: npm run dev      Depois: npm run test:e2e
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.env.E2E_BASE ?? 'http://127.0.0.1:8787';
mkdirSync('e2e-output', { recursive: true });

const browser = await chromium.launch();
const errors = [];
const player = async () => {
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
};
const ask = async (page, id) => {
  await page.getByRole('button', { name: 'Perguntar' }).click();
  await page.locator(`[data-question="${id}"]`).click();
};

try {
  const a = await player();
  await a.goto(BASE);
  await a.screenshot({ path: 'e2e-output/inicio.png' });
  await a.getByRole('button', { name: 'Jogar com um amigo' }).click();
  const code = (await a.getByTestId('code').textContent()).trim();

  const b = await player();
  await b.goto(`${BASE}/?sala=${code}`);
  await a.getByText('Sua vez!').waitFor();
  await b.getByText('Vez de o rival').waitFor();

  await ask(a, 'oculos');
  await b.getByTestId('log').getByText('Rival: Usa óculos?').waitFor();
  await b.getByText('Sua vez!').waitFor();

  await b.reload();
  await b.getByText('Sua vez!').waitFor();

  const c = await player();
  await c.goto(`${BASE}/?sala=${code}`);
  await c.getByText('A sala já tem duas pessoas.').waitFor();

  await ask(b, 'mulher');
  await a.getByText('Sua vez!').waitFor();
  await a.getByRole('button', { name: /Abaixar/ }).click();
  assert.ok((await a.locator('[data-card][aria-pressed="true"]').count()) > 0);
  await a.waitForTimeout(400); // fim da animação das cartas
  await a.screenshot({ path: 'e2e-output/partida.png' });

  await a.getByRole('button', { name: 'Dar palpite' }).click();
  await a.locator('[data-card="0"]').click();
  await a.getByRole('button', { name: 'Confirmar palpite' }).click();
  await a.getByRole('button', { name: 'Jogar de novo' }).click();
  await b.getByRole('button', { name: /aceitar/ }).click();
  await b.getByText('Sua vez!').waitFor();

  const s = await player();
  await s.goto(BASE);
  await s.getByRole('button', { name: 'Difícil' }).click();
  await ask(s, 'mulher');
  await s.getByTestId('log').getByText(/Rival:/).waitFor();

  assert.deepEqual(errors, []);
  console.log('e2e ok');
} finally {
  await browser.close();
}
