// Regras do jogo, sem nada de tela. Cada função devolve false quando a jogada não é permitida.
// Fases: word (escolher e digitar) -> bonus (acertou a palavra) -> result (alguém acertou a resposta) -> word | win
const Engine = (() => {
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const flat = s => norm(s).replace(/ /g, '');
  const bare = s => norm(s).replace(/^(o|a|os|as|um|uma) (?=.)/, '').replace(/ /g, '');
  const words = card => card.q.split(/\s+/).map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));

  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
      row = next;
    }
    return row[b.length];
  }
  // A palavra tem de ser exata (sem contar acento e maiúscula). A resposta final perdoa um erro de
  // digitação a partir de 6 letras e dois a partir de 11, nunca em números.
  const sameWord = (a, b) => flat(a) !== '' && flat(a) === flat(b);
  function sameAnswer(text, card) {
    const t = bare(text);
    return t !== '' && card.a.some(x => {
      const y = bare(x);
      if (t === y) return true;
      if (/\d/.test(t + y) || y.length < 6) return false;
      return distance(t, y) <= (y.length < 11 ? 1 : 2);
    });
  }

  const shuffle = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function newGame({ players, size }, cards, seen = [], rnd = Math.random) {
    const old = new Set(seen), ids = cards.map(c => c.id);
    const g = {
      id: Math.floor(rnd() * 1e9), size, players: players.map(p => ({ name: p.name, look: p.look, pos: 0, wins: 0, words: 0 })),
      deck: [...shuffle(ids.filter(i => old.has(i)), rnd), ...shuffle(ids.filter(i => !old.has(i)), rnd)], // sai do fim: inéditas primeiro
      starter: -1, cur: 0, rounds: 0, phase: 'word', round: null, last: null, winner: null
    };
    deal(g, cards, rnd);
    return g;
  }
  function deal(g, cards, rnd) {
    if (!g.deck.length) g.deck = shuffle(cards.map(c => c.id).filter(i => cards.length < 2 || i !== g.round.card), rnd);
    const id = g.deck.pop();
    g.starter = g.cur = (g.starter + 1) % g.players.length;
    g.round = { card: id, slots: words(cards[id]).map(() => null), result: null };
    g.rounds++; g.phase = 'word'; g.last = null;
  }

  const used = g => g.round.slots.filter(Boolean).length;
  const worth = g => g.round.slots.length - used(g);
  const free = g => g.round.slots.flatMap((s, i) => s ? [] : [i]);
  const next = g => { g.cur = (g.cur + 1) % g.players.length; g.phase = 'word'; };

  function guess(g, cards, i, text) {
    if (g.phase !== 'word' || !Number.isInteger(i) || g.round.slots[i] !== null || !flat(text)) return false;
    const word = words(cards[g.round.card])[i], ok = sameWord(text, word), by = g.cur;
    g.round.slots[i] = ok ? { ok, by, text: word } : { ok, by, text: String(text).trim() };
    g.last = { type: ok ? 'hit' : 'miss', by, i, text: g.round.slots[i].text };
    if (ok) { g.players[by].words++; g.phase = 'bonus'; } else next(g);
    return true;
  }
  function answer(g, cards, text) {
    if ((g.phase !== 'word' && g.phase !== 'bonus') || !flat(text)) return false;
    const by = g.cur;
    if (sameAnswer(text, cards[g.round.card])) {
      g.round.result = { by, steps: worth(g), total: g.round.slots.length, used: used(g) };
      g.last = null; g.phase = 'result';
    } else { g.last = { type: 'wrong', by, text: String(text).trim() }; next(g); }
    return true;
  }
  // Passar só depois de acertar a palavra, ou quando não sobrou nenhuma para escolher.
  const canPass = g => g.phase === 'bonus' || (g.phase === 'word' && worth(g) === 0);
  function pass(g) { if (!canPass(g)) return false; g.last = { type: 'pass', by: g.cur }; next(g); return true; }
  // Saída para a mesa que não sabe a resposta: só com todas as palavras gastas, quando a frase já vale 0.
  function giveUp(g) {
    if (g.phase !== 'word' || worth(g) !== 0) return false;
    g.round.result = { by: null, steps: 0, total: g.round.slots.length, used: used(g) }; g.last = null; g.phase = 'result'; return true;
  }
  // Fecha a rodada: move o peão e sorteia a próxima frase. Devolve o movimento feito.
  function advance(g, cards, rnd = Math.random) {
    if (g.phase !== 'result') return false;
    const { by, steps } = g.round.result, p = g.players[by], from = p ? p.pos : 0;
    if (p) { p.pos = Math.min(g.size, from + steps); p.wins++; }
    const move = { by, from, to: p ? p.pos : 0 };
    if (p && p.pos >= g.size) { g.phase = 'win'; g.winner = by; } else deal(g, cards, rnd);
    return move;
  }
  const ranking = g => [...g.players].sort((a, b) => b.pos - a.pos || b.wins - a.wins || b.words - a.words);
  return { norm, words, sameWord, sameAnswer, newGame, guess, answer, canPass, pass, giveUp, advance, used, worth, free, ranking };
})();
if (typeof module !== 'undefined') module.exports = Engine;
