/**
 * Teste de ponta a ponta no runtime real da Cloudflare (wrangler dev), em duas partes simultâneas:
 *  1. três navegadores independentes jogam pela interface, lendo o QR da tela do host pela câmera;
 *  2. três WebSockets jogam uma partida inteira até 10 cartas, com DJ e reconexão.
 * Requer o Playwright (npx playwright install chromium). Capturas em e2e-output/.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { ROOT, loadCards, wrangler } from './lib.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const PORT = 8799, BASE = `http://localhost:${PORT}`;
const OUT = resolve(ROOT, 'e2e-output'), STATE = 'e2e-output/state';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (m) => console.log(`  ✓ ${m}`);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
execFileSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'ignore' });
wrangler(['d1', 'migrations', 'apply', 'vira-o-disco', '--local', '--persist-to', STATE], { capture: true });
execFileSync('node', ['scripts/seed.mjs', '--local', '--persist-to', STATE], { cwd: ROOT, stdio: 'ignore' });
const server = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--persist-to', STATE], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d)); server.stderr.on('data', (d) => (serverLog += d));

const cards = loadCards();
const browser = await chromium.launch();
try {
  for (let i = 0; ; i++) {
    try { const h = await (await fetch(`${BASE}/api/health`)).json(); assert.equal(h.cards, cards.length); break; }
    catch (e) { if (i > 60) throw e; await sleep(500); }
  }
  log(`servidor no ar com ${cards.length} cartas no D1`);
  const results = await Promise.allSettled([uiGame(), protocolGame(), noRepeat()]);
  for (const r of results) if (r.status === 'rejected') throw r.reason;
  const [m] = JSON.parse(wrangler(['d1', 'execute', 'vira-o-disco', '--local', '--persist-to', STATE, '--json', '--command',
    "SELECT (SELECT COUNT(*) FROM matches WHERE ended_at IS NOT NULL) AS m, (SELECT COUNT(*) FROM match_rounds) AS r, (SELECT COUNT(*) FROM match_rounds WHERE outcome='stolen') AS s"], { capture: true }));
  assert.ok(m.results[0].m >= 2 && m.results[0].r >= 10 && m.results[0].s >= 1, JSON.stringify(m.results));
  log(`histórico gravado no D1: ${JSON.stringify(m.results[0])}`);
  console.log('\nE2E OK');
} catch (e) {
  console.error(serverLog.split('\n').filter((l) => /error|exception/i.test(l)).slice(-15).join('\n'));
  console.error(e); process.exitCode = 1;
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch { /* já saiu */ }
}

// ───────────────────────── parte 1: interface ─────────────────────────
async function uiGame() {
  const errors = [];
  const phone = async (who, device) => {
    const ctx = await browser.newContext({ ...devices[device], locale: 'pt-BR' });
    await ctx.route('https://open.spotify.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>Spotify</title>' }));
    // Câmera virtual: mostra a imagem que o teste "aponta" para ela.
    await ctx.addInitScript(() => {
      const c = document.createElement('canvas'); c.width = 960; c.height = 720;
      const g = c.getContext('2d'); let img = null;
      setInterval(() => { g.fillStyle = '#555'; g.fillRect(0, 0, 960, 720); if (img) { const h = 640, w = (img.width / img.height) * h; g.drawImage(img, 480 - w / 2, 40, w, h); } }, 60);
      window.__point = (src) => { const i = new Image(); i.onload = () => { img = i; }; i.src = src; };
      navigator.mediaDevices.getUserMedia = async () => { window.__cam = (window.__cam ?? 0) + 1; return c.captureStream(15); };
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${who}: ${m.text()}`));
    return page;
  };
  const [host, t1, t2] = await Promise.all([phone('host', 'iPhone 13'), phone('t1', 'Pixel 7 landscape'), phone('t2', 'iPhone 13 landscape')]);
  const btn = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
  const shot = (p, name) => p.screenshot({ path: `${OUT}/${name}.png` });

  await host.goto(BASE); await shot(host, '01-inicio');
  await btn(host, 'CRIAR PARTIDA').click();
  const code = await host.getByTestId('room-code').innerText();
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.ok(await btn(host, 'AGUARDANDO OS TIMES').isDisabled());
  await sleep(300); await shot(host, '02-sala');

  // Time 1 entra lendo o QR da sala; time 2 abre o link direto.
  await t1.goto(BASE);
  await btn(t1, 'ENTRAR EM PARTIDA').click(); await btn(t1, 'LER QR CODE DA SALA').click();
  await t1.evaluate((s) => window.__point(s), await image(host.getByRole('img', { name: /entrar na sala/ })));
  await t1.getByRole('heading', { name: 'Escolha seu time' }).waitFor();
  await t2.goto(`${BASE}/j/${code}`);
  await t2.getByRole('heading', { name: 'Escolha seu time' }).waitFor(); await shot(t2, '03-escolha');
  await btn(t1, 'TIME 1').click();
  await btn(t2, /TIME 1\s*Ocupado/).waitFor();
  assert.ok(await btn(t2, /TIME 1\s*Ocupado/).isDisabled());
  log('sala criada, QR da sala lido e TIME 1 bloqueado para o segundo celular');
  await t2.getByLabel('Navegador').count(); // ainda não está na sala
  await btn(t2, 'TIME 2').click();
  for (const p of [t1, t2]) await p.getByText('Navegador', { exact: true }).click();
  // Em pé, o jogo pede para girar; quem preferir pode seguir assim.
  const flat = t2.viewportSize();
  await t2.setViewportSize({ width: 390, height: 664 });
  await t2.getByRole('dialog', { name: 'Gire o celular' }).waitFor(); await shot(t2, '03-gire');
  await t2.setViewportSize(flat);
  await t2.getByRole('dialog', { name: 'Gire o celular' }).waitFor({ state: 'detached' });
  await btn(host, 'INICIAR PARTIDA').click();
  await btn(host, 'INICIAR RODADA').click();
  const team = { 1: t1, 2: t2 };

  const peek = async () => {
    await btn(host, 'Espiar verso').click();
    const y = Number(await host.getByTestId('card-year').innerText());
    const [artist, title] = await host.locator('.face-back p').allInnerTexts();
    await btn(host, 'Esconder verso').click();
    return { y, artist, title };
  };
  const secret = async (p, c) => assert.ok(!(await p.content()).includes(c.title.replaceAll('&', '&amp;')), 'o time viu a resposta antes da hora');

  let first = true;
  const listen = async (id) => {
    const p = team[id];
    await p.getByText('É a sua vez!').waitFor();
    await team[3 - id].getByText('AGUARDANDO A VEZ DO ADVERSÁRIO').waitFor();
    const card = await peek();
    await sleep(700); // a carta termina de desvirar
    if (first) { await shot(host, '04-carta'); await shot(p, '04-leitor'); }
    await p.evaluate((s) => window.__point(s), await image(host.getByTestId('music-card')));
    const popup = p.waitForEvent('popup', { timeout: 15000 });
    await p.getByRole('alert').getByText('VIRE O CELULAR!').waitFor();
    const t0 = Date.now();
    if (first) { await sleep(300); await shot(p, '05-vire'); }
    const pop = await popup;
    const expected = cards.find((c) => c.title === card.title && c.year === card.y).spotifyUrl;
    assert.equal(pop.url(), expected);
    await pop.close();
    if (first) { await sleep(3500); await shot(p, '06-ouvindo'); }
    await secret(p, card); await secret(team[3 - id], card);
    await btn(p, 'VOLTAR AO JOGO').click({ timeout: 20000 });
    assert.ok(Date.now() - t0 > 11000, 'a música tocou menos de 10 s');
    if (first) log(`câmera leu a carta e abriu ${expected}`);
    first = false;
    return card;
  };
  const years = async (id) => (await host.getByTestId(`timeline-${id}`).getByTestId('tl-card').evaluateAll((n) => n.map((x) => +x.dataset.year)).catch(() => []));
  const slotFor = (ys, y, right) => {
    const ok = [...Array(ys.length + 1).keys()].filter((i) => (i === 0 || ys[i - 1] <= y) && (i === ys.length || y <= ys[i]));
    return right ? ok[0] : [...Array(ys.length + 1).keys()].find((i) => !ok.includes(i));
  };
  const place = async (id, slot, { ok = false, bet, name } = {}) => {
    const p = team[id], o = team[3 - id];
    assert.equal(await p.getByRole('textbox').count(), 0);
    await p.getByTestId(`slot-${slot}`).click();
    if (bet) {
      await o.getByTestId('opp-slot').waitFor();
      // No celular deitado, apostar e confirmar precisam caber sem rolar a tela.
      for (const [q, n] of [[o, 'APOSTAR E ROUBAR'], [p, /^CONFIRMAR/]]) {
        const b = await btn(q, n).boundingBox(); const y = await q.evaluate(() => scrollY);
        assert.ok(b.y + y + b.height <= q.viewportSize().height, `botão ${n} fora da tela`);
      }
      if (name) { await sleep(400); await shot(o, `${name}-adversario`); await shot(p, `${name}-posicao`); }
      await btn(o, 'APOSTAR E ROUBAR').click();
      await host.getByTestId('bet-banner').waitFor();
      assert.equal(await p.getByText(/aposta feita|aposta ativa/i).count(), 0);
      if (name) { await sleep(300); await shot(host, `${name}-host`); }
    }
    await btn(p, 'CONFIRMAR POSIÇÃO').click({ timeout: 9000 });
    await p.getByText('Posição confirmada').waitFor();
    if (!bet) assert.equal(await btn(o, 'APOSTAR E ROUBAR').count(), 0);
    if (name) await shot(host, `${name}-revisao`);
    await btn(host, /Toque para ver a resposta/).click();
    if (name) await shot(host, `${name}-julgar`);
    await btn(host, ok ? /^ACERTOU/ : /^ERROU/).click();
    await btn(host, 'REVELAR CARTA').click();
    await host.getByTestId('outcome').waitFor(); await p.getByTestId('outcome').waitFor(); await o.getByTestId('outcome').waitFor();
    if (name) { await sleep(1900); await shot(p, `${name}-resultado`); await sleep(2300); await shot(p, `${name}-verso`); }
    return host.getByTestId('outcome').innerText();
  };
  const next = () => btn(host, 'PRÓXIMA RODADA').click();
  const coins = (p) => p.locator('header').getByTestId('coins').innerText();

  // R1: resposta certa → moeda para o TIME 1. No meio dela, o time recarrega a página.
  let c = await listen(1);
  await t1.reload(); await t1.getByTestId('slot-label').waitFor();
  log('recarregar a página no meio da rodada mantém o estado');
  assert.match(await place(1, slotFor(await years(1), c.y, true), { ok: true }), /TIME 1 acertou.*\+1 moeda/s);
  assert.equal(await coins(t1), '1');
  await next();
  // R2: 1ª jogada do TIME 2. O TIME 1 já tem moeda e a opção de roubar aparece; o TIME 2 não tem.
  await btn(t1, 'APOSTAR E ROUBAR').waitFor(); await t1.getByText('Você tem 1 moeda').waitFor(); await shot(t1, '10-pode-roubar');
  assert.ok(await btn(t1, 'APOSTAR E ROUBAR').isEnabled());
  log('com 1 moeda, o adversário já pode roubar na 1ª jogada do outro time');
  c = await listen(2);
  assert.match(await place(2, slotFor(await years(2), c.y, true)), /sem moeda/);
  assert.equal(await coins(t2), '0');
  await next();
  // R3: pausa, troca de carta e resposta certa.
  await btn(host, 'Pausar').click(); await t1.getByText('PARTIDA PAUSADA').waitFor();
  await btn(host, 'Retomar').click(); await t1.getByText('PARTIDA PAUSADA').waitFor({ state: 'detached' });
  await btn(host, 'Trocar carta').click(); await btn(host, 'Confirmar troca').click(); await sleep(400);
  c = await listen(1);
  await place(1, slotFor(await years(1), c.y, true));
  log('pausa, retomada e troca de carta'); await next();
  // R4: TIME 2 erra e o TIME 1 rouba com a moeda.
  c = await listen(2);
  const ys = await years(2);
  if (slotFor(ys, c.y, false) === undefined) throw new Error('Sorteio com ano igual ao da mesa; rode de novo.');
  const before = (await years(1)).length;
  assert.match(await place(2, slotFor(ys, c.y, false), { bet: true, name: '07-roubo' }), /TIME 1 roubou/);
  const after = await years(1);
  assert.equal(after.length, before + 1); assert.deepEqual(after, [...after].sort((a, b) => a - b));
  assert.equal(await coins(t1), '0');
  log('aposta, roubo de carta e moeda consumida');
  await shot(host, '08-host-mesa');

  // Encerramento manual e nova partida.
  await btn(host, 'Sala').click(); await btn(host, 'ENCERRAR PARTIDA').click(); await btn(host, 'TOQUE DE NOVO PARA ENCERRAR').click();
  for (const p of [host, t1, t2]) assert.match(await p.getByTestId('winner').innerText(), /TIME 1\s*VENCEU!/);
  await sleep(900); await shot(host, '09-final'); await shot(t1, '09-final-time');
  await btn(host, 'NOVA PARTIDA').click(); await btn(host, 'INICIAR PARTIDA').click();
  await btn(host, 'INICIAR RODADA').click(); await t2.getByText('É a sua vez!').waitFor();
  log('encerramento, tela final e nova partida (o outro time começa)');
  for (const p of [host, t1, t2]) {
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(over <= 0, 'a página rola para o lado');
  }
  assert.deepEqual(errors, []);
  log('nenhum erro de JavaScript nos três celulares');
}

async function image(locator) {
  return `data:image/png;base64,${(await locator.screenshot()).toString('base64')}`;
}

// ───────────────────────── parte 2: protocolo ─────────────────────────
function connect(code, token) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws/${code}`);
  const me = { ws, state: null, token, msgs: [], rid: 0 };
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', token }));
  ws.onmessage = (e) => { const m = JSON.parse(e.data); me.msgs.push(m); if (m.t === 'state') me.state = m.state; if (m.t === 'joined') me.token = m.token; };
  me.until = async (f, what) => { for (let i = 0; i < 400; i++) { const v = f(me); if (v) return v; await sleep(15); } throw new Error(`esperando: ${what ?? f}`); };
  me.act = async (act) => {
    const rid = ++me.rid; ws.send(JSON.stringify({ t: 'act', rid, act }));
    const r = await me.until((x) => x.msgs.find((m) => m.t === 'ack' && m.rid === rid), act.a);
    const v = me.msgs.length; if (me.state) await me.until((x) => x.msgs.length > v || ['state', 'lobby'].includes(x.msgs.at(-1).t)); return r.error;
  };
  return me;
}
/** Sete partidas seguidas do mesmo host, alternando salas: nenhuma carta das 5 anteriores volta. */
async function noRepeat() {
  const hostId = 'ab'.repeat(16);
  const past = [];
  let host, code, token;
  for (let m = 0; m < 7; m++) {
    if (m % 2 === 0) { // sala nova; nas ímpares, "nova partida" na mesma sala
      ({ code, token } = await (await fetch(`${BASE}/api/rooms`, { method: 'POST', body: JSON.stringify({ hostId }) })).json());
      host = connect(code, token);
      for (const role of ['team1', 'team2']) { const p = connect(code, null); await p.until((x) => x.msgs.length, 'lobby'); p.ws.send(JSON.stringify({ t: 'join', role })); }
      await host.until((h) => h.state?.teams.every((t) => t.connected), 'times');
    } else assert.equal(await host.act({ a: 'rematch' }), undefined);
    assert.equal(await host.act({ a: 'start' }), undefined);
    const drawn = new Set();
    for (let i = 0; i < 60; i++) {
      assert.equal(await host.act({ a: i ? 'swapCard' : 'round' }), undefined);
      const id = host.state.round.card.id;
      assert.ok(!drawn.has(id), 'carta repetida na partida');
      assert.ok(!past.slice(-5).some((s) => s.has(id)), `partida ${m + 1} repetiu uma carta das 5 anteriores`);
      drawn.add(id); host.msgs.length = 0;
    }
    past.push(drawn);
    assert.equal(await host.act({ a: 'end' }), undefined);
  }
  log('7 partidas seguidas com 60 cartas cada, em salas alternadas: nada repetido em 5 partidas');
}
async function protocolGame() {
  const { code, token } = await (await fetch(`${BASE}/api/rooms`, { method: 'POST' })).json();
  assert.equal((await fetch(`${BASE}/api/rooms/ZZZZZZ`)).status, 404);
  const host = connect(code, token);
  let a = connect(code, null), b = connect(code, null), x = connect(code, null), dj = connect(code, null);
  for (const p of [a, b, x, dj]) await p.until((m) => m.msgs.some((k) => k.t === 'lobby'), 'lobby');
  assert.ok(await host.act({ a: 'start' }), 'iniciou sem times');
  // Dois celulares disputam o mesmo time ao mesmo tempo: só um entra.
  a.ws.send(JSON.stringify({ t: 'join', role: 'team1' })); x.ws.send(JSON.stringify({ t: 'join', role: 'team1' }));
  await sleep(300);
  assert.equal([a, x].filter((p) => p.token).length, 1); if (!a.token) [a, x] = [x, a];
  assert.equal(x.state, null); assert.ok(await x.act({ a: 'bet' }));
  b.ws.send(JSON.stringify({ t: 'join', role: 'team2' })); dj.ws.send(JSON.stringify({ t: 'join', role: 'dj' }));
  await host.until((h) => h.state?.teams[1].connected && h.state.dj.connected, 'times conectados');
  assert.equal(await host.act({ a: 'start' }), undefined);

  const seen = new Set();
  for (let n = 1; ; n++) {
    assert.equal(await host.act({ a: 'round' }), undefined);
    if (host.state.phase === 'ended') break;
    const r = await host.until((h) => h.state.round?.n === n && h.state.round, 'rodada');
    assert.ok(!seen.has(r.card.id), 'carta repetida'); seen.add(r.card.id);
    const p = r.team === 1 ? a : b, o = r.team === 1 ? b : a;
    assert.ok(await o.act({ a: 'confirm' })); assert.ok(await p.act({ a: 'judge', ok: true }));
    assert.equal(await dj.act({ a: 'scan', text: r.track.url }), undefined);
    assert.ok(await p.act({ a: 'listenDone' }), 'pulou os 10 s');
    assert.equal(await host.act({ a: 'listenDone' }), undefined);
    if (n === 4) { // queda e reconexão no meio da jogada
      const old = p.token; p.ws.close(); await host.until((h) => !h.state.teams[r.team - 1].connected, 'queda percebida');
      const q = connect(code, old); await q.until((m) => m.state?.phase === 'place', 'reconexão');
      if (r.team === 1) a = q; else b = q;
    }
    const pl = r.team === 1 ? a : b;
    const ys = host.state.teams[r.team - 1].timeline.map((c) => c.year);
    await pl.act({ a: 'slot', slot: ys.filter((y) => y < r.card.year).length });
    assert.equal(await pl.act({ a: 'confirm' }), undefined);
    // O que os times receberam até aqui não pode conter a carta.
    for (const t of [a, b]) for (const m of t.msgs) if (m.t === 'state' && m.state.round?.n === n) {
      assert.ok(!m.state.round.card && !m.state.round.track && m.state.round.judged === null, 'vazou a carta para um time');
    }
    assert.equal(await host.act({ a: 'judge', ok: false }), undefined); assert.equal(await host.act({ a: 'reveal' }), undefined);
    for (const t of [a, b, host, dj]) t.msgs.length = 0;
  }
  assert.equal(host.state.winner, 1); assert.equal(host.state.teams[0].timeline.length, 10);
  assert.ok(host.state.teams.every((t) => t.timeline.every((c, i, l) => !i || l[i - 1].year <= c.year)));
  log('partida inteira até 10 cartas, com DJ, disputa de vaga, sigilo e reconexão');
  for (const p of [a, b, x, dj, host]) p.ws.close();
}
