const test = require('node:test'), assert = require('node:assert');
const E = require('../engine.js'), CARDS = require('../cards.js');
const players = n => Array.from({ length: n }, (_, i) => ({ name: 'J' + (i + 1), look: i }));
const only = [{ id: 0, q: 'Quem fez o gol da final da Copa de 2002?', a: ['Ronaldo', 'Fenômeno'] }];
const game = (n = 3) => E.newGame({ players: players(n), size: 40 }, only);

test('exemplo das regras: 10 palavras, 3 usadas, 7 casas', () => {
  const g = game();
  assert.equal(g.round.slots.length, 10); assert.equal(g.cur, 0);
  E.guess(g, only, 3, 'filme'); assert.equal(g.cur, 1); assert.equal(g.phase, 'word');
  E.guess(g, only, 6, 'DA'); assert.equal(g.cur, 1); assert.equal(g.phase, 'bonus');
  E.answer(g, only, 'Pelé'); assert.equal(g.cur, 2);
  E.guess(g, only, 1, 'fêz'); assert.equal(g.phase, 'bonus');
  E.answer(g, only, 'o ronaldo');
  assert.deepEqual(g.round.result, { by: 2, steps: 7, total: 10, used: 3 });
  assert.deepEqual(E.advance(g, only), { by: 2, from: 0, to: 7 });
  assert.equal(g.cur, 1, 'a rodada seguinte começa com o próximo jogador');
});
test('uma palavra por turno e posições não se repetem', () => {
  const g = game();
  E.guess(g, only, 0, 'quem');
  assert.equal(E.guess(g, only, 1, 'fez'), false);
  E.pass(g);
  assert.equal(E.guess(g, only, 0, 'quem'), false); assert.equal(g.cur, 1);
  E.guess(g, only, 5, 'copa'); assert.equal(E.guess(g, only, 5, 'final'), false);
  assert.ok(!JSON.stringify(g.round).includes('final'), 'a palavra verdadeira não aparece ao errar');
});
test('texto vazio ou só pontuação não gasta a vez', () => {
  const g = game();
  for (const t of ['', '  ', '?!']) { assert.equal(E.guess(g, only, 0, t), false); assert.equal(E.answer(g, only, t), false); }
  assert.equal(E.guess(g, only, null, 'quem'), false); assert.equal(E.guess(g, only, 10, 'x'), false); assert.equal(g.cur, 0);
});
test('resposta final antes de qualquer palavra vale a frase inteira', () => {
  const g = game(); E.answer(g, only, 'fenomeno'); assert.equal(g.round.result.steps, 10);
});
test('não dá para passar sem jogar, nem desistir com palavras sobrando', () => {
  const g = game(); assert.equal(E.pass(g), false); assert.equal(E.giveUp(g), false);
  for (let i = 0; i < 10; i++) E.guess(g, only, i, 'xx');
  assert.equal(E.worth(g), 0); assert.equal(E.pass(g), true); assert.equal(g.phase, 'word');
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
    const w = E.words(c); assert.ok(w.length >= 5 && w.length <= 13, `${w.length}: ${c.q}`); assert.ok(w.every(x => E.norm(x)), c.q);
    assert.ok(!(' ' + E.norm(c.q) + ' ').includes(' ' + E.norm(c.a[0]) + ' '), 'resposta na pergunta: ' + c.q);
  });
});
test('500 partidas simuladas terminam', () => {
  for (let k = 0; k < 500; k++) {
    const g = E.newGame({ players: players(2 + k % 7), size: [20, 40, 60][k % 3] }, CARDS);
    let n = 0;
    while (g.phase !== 'win') {
      assert.ok(++n < 20000);
      const c = CARDS[g.round.card], f = E.free(g), cur = g.cur, r = Math.random();
      if (g.phase === 'result') { E.advance(g, CARDS); continue; }
      if (r < .15) { E.answer(g, CARDS, Math.random() < .5 ? c.a[0] : 'zzz'); if (g.phase !== 'result') assert.notEqual(g.cur, cur); }
      else if (g.phase === 'bonus') { E.pass(g); assert.notEqual(g.cur, cur); }
      else if (f.length) E.guess(g, CARDS, f[Math.floor(Math.random() * f.length)], Math.random() < .4 ? E.words(c)[f[0]] : 'zzz');
      else Math.random() < .5 ? E.pass(g) : E.giveUp(g);
    }
    assert.equal(g.players[g.winner].pos, g.size);
  }
});
