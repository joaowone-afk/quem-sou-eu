// node --test mimica-e-acao/test/*.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const { CARDS } = require('../cards.js');
const E = require('../engine.js');
const teams = n => Array.from({ length: n }, (_, i) => ({ name: 'T' + i, look: i, players: i % 2 ? ['A', 'B'] : [] }));

test('banco: 500+ cartas únicas e equilibradas', () => {
  assert.ok(CARDS.length >= 500);
  const norm = w => w.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase(), seen = {};
  for (const c of CARDS) { assert.ok(!seen[norm(c.word)], 'repetida: ' + c.word); seen[norm(c.word)] = 1; }
  for (const c of E.CATS) for (const l in E.LEVELS) assert.equal(CARDS.filter(k => k.cat === c && k.level === l).length, 36, c + l);
});

test('partidas completas: 2 a 6 equipes nos 3 tabuleiros', () => {
  const sp = new Set(), fx = new Set(), cats = new Set(), out = new Set();
  for (const size of [40, 80, 120]) for (let n = 2; n <= 6; n++) for (let g = 0; g < 60; g++) {
    const G = E.newGame({ teams: teams(n), size, time: 60 }, CARDS);
    assert.equal(G.tiles.length, size + 1);
    for (const s in E.SPECIALS) assert.ok(G.tiles.some(t => t.sp === s), size + ' sem ' + s);
    const used = {}, drawn = {}; let guard = 0, now = 1e6;
    while (G.phase !== 'win') {
      assert.ok(guard++ < 5000);
      const who = G.cur, tile = G.tiles[G.teams[who].pos], cat = G.round.cat;
      if (tile.cat) assert.equal(cat, tile.cat);
      assert.ok(E.draw(G, CARDS)); assert.equal(E.draw(G, CARDS), false);
      if (Math.random() < .1) { mark(); assert.ok(E.swap(G, CARDS)); assert.equal(E.swap(G, CARDS), false); }
      mark();
      function mark() {
        const c = CARDS[G.round.card]; cats.add(c.cat); assert.equal(c.cat, cat);
        drawn[cat] = drawn[cat] || new Set();
        if (drawn[cat].size === 108) drawn[cat] = new Set();
        assert.ok(!drawn[cat].has(c.id), 'carta repetida'); drawn[cat].add(c.id);
        if (tile.sp === 'desafio' && [...drawn[cat]].filter(i => CARDS[i].level === 'dificil').length < 36) assert.equal(c.level, 'dificil');
      }
      E.start(G, now);
      now += Math.random() * 75000; E.finish(G, CARDS, Math.random() < .7, now);
      assert.equal(E.finish(G, CARDS, true, now), false);
      const { outcome, parts } = G.round; out.add(outcome);
      const before = G.teams.map(t => t.pos), mv = E.apply(G);
      assert.equal(E.apply(G), false, 'avanço duplicado');
      const want = parts.reduce((a, p) => a + p.steps, 0);
      assert.equal(G.teams[who].pos, Math.min(size, before[who] + want));
      if (outcome !== 'hit') assert.equal(mv.length, 0);
      let again = false;
      if (G.phase === 'special') {
        sp.add(G.special.type);
        if (G.special.type === 'surpresa') { assert.equal(E.resolve(G), false); E.reveal(G); fx.add(G.special.effect); again = G.special.effect === 'denovo'; }
        if (G.special.type === 'troca') assert.equal(E.resolve(G, who), false);
        assert.ok(E.resolve(G, (who + 1) % n)); assert.equal(E.resolve(G, 0), false);
      }
      for (const t of G.teams) assert.ok(t.pos >= 0 && t.pos <= size);
      if (G.phase !== 'win') assert.equal(G.cur, again ? who : (who + 1) % n);
    }
    assert.equal(G.teams[G.winner].pos, size); assert.equal(E.ranking(G)[0].i, G.winner);
  }
  assert.equal(sp.size, 6); assert.equal(fx.size, 8); assert.equal(cats.size, 5); assert.equal(out.size, 3);
});

test('cronômetro: pausa não consome tempo e zero encerra como tempo esgotado', () => {
  const G = E.newGame({ teams: teams(2), size: 40, time: 30 }, CARDS);
  E.draw(G, CARDS); E.start(G, 0);
  assert.equal(E.remaining(G, 10000), 20000);
  E.pause(G, 10000); assert.equal(E.remaining(G, 99999), 20000);
  E.resume(G, 100000); assert.equal(E.remaining(G, 105000), 15000);
  E.finish(G, CARDS, true, 130000); assert.equal(G.round.outcome, 'timeout'); assert.equal(E.flip(G, CARDS), false);
});
