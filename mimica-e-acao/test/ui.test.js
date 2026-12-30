// Joga no navegador até a vitória: node mimica-e-acao/test/ui.test.js [cenário|todos] [pasta-das-capturas]
// Quase todos os cenários começam perto do fim para o teste ser curto.
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
const only = process.argv[2] || 'todos', out = process.argv[3], url = 'file://' + path.resolve(__dirname, '../index.html');
(async () => {
  const br = await chromium.launch(), errs = [];
  const run = async (name, w, h, teams, size) => {
    const p = await br.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }), snap = {};
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    const shot = async k => { if (out && !snap[k]) { snap[k] = 1; await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${name}-${k}.png` }); } };
    const fits = async k => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('stage').scrollWidth <= innerWidth), 'rolagem lateral: ' + name + ' ' + k);
    const act = async a => p.click((await p.isVisible('#stage') ? '#stage ' : '') + `[data-a="${a}"]:visible`, { timeout: 4000 });
    const st = () => p.evaluate(() => { const g = JSON.parse(localStorage['mimica-acao-v1']).game; return { ph: g.phase, cur: g.cur, out: g.round.outcome, sp: g.special, pos: g.teams.map(t => t.pos), parts: g.round.parts, rounds: g.rounds }; });
    await p.goto(url); await shot('1home'); await fits('home');
    await act('new'); for (let i = 2; i < teams; i++) await p.click('#moreTeams');
    await p.fill('#players0', 'Ana, Beto'); await p.click(`[data-a=size][data-v="${size}"]`); await p.click('[data-a=time][data-v="30"]');
    await shot('2setup'); await fits('setup'); await act('begin'); await shot('3board');
    await act('rules'); await shot('4rules'); await p.click('#dlgRules [data-a=close]');
    if (teams > 2 || size > 40) {
      await p.addInitScript(() => {
        const k = 'mimica-acao-v1'; if (sessionStorage.perto) return; sessionStorage.perto = 1;
        const s = JSON.parse(localStorage[k]), g = s.game; g.teams.forEach((t, i) => t.pos = g.size - (g.size > 40 ? 12 : 24) + i);
        const q = g.tiles[g.teams[g.cur].pos]; g.round.cat = q.cat; g.round.sp = q.sp; g.round.wild = false; localStorage[k] = JSON.stringify(s);
      });
      await p.reload(); assert.equal((await st()).pos[0], size - (size > 40 ? 12 : 24)); await shot('3perto');
    }
    let guard = 0, timedOut = false;
    for (;;) {
      assert.ok(guard++ < 400);
      await p.waitForSelector('#panel:not(.off) [data-a=draw], #win:not([hidden])', { timeout: 15000 });
      const s = await st(); if (s.ph === 'win') break;
      if (guard === 8) await shot('3meio');
      await act('draw'); await p.waitForTimeout(420); await shot('5verso');
      assert.equal(await p.locator('#word').count(), 0, 'palavra vazou antes de revelar');
      await act('show'); await shot('6carta'); await fits('carta');
      if (guard === 2) { await act('hide'); assert.equal(await p.locator('#word').count(), 0); await act('show'); await act('swap'); assert.ok(await p.locator('[data-a=swap]').isDisabled()); }
      await act('start'); await p.waitForTimeout(420); await shot('7tempo'); await fits('tempo');
      if (guard === 1) { // menu pausa, recarregar mantém a rodada pausada
        await act('menu'); const a = await p.textContent('#secs'); await p.waitForTimeout(1300); assert.equal(await p.textContent('#secs'), a);
        await p.reload(); assert.equal(await p.textContent('#btnPause'), 'Retomar'); assert.equal(await p.textContent('#secs'), a); await act('pause');
      }
      if (teams === 2 && !timedOut) {
        timedOut = true; const t0 = Date.now(); await p.waitForSelector('#stage.last'); await shot('8final');
        await p.waitForSelector('#stage.boom', { timeout: 32000 }); console.log('zerou em', (Date.now() - t0) / 1000, 's (esperado perto de 29)'); await shot('9zero'); await p.waitForTimeout(420);
      } else { await p.evaluate(m => { const b = document.querySelector(m); b.click(); b.click(); }, Math.random() < .85 ? '#btnHit' : '#btnMiss'); await p.waitForTimeout(420); }
      const r = await st(); assert.equal(r.ph, 'result'); await shot('10' + r.out); await fits('resultado');
      await p.evaluate(() => { const b = document.querySelector('[data-a=apply]'); b.click(); b.click(); });
      const q = await st(); assert.equal(q.pos[r.cur], Math.min(size, r.pos[r.cur] + r.parts.reduce((a, x) => a + x.steps, 0)), 'avanço errado');
      if (q.ph === 'special') {
        await p.waitForSelector('#stage:not([hidden]) .medal'); await shot('11' + q.sp.type); await fits('especial');
        if (q.sp.type === 'surpresa') { await act('reveal'); await p.waitForTimeout(420); }
        await p.locator(q.sp.type === 'troca' ? '[data-a=target]' : '[data-a=resolve]').first().click();
      }
    }
    await shot('12vitoria'); await fits('vitoria');
    const g = await st(); console.log(name, teams, 'equipes', size, 'casas', g.rounds, 'rodadas, final', g.pos.join(' '));
    await act('again'); assert.deepEqual((await st()).pos, Array(teams).fill(0));
    await act('menu'); await p.click('#dlgMenu [data-a=home]'); await act('continue'); assert.ok(await p.locator('#panel:not(.off) [data-a=draw]').isVisible());
    await act('menu'); await act('restart'); await p.click('#askYes'); assert.equal((await st()).rounds, 0);
    await p.close();
  };
  const all = [['cel', 390, 844, 6, 40], ['mini', 360, 640, 2, 80], ['pc', 1280, 760, 4, 120], ['tablet', 768, 1024, 3, 80], ['deitado', 844, 390, 2, 40]];
  await Promise.all(all.filter(a => only === 'todos' || a[0] === only).map(a => run(...a)));
  await br.close(); assert.deepEqual(errs, []); console.log('tudo certo');
})().catch(e => { console.error(e); process.exit(1); });
