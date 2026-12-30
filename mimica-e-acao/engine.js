// Regras do jogo, sem nada de tela. Toda função que muda a partida confere a fase
// antes de agir e devolve false quando a ação não cabe: clique repetido não tem efeito.
const Engine = (() => {
  const CATS = ['pessoas', 'animais', 'objetos', 'acoes', 'filmes'];
  const LEVELS = { facil: { name: 'Fácil', steps: 3 }, medio: { name: 'Médio', steps: 4 }, dificil: { name: 'Difícil', steps: 6 } };
  const SPECIALS = {
    bonus:    { name: 'Casa Bônus',    text: 'Avance 2 casas adicionais.' },
    desafio:  { name: 'Casa Desafio',  text: 'Na próxima vez desta equipe, a carta será de nível difícil.' },
    retorno:  { name: 'Casa Retorno',  text: 'Volte 2 casas.' },
    turbo:    { name: 'Casa Turbo',    text: 'Na próxima vez desta equipe, um acerto vale mais 2 casas.' },
    troca:    { name: 'Casa Troca',    text: 'Escolha uma equipe para perder 1 casa.' },
    surpresa: { name: 'Casa Surpresa', text: 'Sorteie um efeito: pode ajudar, atrapalhar ou mexer com todo mundo.' }
  };
  const SURPRISES = {
    mais3:   'Avance 3 casas.',
    mais1:   'Avance 1 casa.',
    menos1:  'Volte 1 casa.',
    menos2:  'Volte 2 casas.',
    outras:  'Todas as outras equipes voltam 1 casa.',
    denovo:  'Joguem de novo! A próxima rodada também é de vocês.',
    lider:   'Quem está na frente volta 2 casas.',
    ultimo:  'Quem está em último lugar avança 2 casas.'
  };
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // Casa 0 = largada, casa `size` = chegada. Uma casa especial a cada 5, com posição e tipo variados.
  function makeTiles(size) {
    const tiles = []; let last = null;
    for (let i = 0; i <= size; i++) {
      tiles.push({ cat: i === 0 || i === size ? null : CATS[(i - 1) % 5], sp: null });
    }
    let bag = [];
    for (let i = 4; i <= size - 4; i += 5) {
      if (!bag.length) { bag = shuffle(Object.keys(SPECIALS)); if (bag[bag.length - 1] === last) bag.reverse(); }
      tiles[i + rnd(3) - 1].sp = last = bag.pop();
    }
    return tiles;
  }

  // Cartas vistas em partidas anteriores vão para o fundo do baralho.
  function makeDecks(cards, seen = []) {
    const old = new Set(seen), decks = {};
    for (const c of CATS) {
      const ids = cards.filter(k => k.cat === c).map(k => k.id);
      decks[c] = [...shuffle(ids.filter(i => !old.has(i))), ...shuffle(ids.filter(i => old.has(i)))];
    }
    return decks;
  }

  function newGame({ teams, size, time }, cards, seen) {
    const G = {
      id: Date.now() + '-' + rnd(1e6), size, time, tiles: makeTiles(size), decks: makeDecks(cards, seen),
      teams: teams.map(t => ({ name: t.name, look: t.look, players: [...(t.players || [])], pos: 0, hits: 0, misses: 0, turns: 0 })),
      cur: rnd(teams.length), phase: 'turn', round: null, special: null, winner: null, rounds: 0
    };
    beginTurn(G);
    return G;
  }

  function beginTurn(G) {
    const t = G.teams[G.cur], tile = G.tiles[t.pos];
    G.phase = 'turn'; G.special = null;
    G.round = {
      cat: tile.cat || CATS[rnd(5)], wild: !tile.cat, sp: tile.sp,
      player: t.players.length ? t.players[t.turns % t.players.length] : '',
      card: null, swaps: 1, rem: G.time * 1000, running: false, deadline: 0, outcome: null, parts: []
    };
  }

  function takeCard(G, cards, cat, hard) {
    let deck = G.decks[cat];
    if (!deck.length) deck = G.decks[cat] = shuffle(cards.filter(c => c.cat === cat && c.id !== G.round.card).map(c => c.id));
    let i = hard ? deck.findIndex(id => cards[id].level === 'dificil') : 0;
    if (i < 0) i = 0; // sem difíceis: melhor uma carta inédita de outro nível do que repetir
    return deck.splice(i, 1)[0];
  }

  function draw(G, cards) {
    if (G.phase !== 'turn') return false;
    G.round.card = takeCard(G, cards, G.round.cat, G.round.sp === 'desafio');
    G.phase = 'card'; return true;
  }
  function swap(G, cards) {
    if (G.phase !== 'card' || G.round.swaps < 1) return false;
    G.round.swaps--; G.round.card = takeCard(G, cards, G.round.cat, G.round.sp === 'desafio'); return true;
  }

  // O tempo é sempre calculado pelo relógio (prazo final), nunca contado por quadros da tela.
  function start(G, now) {
    if (G.phase !== 'card') return false;
    G.phase = 'round'; G.round.rem = G.time * 1000; G.round.deadline = now + G.round.rem; G.round.running = true; return true;
  }
  const remaining = (G, now) => G.round.running ? Math.min(G.time * 1000, Math.max(0, G.round.deadline - now)) : G.round.rem;
  function pause(G, now) {
    if (G.phase !== 'round' || !G.round.running) return false;
    G.round.rem = remaining(G, now); G.round.running = false; return true;
  }
  function resume(G, now) {
    if (G.phase !== 'round' || G.round.running) return false;
    G.round.deadline = now + G.round.rem; G.round.running = true; return true;
  }

  function scoreParts(G, cards) {
    const r = G.round, lv = LEVELS[cards[r.card].level], parts = [{ label: 'Carta ' + lv.name.toLowerCase(), steps: lv.steps }];
    if (r.rem >= G.time * 500) parts.push({ label: 'Acerto na primeira metade do tempo', steps: 1 });
    if (r.sp === 'turbo') parts.push({ label: 'Casa Turbo', steps: 2 });
    return parts;
  }
  function finish(G, cards, hit, now) {
    if (G.phase !== 'round') return false;
    const r = G.round;
    r.rem = remaining(G, now); r.running = false;
    r.outcome = r.rem <= 0 ? 'timeout' : hit ? 'hit' : 'miss';
    r.parts = r.outcome === 'hit' ? scoreParts(G, cards) : [];
    G.phase = 'result'; return true;
  }
  // Conserta um toque no botão errado, antes de o peão andar.
  function flip(G, cards) {
    if (G.phase !== 'result' || G.round.outcome === 'timeout') return false;
    G.round.outcome = G.round.outcome === 'hit' ? 'miss' : 'hit';
    G.round.parts = G.round.outcome === 'hit' ? scoreParts(G, cards) : []; return true;
  }

  function move(G, i, steps, moves) {
    const t = G.teams[i], from = t.pos;
    t.pos = Math.max(0, Math.min(G.size, from + steps));
    if (t.pos !== from) moves.push({ team: i, from, to: t.pos });
  }
  function checkWin(G) {
    let w = G.teams[G.cur].pos === G.size ? G.cur : G.teams.findIndex(t => t.pos === G.size);
    if (w < 0) return false;
    G.winner = w; G.phase = 'win'; G.special = null; return true;
  }
  function nextTurn(G, again) { if (!again) G.cur = (G.cur + 1) % G.teams.length; beginTurn(G); }

  function apply(G) {
    if (G.phase !== 'result') return false;
    const t = G.teams[G.cur], hit = G.round.outcome === 'hit', moves = [];
    G.rounds++; t.turns++; hit ? t.hits++ : t.misses++;
    if (hit) move(G, G.cur, G.round.parts.reduce((a, p) => a + p.steps, 0), moves);
    if (checkWin(G)) return moves;
    const sp = hit && G.tiles[t.pos].sp;
    if (sp) { G.phase = 'special'; G.special = { type: sp, effect: null }; }
    else nextTurn(G);
    return moves;
  }
  function reveal(G) {
    if (G.phase !== 'special' || G.special.type !== 'surpresa' || G.special.effect) return false;
    const keys = Object.keys(SURPRISES); G.special.effect = keys[rnd(keys.length)]; return true;
  }
  // Efeitos não encadeiam: quem é levado a outra casa especial por um efeito não ativa a nova.
  function resolve(G, target) {
    if (G.phase !== 'special') return false;
    const { type, effect } = G.special, me = G.cur, moves = []; let again = false;
    if (type === 'bonus') move(G, me, 2, moves);
    if (type === 'retorno') move(G, me, -2, moves);
    if (type === 'troca') {
      if (!Number.isInteger(target) || !G.teams[target] || target === me) return false;
      move(G, target, -1, moves);
    }
    if (type === 'surpresa') {
      if (!effect) return false;
      const ps = G.teams.map(t => t.pos), hi = Math.max(...ps), lo = Math.min(...ps);
      const self = { mais3: 3, mais1: 1, menos1: -1, menos2: -2 }[effect];
      if (self) move(G, me, self, moves);
      if (effect === 'outras') G.teams.forEach((t, i) => i !== me && move(G, i, -1, moves));
      if (effect === 'lider') ps.forEach((p, i) => p === hi && move(G, i, -2, moves));
      if (effect === 'ultimo') ps.forEach((p, i) => p === lo && move(G, i, 2, moves));
      again = effect === 'denovo';
    }
    if (!checkWin(G)) nextTurn(G, again);
    return moves;
  }
  const ranking = G => G.teams.map((t, i) => ({ ...t, i })).sort((a, b) => (b.i === G.winner) - (a.i === G.winner) || b.pos - a.pos || b.hits - a.hits);

  return { CATS, LEVELS, SPECIALS, SURPRISES, newGame, draw, swap, start, remaining, pause, resume, finish, flip, apply, reveal, resolve, ranking, shuffle };
})();
if (typeof module !== 'undefined') module.exports = Engine;
