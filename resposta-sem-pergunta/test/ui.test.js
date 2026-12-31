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
    for (const [i, n] of ['Ana', 'Beto', '<i>Caio'].entries()) await p.fill('#name' + i, n);
    await shot('2-montar'); await p.click('[data-a=size][data-v="40"]'); await p.click('[data-a=begin]');
    let g = (await S()).game; const card = CARDS[g.round.card], w = E.words(card), html = await p.content();
    assert.ok(!html.includes(card.q), 'a frase não pode estar na página');
    assert.equal(await p.locator('.tile').count(), w.length);
    assert.ok(!/\d/.test(await p.textContent('#tiles')), 'as cartas não têm números');
    assert.ok(await p.isDisabled('#text')); assert.ok(await p.isDisabled('#btnSend')); await shot('3-escolher');
    if (width < 760) {
      assert.ok(!await p.isVisible('#board'), 'tabuleiro fora da tela da frase'); await p.click('#btnMap');
      assert.ok(await p.isVisible('#board')); assert.ok(!await p.isVisible('#tiles')); await shot('3b-tabuleiro'); await p.setViewportSize({ width: 844, height: 600 }); assert.ok(await p.isVisible('#tiles') && await p.isVisible('#text'), 'girar não esconde a frase'); await p.setViewportSize({ width, height }); await p.click('#btnMap');
    } else assert.ok(await p.isVisible('#board'));
    assert.ok(await p.isVisible('#tiles'));
    for (const s of ['#text', '#btnSend', '[data-a=pass]', '#whoName']) assert.ok(await p.locator(s).evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.width > 0; }), `${tag}: ${s} fora da tela`);
    const open = async i => { await p.click(`[data-a=tile][data-i="${i}"]`); await pause(); };
    await open(1); assert.equal(await p.textContent('.tile >> nth=1'), w[1]); assert.equal(await p.textContent('#whoName'), 'Ana');
    assert.ok(await p.isDisabled('#btnSend'), 'sem texto não confirma'); assert.equal(await p.locator('button.tile:enabled').count(), 0, 'só uma palavra por vez');
    await shot('4-revelou'); await p.fill('#text', 'zzzz'); await p.click('#btnSend');
    assert.equal(await p.textContent('#whoName'), 'Beto'); assert.ok((await p.textContent('#msg')).includes('errou')); await shot('5-errou'); await pause();
    await open(0); await p.click('[data-a=pass]'); assert.equal(await p.textContent('#whoName'), '<i>Caio'); await pause();
    await p.reload(); assert.equal(await p.textContent('#whoName'), '<i>Caio', 'a partida volta depois de recarregar');
    await open(w.length - 1); await p.fill('#text', card.a[0]); await p.keyboard.press('Enter'); await shot('7-venceu'); await pause();
    await p.click('[data-a=advance]'); await p.waitForTimeout(1200); await shot('8-andando');
    await p.waitForFunction(() => !document.getElementById('game').classList.contains('moving'), null, { timeout: 9000 });
    g = (await S()).game; assert.equal(g.players[2].pos, w.length - 3); assert.equal(g.cur, 1); await pause();
    for (let i = g.round.slots.length; i--;) { await open(i); await p.click('[data-a=pass]'); await pause(); }
    await shot('9-sem-palavras'); await p.click('[data-a=giveUp]'); await p.click('#askYes'); await pause(); await p.click('[data-a=advance]'); await pause();
    await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload();
    for (let k = 0; k < 12 && (await S()).screen !== 'win'; k++) {
      g = (await S()).game; await open(0); await p.fill('#text', CARDS[g.round.card].a[0]); await p.keyboard.press('Enter'); await pause();
      await p.click('[data-a=advance]'); await p.waitForFunction(() => !document.getElementById('game').classList.contains('moving') || document.getElementById('game').hidden, null, { timeout: 9000 }); await pause();
      if ((await S()).game.phase === 'win') await p.waitForSelector('#win:not([hidden])');
    }
    assert.equal((await S()).screen, 'win'); await shot('10-vitoria');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(errors, []);
    await p.close(); console.log('ok', tag);
  }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
