/**
 * Teste ponta-a-ponta: 3 navegadores independentes (celulares emulados) jogam
 * uma partida completa contra o servidor de produção compilado.
 *
 *   npm run build && node scripts/e2e.cjs
 *
 * Variáveis: E2E_PORT (4123), E2E_TIME_SCALE (0.5), E2E_SHOTS (pasta de screenshots).
 */
const { chromium, devices } = require('playwright');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const PORT = Number(process.env.E2E_PORT || 4123);
const SCALE = process.env.E2E_TIME_SCALE || '0.5';
const BASE = process.env.E2E_BASE || `http://localhost:${PORT}`;
const SHOTS = process.env.E2E_SHOTS || path.join(__dirname, '..', 'e2e-screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const log = (...a) => console.log('•', ...a);
let failures = 0;
const check = (cond, msg) => {
  if (cond) console.log('  ✅', msg);
  else {
    failures++;
    console.log('  ❌', msg);
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Conta bips (osciladores criados) para verificar que o áudio acompanha os cronômetros. */
const AUDIO_SPY = () => {
  window.__beeps = 0;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const orig = AC.prototype.createOscillator;
  AC.prototype.createOscillator = function () {
    window.__beeps++;
    return orig.call(this);
  };
};

async function main() {
  const external = !!process.env.E2E_BASE;
  const server = external ? null : spawn(process.execPath, ['server/dist/index.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT), TIME_SCALE: SCALE, HOST_GRACE_MS: '30000' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (server) await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => {
      process.stdout.write(`[server] ${d}`);
      if (String(d).includes('servidor em')) resolve();
    });
    server.on('exit', (c) => reject(new Error(`servidor saiu (${c})`)));
  });

  const browser = await chromium.launch();
  const mk = async (label, device) => {
    const context = await browser.newContext({ ...devices[device], deviceScaleFactor: 2 });
    await context.addInitScript(AUDIO_SPY);
    const page = await context.newPage();
    page.on('pageerror', (e) => {
      failures++;
      console.log(`  ❌ [${label}] erro JS: ${e.message}`);
    });
    return { label, context, page };
  };
  const host = await mk('host', 'Pixel 7');
  const bia = await mk('bia', 'iPhone 13');
  const caio = await mk('caio', 'iPhone SE');
  const all = [host, bia, caio];
  const shot = (p, name) => p.page.screenshot({ path: path.join(SHOTS, `${name}-${p.label}.png`) });
  const beeps = (p) => p.page.evaluate(() => window.__beeps);

  try {
    // ---------------------------------------------------------------- criação da sala
    log('Criação de sala');
    await host.page.goto(BASE);
    await shot(host, '01-home');
    await host.page.getByPlaceholder('Como te chamam?').fill('Ana');
    await host.page.getByRole('button', { name: /Criar partida/ }).click();
    const code = (await host.page.getByTestId('room-code').innerText()).trim();
    check(/^[A-Z0-9]{5}$/.test(code), `sala criada com código ${code}`);
    const link = await host.page.locator('text=/\\?sala=/').first().innerText();
    check(link.endsWith(`/?sala=${code}`), `link de convite gerado (${link})`);
    check(await host.page.locator('svg').filter({ has: host.page.locator('path') }).count() > 0, 'QR Code exibido');

    // ---------------------------------------------------------------- entrada via link e via código
    log('Entrada de jogadores (link e código)');
    await bia.page.goto(link);
    check(await bia.page.getByText(`Você foi convidado para a sala`).isVisible(), 'link abre direto na tela de entrada');
    await bia.page.getByPlaceholder('Como te chamam?').fill('Bia');
    await bia.page.getByRole('button', { name: 'Entrar na sala' }).click();
    await caio.page.goto(BASE);
    await caio.page.getByPlaceholder('Como te chamam?').fill('Caio');
    await caio.page.getByRole('button', { name: /Entrar em uma partida/ }).click();
    await caio.page.getByPlaceholder('ABCDE').fill(code.toLowerCase());
    await caio.page.getByRole('button', { name: 'Entrar na sala' }).click();
    await host.page.getByText('Caio', { exact: true }).waitFor();
    check(await host.page.getByTestId('player-list').locator('li').count() === 3, 'HOST vê os 3 jogadores');
    check(await bia.page.getByText('Aguardando o HOST iniciar a partida…').isVisible(), 'convidado vê sala de espera');

    // ---------------------------------------------------------------- organização pelo HOST
    log('Organização da ordem / renomear');
    await host.page.getByRole('button', { name: 'Renomear Bia' }).click();
    await host.page.locator('input[maxlength="20"]').fill('Bia Souza');
    await host.page.getByRole('button', { name: '✓' }).click();
    await bia.page.getByText('Bia Souza').first().waitFor();
    check(true, 'renomear propaga para o celular do jogador');
    // arrastar Caio (3º) para o topo usando a alça — com eventos de TOQUE reais (CDP)
    await host.page.evaluate(() => document.querySelector('[data-testid=player-list]').scrollIntoView({ block: 'center' }));
    const hb = await host.page.getByRole('button', { name: 'Arrastar Caio' }).boundingBox();
    const tb = await host.page.getByRole('button', { name: 'Arrastar Ana' }).boundingBox();
    const cdp = await host.context.newCDPSession(host.page);
    const x = hb.x + hb.width / 2;
    const y0 = hb.y + hb.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
    await sleep(250);
    for (let i = 1; i <= 15; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (tb.y + 4 - y0) * (i / 15) }] });
      await sleep(20);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const orderOf = async (p) => (await p.page.locator('li .truncate').allInnerTexts()).map((n) => n.split('\n')[0].replace('(você)', '').trim()).join('|');
    await sleep(500);
    check((await orderOf(caio)) === 'Caio|Ana|Bia Souza', `arrastar (toque) reordena — Caio vê: ${await orderOf(caio)}`);
    // setas ▲▼
    await host.page.getByRole('button', { name: 'Subir' }).nth(2).click();
    await sleep(300);
    check((await orderOf(bia)) === 'Caio|Bia Souza|Ana', `seta ▲ sobe jogador — ${await orderOf(bia)}`);
    await host.page.getByRole('button', { name: 'Descer' }).nth(1).click();
    await sleep(300);
    const finalOrder = await orderOf(bia);
    check(finalOrder === 'Caio|Ana|Bia Souza', `seta ▼ desce jogador — ordem final: ${finalOrder}`);
    await shot(host, '02-lobby');
    await shot(bia, '02-lobby');

    // ---------------------------------------------------------------- início sincronizado
    log('Início sincronizado + PREPARE-SE');
    const b0 = await Promise.all(all.map(beeps));
    await host.page.getByRole('button', { name: /Iniciar partida/ }).click();
    await Promise.all(all.map((p) => p.page.getByText('PREPARE-SE!').waitFor({ timeout: 3000 })));
    check(true, 'todos os 3 celulares mostraram PREPARE-SE!');
    check(await caio.page.locator('[data-rotated="yes"]').count() === 1, 'iPhone em pé: palco girado para paisagem');
    check(await host.page.getByText('↻ Vire o celular de lado').count() === 1, 'dica para virar o celular exibida');
    await sleep(500);
    await shot(caio, '03-prepare');

    // ---------------------------------------------------------------- apresentação 10 s
    log('Apresentação geral');
    await Promise.all(all.map((p) => p.page.getByText('OLHE PARA OS OUTROS JOGADORES!').waitFor({ timeout: 6000 })));
    const b1 = await Promise.all(all.map(beeps));
    check(b1.every((b, i) => b - b0[i] >= Math.ceil(5 * SCALE)), `bips da contagem de 5 s em todos (${b1.map((b, i) => b - b0[i]).join(', ')})`);
    const seen = {};
    for (const p of all) {
      const cards = await p.page.getByTestId('showcase-card').allInnerTexts();
      const self = await p.page.getByTestId('showcase-self').innerText();
      check(cards.length === 2 && self.includes('???'), `${p.label} vê 2 personagens e "???" no próprio card`);
      for (const c of cards) {
        const [who, ch] = c.split('\n').map((s) => s.trim());
        if (seen[who] && seen[who] !== ch) check(false, `inconsistência no personagem de ${who}`);
        seen[who] = ch;
      }
    }
    check(Object.keys(seen).length === 3 && new Set(Object.values(seen)).size === 3, `personagens únicos: ${JSON.stringify(seen)}`);
    await shot(host, '04-showcase');
    await shot(caio, '04-showcase');

    // ---------------------------------------------------------------- 1º turno (Caio)
    log('Turno do Caio: REVELAR');
    await caio.page.getByText('É A SUA VEZ!').waitFor({ timeout: 8000 });
    const b2 = await Promise.all(all.map(beeps));
    check(b2.every((b, i) => b - b1[i] >= Math.ceil(10 * SCALE)), `bips da contagem de 10 s (escala ${SCALE}) (${b2.map((b, i) => b - b1[i]).join(', ')})`);
    check(await host.page.getByTestId('current-character').innerText() === seen['Caio'], 'outros veem o personagem da vez');
    check(!(await caio.page.content()).includes(seen['Caio']), 'HTML do Caio NÃO contém o próprio personagem');
    await shot(caio, '05-your-turn');
    await caio.page.getByRole('button', { name: /REVELAR/ }).click();
    await caio.page.getByText('COLOQUE O CELULAR NA TESTA!').waitFor();
    await caio.page.getByTestId('reveal-name').waitFor({ timeout: 6000 });
    const revealed = await caio.page.getByTestId('reveal-name').innerText();
    check(revealed.toUpperCase() === seen['Caio'].toUpperCase(), `revelação mostra o personagem certo (${revealed})`);
    check((await host.page.getByTestId('reveal-name').count()) === 0, 'revelação não aparece nos outros celulares');
    check(await host.page.getByText(/OLHE A TESTA DE CAIO/).isVisible(), 'outros são avisados para olhar a testa');
    await shot(caio, '06-reveal');
    await caio.page.getByRole('button', { name: /QUAL A RESPOSTA/ }).waitFor({ timeout: 6000 });
    check(!(await caio.page.content()).includes(seen['Caio']), 'personagem escondido de novo após 5 s');

    log('Pergunta e respostas');
    await caio.page.getByRole('button', { name: /QUAL A RESPOSTA/ }).click();
    await host.page.getByText('QUAL A RESPOSTA?').waitFor();
    await host.page.getByRole('button', { name: /SIM/ }).click();
    await bia.page.getByRole('button', { name: /NÃO/ }).click();
    await bia.page.getByRole('button', { name: /SIM/ }).click();
    await caio.page.getByText('2 de 2 responderam').waitFor();
    check(await caio.page.getByText('A MAIORIA DISSE SIM').isVisible(), 'resposta predominante exibida ao jogador da vez');
    await shot(caio, '07-answers');
    await shot(bia, '07-answer');

    log('CONFERIR');
    await caio.page.getByRole('button', { name: /CONFERIR/ }).click();
    await caio.page.getByTestId('reveal-name').waitFor({ timeout: 6000 });
    await caio.page.getByRole('button', { name: /ACERTEI/ }).waitFor({ timeout: 6000 });
    check(true, 'CONFERIR: contagem → revelação → volta ao turno');

    log('ACERTEI');
    await caio.page.getByRole('button', { name: /ACERTEI/ }).click();
    await caio.page.getByText('VOCÊ DESCOBRIU QUEM É?').waitFor();
    await caio.page.getByRole('button', { name: 'VOLTAR AO JOGO' }).click();
    check(await caio.page.getByRole('button', { name: /CONFERIR/ }).isVisible(), 'VOLTAR AO JOGO mantém o turno');
    await caio.page.getByRole('button', { name: /ACERTEI/ }).click();
    await caio.page.getByRole('button', { name: /SIM, ACERTEI/ }).click();
    await host.page.getByText('É A SUA VEZ!').waitFor({ timeout: 4000 });
    check(true, 'turno passou automaticamente para Ana (2ª da ordem)');
    check(await bia.page.getByText('CAIO ACERTOU!').isVisible(), 'comemoração de acerto nos outros celulares');
    await shot(bia, '08-celebration');

    // ---------------------------------------------------------------- reconexão
    log('Reconexão');
    await bia.context.setOffline(true);
    await bia.page.getByText(/reconectando/i).waitFor({ timeout: 50000 });
    check(true, 'queda de internet detectada (banner de reconexão)');
    await sleep(1500);
    await bia.context.setOffline(false);
    await bia.page.getByText(/reconectando/i).waitFor({ state: 'detached', timeout: 15000 });
    check(await bia.page.getByText('VEZ DE').isVisible(), 'estado da partida recuperado após reconexão');
    await host.page.reload();
    await host.page.getByText('É A SUA VEZ!').waitFor({ timeout: 8000 });
    check(true, 'recarregar a página retoma a sessão no turno correto');

    // ---------------------------------------------------------------- turnos restantes
    for (const [p, name] of [[host, 'Ana'], [bia, 'Bia Souza']]) {
      log(`Turno de ${name}`);
      await p.page.getByText('É A SUA VEZ!').waitFor({ timeout: 6000 });
      const others = all.filter((x) => x !== p);
      check(await others[0].page.getByRole('button', { name: /REVELAR/ }).count() === 0, 'quem não é da vez não pode revelar');
      if (p === bia) {
        await host.page.getByRole('button', { name: 'Menu do HOST' }).click();
        check(await host.page.getByRole('button', { name: 'Remover' }).count() === 2, 'menu do HOST em jogo lista jogadores para remover/transferir');
        await shot(host, '08b-host-menu');
        await host.page.getByRole('button', { name: 'Fechar' }).click();
        check(await bia.page.getByRole('button', { name: 'Menu do HOST' }).count() === 0, 'não-HOST não tem o menu do HOST');
      }
      await p.page.getByRole('button', { name: /REVELAR/ }).click();
      await p.page.getByRole('button', { name: /ACERTEI/ }).waitFor({ timeout: 8000 });
      await p.page.getByRole('button', { name: /ACERTEI/ }).click();
      await p.page.getByRole('button', { name: /SIM, ACERTEI/ }).click();
    }

    // ---------------------------------------------------------------- final
    log('Classificação final');
    await Promise.all(all.map((p) => p.page.getByText('FIM DE JOGO!').waitFor({ timeout: 6000 })));
    const ranking = await host.page.getByTestId('ranking').locator('li').allInnerTexts();
    const order = ranking.map((r) => r.split('\n')[1]);
    check(order.join('|') === 'Caio|Ana|Bia Souza', `ranking pela ordem de conclusão: ${order.join(', ')}`);
    check(ranking[0].includes(seen['Caio']), 'ranking mostra o personagem recebido');
    await sleep(800);
    const b3 = await beeps(host);
    check(b3 > b2[0] + 10, 'sons de acerto/transição/vitória tocados');
    await shot(host, '09-final');
    check(await bia.page.getByText('Aguardando o HOST para jogar novamente…').isVisible(), 'só o HOST vê JOGAR NOVAMENTE');

    log('Jogar novamente');
    await host.page.getByRole('button', { name: /JOGAR NOVAMENTE/ }).click();
    await bia.page.getByText('Aguardando o HOST iniciar a partida…').waitFor();
    check(await host.page.getByTestId('player-list').locator('li').count() === 3, 'participantes mantidos na nova partida');

    log('Voltar ao menu');
    await caio.page.getByRole('button', { name: 'Sair da sala' }).click();
    await caio.page.getByRole('button', { name: /Criar partida/ }).waitFor();
    await host.page.getByText('(2)').waitFor();
    check(true, 'jogador sai e o HOST vê a lista atualizada');
  } catch (e) {
    failures++;
    console.error('  ❌ ERRO:', e.message);
    for (const p of all) await shot(p, 'zz-error').catch(() => {});
  } finally {
    await browser.close();
    server?.kill();
  }
  console.log(failures ? `\n❌ ${failures} falha(s)` : '\n✅ E2E completo sem falhas');
  process.exit(failures ? 1 : 0);
}

main();
