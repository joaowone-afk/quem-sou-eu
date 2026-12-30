// Joga uma rodada completa no navegador, no celular e no computador. Uso: node test/ui.test.js [pasta para as imagens]
const { chromium } = require('playwright'), assert = require('node:assert'), path = require('node:path');
const E = require('../engine.js'), CARDS = require('../cards.js'), shots = process.argv[2];
(async () => {
  const b = await chromium.launch();
  await Promise.all([['cel', 390, 760], ['mini', 360, 560], ['meio', 720, 800], ['pc', 1280, 800]].map(async ([tag, width, height]) => {
    const p = await (await b.newContext({ viewport: { width, height } })).newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const shot = async n => { if (shots) { await p.waitForTimeout(450); await p.screenshot({ path: path.join(shots, `${tag}-${n}.png`) }); } };
    const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('resposta-sem-pergunta-v1')));
    const pause = () => p.waitForTimeout(550);
    await p.goto('file://' + path.join(__dirname, '../index.html')); await shot('1-inicio');
    await p.click('[data-a=new]'); await p.click('[data-a=add]');
    for (const [i, n] of ['Ana', 'Beto', '<b>Caio</b>'].entries()) await p.fill('#name' + i, n);
    await shot('2-montar'); await p.click('[data-a=size][data-v="20"]'); await p.click('[data-a=begin]');
    let g = (await S()).game; const card = CARDS[g.round.card], w = E.words(card), html = await p.content();
    assert.ok(!html.includes(card.q), 'a frase não pode estar na página');
    assert.equal(await p.locator('.tile').count(), w.length);
    assert.ok(await p.isDisabled('#btnSend'));
    await p.fill('#text', 'nada'); assert.ok(await p.isDisabled('#btnSend'), 'texto sem posição');
    await p.fill('#text', ''); await p.click('.tile >> nth=1'); assert.ok(await p.isDisabled('#btnSend'), 'posição sem texto');
    for (const s of ['#text', '#btnSend', '[data-a=openFinal]', '#whoName', '#pick']) assert.ok(await p.locator(s).evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.width > 0; }), `${tag}: ${s} fora da tela`);
    await p.fill('#text', 'errada'); await shot('3-digitando'); await p.click('#btnSend');
    assert.equal(await p.textContent('#whoName'), 'Beto'); assert.ok((await p.textContent('#msg')).includes('errou')); await shot('4-errou'); await pause();
    await p.click('.tile >> nth=0'); await p.fill('#text', w[0].toUpperCase()); await p.keyboard.press('Enter');
    assert.equal((await S()).game.phase, 'bonus'); assert.ok(await p.isDisabled('#text')); await shot('5-acertou'); await pause();
    await p.click('[data-a=openFinal]'); await p.fill('#text', 'zzzz'); await shot('6-final'); await p.click('#btnSend');
    assert.equal(await p.textContent('#whoName'), '<b>Caio</b>'); await pause();
    await p.reload(); assert.equal(await p.textContent('#whoName'), '<b>Caio</b>', 'a partida volta depois de recarregar');
    await p.click('[data-a=openFinal]'); await p.fill('#text', card.a[0]); await p.click('#btnSend'); await shot('7-venceu'); await pause();
    await p.click('[data-a=advance]'); await p.waitForTimeout(1500); await shot('8-andando');
    await p.waitForFunction(() => !document.getElementById('game').classList.contains('moving'), null, { timeout: 9000 });
    g = (await S()).game; assert.equal(g.players[2].pos, w.length - 2); assert.equal(g.cur, 1); await pause();
    for (let i = E.words(CARDS[g.round.card]).length; i--;) { await p.click('[data-a=next]'); await p.fill('#text', 'xx'); await p.click('#btnSend'); await pause(); }
    await shot('9-sem-palavras'); await p.click('[data-a=giveUp]'); await p.click('#askYes'); await pause(); await p.click('[data-a=advance]'); await pause();
    for (let k = 0; k < 12 && (await S()).screen !== 'win'; k++) {
      g = (await S()).game; await p.click('[data-a=openFinal]'); await p.fill('#text', CARDS[g.round.card].a[0]); await p.keyboard.press('Enter'); await pause();
      await p.click('[data-a=advance]'); await p.waitForFunction(() => !document.getElementById('game').classList.contains('moving') || document.getElementById('game').hidden, null, { timeout: 9000 }); await pause();
      if ((await S()).game.phase === 'win') await p.waitForSelector('#win:not([hidden])');
    }
    assert.equal((await S()).screen, 'win'); await shot('10-vitoria');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(errors, []);
    await p.close(); console.log('ok', tag);
  }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
