const test = require('node:test'), assert = require('node:assert');
const E = require('../engine.js'), CARDS = require('../cards.js');
const players = n => Array.from({ length: n }, (_, i) => ({ name: 'J' + (i + 1), look: i }));
const only = [{ id: 0, q: 'Quem fez o gol da final da Copa de 2002?', a: ['Ronaldo', 'Fenômeno'] }];
const game = (n = 3) => E.newGame({ players: players(n), size: 40 }, only);

test('10 palavras, 3 reveladas, 7 casas', () => {
  const g = game();
  E.reveal(g, 3); assert.equal(g.cur, 0); E.answer(g, only, 'Pelé'); assert.equal(g.cur, 1); assert.equal(g.phase, 'pick');
  E.reveal(g, 6); E.pass(g); assert.equal(g.cur, 2);
  E.reveal(g, 1); E.answer(g, only, 'o ronaldo');
  assert.deepEqual(g.round.result, { by: 2, steps: 7, total: 10, used: 3 });
  assert.deepEqual(E.advance(g, only), { by: 2, from: 0, to: 7 });
  assert.equal(g.cur, 1, 'a rodada seguinte começa com o próximo jogador');
});
test('uma palavra e um palpite por vez', () => {
  const g = game();
  assert.equal(E.answer(g, only, 'Ronaldo'), false, 'precisa revelar antes'); assert.equal(E.pass(g), false);
  E.reveal(g, 0); assert.equal(E.reveal(g, 1), false);
  for (const t of ['', '  ', '?!']) assert.equal(E.answer(g, only, t), false, 'texto vazio não gasta a vez');
  assert.equal(E.giveUp(g), false); assert.equal(g.cur, 0);
  E.answer(g, only, 'x'); assert.equal(E.reveal(g, 0), false); assert.equal(E.reveal(g, 10), false); assert.equal(E.answer(g, only, 'Ronaldo'), false);
});
test('frase toda à mostra vale 0 e não trava', () => {
  const g = game(); for (let i = 0; i < 10; i++) { E.reveal(g, i); E.pass(g); }
  assert.equal(E.worth(g), 0); assert.equal(g.phase, 'answer'); E.pass(g); assert.equal(g.phase, 'answer');
  assert.equal(E.giveUp(g), true); assert.deepEqual(E.advance(g, only), { by: null, from: 0, to: 0 });
});
test('conferência da resposta', () => {
  const c = (...a) => ({ a });
  assert.ok(E.sameAnswer('  machado  DE assis', c('Machado de Assis')));
  assert.ok(E.sameAnswer('jupter', c('Júpiter')));
  assert.ok(!E.sameAnswer('Áustria', c('Austrália')));
  assert.ok(!E.sameAnswer('1889', c('1888')));
  assert.ok(!E.sameAnswer('Roma', c('Rosa')));
});
test('cartas bem formadas', () => {
  assert.equal(new Set(CARDS.map(c => c.q)).size, CARDS.length);
  CARDS.forEach((c, i) => {
    assert.equal(c.id, i); assert.ok(c.q.endsWith('?')); assert.ok(c.a.length && c.a.every(a => a.trim()), c.q);
    const w = E.words(c); assert.ok(w.length >= 13 && w.length <= 24, `${w.length}: ${c.q}`); assert.ok(w.every(x => E.norm(x)), c.q);
    assert.ok(!(' ' + E.norm(c.q) + ' ').includes(' ' + E.norm(c.a[0]) + ' ') && c.a.every(a => a.length < 2 || !(' ' + E.norm(c.q) + ' ').includes(' ' + E.norm(a) + ' ')), 'resposta na pergunta: ' + c.q);
  });
});
test('500 partidas simuladas terminam', () => {
  for (let k = 0; k < 500; k++) {
    const g = E.newGame({ players: players(2 + k % 7), size: [40, 80, 120][k % 3] }, CARDS);
    let n = 0;
    while (g.phase !== 'win') {
      assert.ok(++n < 20000);
      const cur = g.cur, r = Math.random(), hid = g.round.slots.flatMap((s, i) => s ? [] : [i]);
      if (g.phase === 'result') { E.advance(g, CARDS); continue; }
      if (g.phase === 'pick') { assert.ok(E.reveal(g, hid[Math.floor(r * hid.length)])); assert.equal(g.cur, cur); continue; }
      if (r < .2) { E.answer(g, CARDS, CARDS[g.round.card].a[0]); assert.equal(g.phase, 'result'); continue; }
      if (r < .3 && !hid.length) { E.giveUp(g); continue; }
      if (r < .6) E.pass(g); else E.answer(g, CARDS, 'zzz');
      assert.notEqual(g.cur, cur);
    }
    assert.equal(g.players[g.winner].pos, g.size);
  }
});
