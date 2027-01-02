// Teste ponta a ponta: joga pela interface, com cliques reais, em cenários paralelos.
// Uso: npm run build && npm run test:e2e
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { createGame } from '../src/engine/engine.js';
import { COLORS, PAWNS, CHARACTERS } from '../src/engine/rules.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = 'e2e-screenshots';
mkdirSync(SHOTS, { recursive: true });
const server = await preview({ preview: { port: 4610 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const SETTINGS = { volume: 0.5, speed: 15, quality: 'baixa', tutorialSeen: true, follow: false };
const check = (ok, text) => { if (!ok) throw new Error(text); };

const makeState = (ai, edit, options = {}) => {
  const s = createGame({ seed: 3, maxRounds: 30, ...options, players: ai.map((level, i) => ({ name: `Jog${i + 1}`, ai: level, pawn: PAWNS[i], color: COLORS[i], character: Object.keys(CHARACTERS)[i] })) });
  edit?.(s);
  return s;
};
async function open(name, saved, { settings = {}, flat = false, viewport = { width: 1100, height: 760 } } = {}) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.addInitScript(([c, g]) => {
    if (localStorage.getItem('pronto')) return;
    localStorage.setItem('pronto', '1');
    localStorage.setItem('imperio:config:v1', JSON.stringify(c));
    if (g) localStorage.setItem('imperio:partida:v1', JSON.stringify(g));
  }, [{ ...SETTINGS, ...settings }, saved]);
  if (flat) await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function f(t, ...a) { return t.startsWith('webgl') ? null : get.call(this, t, ...a); }; });
  await page.goto(url);
  page.shot = (label) => page.screenshot({ path: `${SHOTS}/${name}-${label}.png` });
  page.saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('imperio:partida:v1')));
  page.press2 = (text) => page.getByRole('button', { name: text }).last().click();
  page.setDefaultTimeout(20000);
  return page;
}
const resume = async (page) => { await page.press2(/^Continuar \(/); await page.locator('.loading').waitFor({ state: 'detached' }); };
const own = (s, pid, list, level = 0) => list.forEach((i) => Object.assign(s.props[i], { owner: pid, level }));

/** Joga clicando no que estiver disponível até o fim ou até `until`. */
async function autoplay(page, until, limitMs) {
  const order = [/^Comprar por/, /^Continuar$/, /^Lançar dados/, /^Dupla!/, /^Tentar dupla/, /^Pagar R\$/, /^Encerrar turno/, /^Não investir/, /^Mandar a leilão/, /^Sair do leilão/, /^Recusar/, /^Declarar falência/, /^Confirmar falência/];
  const end = Date.now() + limitMs;
  while (Date.now() < end) {
    if (await until()) return;
    for (const name of order) {
      const b = page.getByRole('button', { name }).last();
      if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click({ timeout: 1000 }).catch(() => {}); break; }
    }
    await page.waitForTimeout(15);
  }
  await page.shot('travou');
  throw new Error(`não terminou: ${JSON.stringify((({ phase, round, turn, debts }) => ({ phase, round, turn, debts }))(await page.saved() || {}))}`);
}

const scenarios = {
  // O tabuleiro plano evita o custo do WebGL por software e permite jogar as 15 rodadas em pouco tempo.
  async 'partida inteira contra a IA, com recarga no meio'() {
    const page = await open('partida', null, { flat: true });
    await page.press2('Nova partida');
    await page.shot('preparacao');
    await page.press2(/^15$/);
    await page.press2('Começar partida');
    await page.locator('.loading').waitFor({ state: 'detached' });
    await autoplay(page, async () => (await page.saved())?.round >= 4, 40000);
    await page.reload();
    const before = await page.saved();
    await resume(page);
    const after = await page.saved();
    check(after.round >= before.round && after.seq >= before.seq, 'a partida salva não continuou de onde parou');
    await autoplay(page, () => page.locator('.ranking').isVisible(), 100000);
    check(await page.locator('.ranking tbody tr').count() === 4, 'ranking incompleto');
    await page.waitForTimeout(400);
    await page.shot('resultado');
    check(await page.saved() === null, 'partida encerrada continuou salva');
    await page.press2('Jogar de novo');
    await page.getByRole('button', { name: 'Lançar dados' }).waitFor();
    page.errors = page.errors.filter((e) => !/WebGL/.test(e)); // aviso esperado do Three.js
    return page;
  },
  async 'últimas rodadas no tabuleiro 3D'() {
    const page = await open('final3d', makeState([false, 'normal', 'dificil'], (g) => { g.round = 29; own(g, 1, [26, 27, 29], 3); own(g, 2, [6, 8, 9], 4); }));
    await resume(page);
    await autoplay(page, () => page.locator('.ranking').isVisible(), 50000);
    return page;
  },
  async 'trocar gráficos ou sair durante a animação não trava nem corrompe'() {
    const page = await open('troca-graficos', makeState([false, 'normal']), { settings: { speed: 1 } });
    await resume(page);
    await page.press2('Lançar dados');
    await page.press2('Configurações');
    await page.press2('Altos');
    await page.press2('Fechar');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('imperio:partida:v1')).seq >= 2);
    const again = await open('sair-animando', makeState([false, 'normal']), { settings: { speed: 1 } });
    await resume(again);
    await again.press2('Lançar dados');
    await again.press2('Configurações');
    await again.press2('Reiniciar partida');
    await again.press2('Apagar e recomeçar');
    await again.waitForTimeout(3500);
    check((await again.saved()).seq === 0, 'a partida antiga sobrescreveu a nova');
    page.errors.push(...again.errors);
    return page;
  },
  async 'comprar, construir, hipotecar, emprestar e reiniciar'() {
    const s = makeState([false, 'normal'], (g) => { own(g, 0, [1, 3, 39]); g.phase = 'moving'; g.move = { from: 34, to: 37, steps: 3, dir: 1, jail: false }; g.players[0].pos = 34; });
    const page = await open('gestao', s);
    await resume(page);
    await page.getByRole('button', { name: /^Comprar por/ }).waitFor();
    await page.waitForTimeout(400); await page.shot('compra');
    await page.press2(/^Comprar por/);
    await page.press2('Propriedades');
    for (let k = 0; k < 2; k++) for (const n of ['Ilha Particular', 'Palácio Império']) await page.locator('.holding', { hasText: n }).getByText(/^Construir/).click();
    await page.locator('.holding', { hasText: 'Sítio' }).getByText(/^Hipotecar/).click();
    check(await page.locator('.holding', { hasText: 'Chácara' }).getByText(/^Construir/).isDisabled(), 'deixou construir com hipoteca na categoria');
    await page.shot('propriedades');
    await page.press2('Fechar');
    await page.press2('Banco');
    await page.getByText('Pegar R$ 2.000').click();
    await page.shot('banco');
    await page.press2('Fechar');
    const g = await page.saved();
    check(g.players[0].cash === 15000 - 3600 - 8000 + 300 + 2000, `saldo errado: ${g.players[0].cash}`);
    check(g.props[37].level === 2 && g.props[39].level === 2 && g.props[1].mortgaged, 'obras ou hipoteca não aplicadas');
    await page.waitForTimeout(500); await page.shot('tabuleiro');
    await page.press2('Configurações');
    await page.press2('Reiniciar partida');
    await page.press2('Apagar e recomeçar');
    await page.getByRole('button', { name: 'Lançar dados' }).waitFor();
    check((await page.saved()).players[0].cash === 15000, 'reinício não zerou a partida');
    return page;
  },
  async 'negociação entre humanos com contraproposta'() {
    const page = await open('troca', makeState([false, false, 'dificil'], (g) => { own(g, 0, [1, 11]); own(g, 1, [3, 13]); }));
    await resume(page);
    await page.press2('Negociar');
    const side = (k) => page.locator('dialog .trade-side').nth(k);
    check(await page.getByRole('button', { name: 'Enviar proposta' }).isDisabled(), 'aceitou proposta vazia');
    await side(1).getByText('Chácara do Ipê').click();
    await page.locator('#give-cash').fill('99999');
    check(await page.getByRole('button', { name: 'Enviar proposta' }).isDisabled(), 'aceitou valor acima do saldo');
    await page.locator('#give-cash').fill('900');
    await page.locator('#give-immunity').selectOption('3');
    await page.shot('proposta');
    await page.press2('Enviar proposta');
    await page.press2('Contraproposta');
    await page.locator('#get-cash').fill('1500');
    await page.press2('Enviar proposta');
    await page.waitForTimeout(400); await page.shot('contraproposta');
    await page.press2('Aceitar');
    const g = await page.saved();
    check(g.props[3].owner === 0 && g.players[0].cash === 13500 && g.players[1].cash === 16500 && g.deals.length === 1, 'troca incorreta');
    return page;
  },
  async 'leilão, carta e investimento'() {
    const at = (to) => (g) => { g.phase = 'moving'; g.players[0].pos = to - 2; g.move = { from: to - 2, to, steps: 2, dir: 1, jail: false }; };
    const auction = await open('leilao', makeState([false, 'normal', 'dificil'], at(20)));
    await resume(auction);
    await auction.getByText('qual é o seu lance').waitFor();
    await auction.waitForTimeout(400); await auction.shot('lance');
    for (let i = 0; i < 60 && (await auction.saved()).phase === 'auction'; i++) {
      const bid = auction.locator('.auction .btn.gold').nth(2);
      if (await bid.count() && await bid.isEnabled()) await bid.click({ timeout: 800 }).catch(() => {});
      await auction.waitForTimeout(80);
    }
    const g = await auction.saved();
    check(Object.values(g.props).filter((p) => p.owner !== null).length === 1, 'leilão não definiu dono');

    const card = await open('carta', makeState([false, 'normal'], at(17)));
    await resume(card);
    await card.getByRole('button', { name: 'Continuar', exact: true }).waitFor();
    await card.waitForTimeout(1500); await card.shot('evento');
    await card.press2(/^Continuar$/);

    const invest = await open('investimento', makeState([false, 'normal'], at(22)));
    await resume(invest);
    await invest.locator('.product').first().waitFor();
    await invest.waitForTimeout(400); await invest.shot('opcoes');
    await invest.press2(/^Renda fixa/);
    check((await invest.saved()).players[0].invested === 1000, 'investimento não aplicado');
    auction.errors.push(...card.errors, ...invest.errors);
    return auction;
  },
  async 'dívida, falência e vitória'() {
    const page = await open('falencia', makeState([false, 'normal'], (g) => {
      own(g, 1, [37, 39], 5); own(g, 0, [1]); g.players[0].cash = 800; g.bankPaid -= 14200;
      g.phase = 'moving'; g.players[0].pos = 36; g.move = { from: 36, to: 39, steps: 3, dir: 1, jail: false };
    }));
    await resume(page);
    await page.getByText('você precisa de dinheiro').waitFor();
    check(await page.getByRole('button', { name: /^Pagar R\$ 20.500/ }).isDisabled(), 'deixou pagar sem saldo');
    await page.waitForTimeout(400); await page.shot('divida');
    await page.press2('Declarar falência');
    await page.press2(/^Confirmar falência/);
    await page.locator('.ranking').waitFor();
    check((await page.locator('.champion h3').textContent()) === 'Jog2', 'campeão errado');
    return page;
  },
  async 'celular: layout sem estouro e casa clicável'() {
    const page = await open('celular', makeState([false, 'normal', 'facil', 'dificil', 'normal', 'normal'], (g) => { own(g, 0, [37, 39], 4); g.market = { mult: 1.5, label: 'Boom imobiliário', until: 3 }; }), { viewport: { width: 375, height: 740 }, settings: { quality: 'alta' } });
    await resume(page);
    await page.waitForTimeout(1500); await page.shot('jogo');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'a página estoura na horizontal');
    await page.press2('Propriedades'); await page.waitForTimeout(400); await page.shot('propriedades');
    check(await page.evaluate(() => { const b = document.querySelector('dialog .modal-body'); return b.scrollWidth <= b.clientWidth; }), 'diálogo estoura na horizontal');
    await page.press2('Fechar');
    await page.press2('Negociar'); await page.waitForTimeout(400); await page.shot('negociar');
    await page.press2('Fechar');
    await page.locator('.board canvas').click({ position: { x: 187, y: 487 } });
    check(await page.locator('dialog').count() === 1, 'tocar na casa não abriu os detalhes');
    return page;
  },
  async 'sem WebGL usa o tabuleiro plano'() {
    const page = await open('plano', makeState([false, 'normal'], (g) => own(g, 1, [1, 3], 2)), { flat: true });
    await resume(page);
    await page.press2('Lançar dados');
    await page.waitForFunction(() => { const s = JSON.parse(localStorage.getItem('imperio:partida:v1')); return s.seq > 1; });
    await page.waitForTimeout(500); await page.shot('jogo');
    check(await page.locator('.flat-board canvas').count() === 1, 'tabuleiro plano ausente');
    page.errors = page.errors.filter((e) => !/WebGL/.test(e)); // aviso esperado do Three.js
    return page;
  },
};

const only = process.argv[2];
const list = Object.entries(scenarios).filter(([n]) => !only || n.includes(only));
let failed = 0;
const run = async ([name, test]) => {
  const t = Date.now();
  try {
    const page = await test();
    check(!page.errors.length, `erros no console: ${page.errors.slice(0, 3).join(' | ')}`);
    console.log(`ok     ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
    await page.context().close();
  } catch (e) { failed++; console.log(`FALHOU ${name}: ${e.message.slice(0, 600)}`); }
};
// Três por vez, para não sobrecarregar a máquina.
await Promise.all([0, 1, 2].map(async () => { while (list.length) await run(list.shift()); }));
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
