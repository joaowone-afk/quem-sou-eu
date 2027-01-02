/* Palavras e criatividade. */
{
const game = category('palavras', '💬 Palavras e mímica');
const WORDS = ['JANELA', 'BANANA', 'CAVALO', 'FOGUETE', 'PIPOCA', 'SORVETE', 'GIRAFA', 'VIOLÃO', 'PRAIA', 'CHUVEIRO', 'ABACAXI', 'MOCHILA', 'TESOURA', 'FUTEBOL', 'BORBOLETA', 'CADEIRA'];

game('🔡', 'Palavra partida', 'As letras estão divididas entre vocês. Escrevam a palavra, letra por letra.', 45, done => {
  const ok = score(3, done, 'Palavras'), words = sample(WORDS, 3);
  let w = 0;
  const next = () => {
    wipe();
    const word = words[w++], half = Math.ceil(word.length / 2), mixed = shuffle([...word]);
    const hint = shuffle([...word])[0];
    let at = 0;
    const views = [];
    both((z, p) => {
      views[p] = code(z, '_'.repeat(word.length));
      say(z, `Descubram a palavra (tem ${hint})`);
      const mine = mixed.slice(p * half, p * half + half);
      grid(z, 5, mine, (i, b) => {
        if (mine[i] !== word[at]) return bad();
        b.disabled = true; b.classList.add('off'); good(++at);
        views.forEach(v => v.textContent = word.slice(0, at) + '_'.repeat(word.length - at));
        if (at === word.length && ok() < 3) later(next, 600);
      }, { w: 60 });
    });
    ok(0);
  };
  next();
});

game('📜', 'Ditado popular', 'As palavras do ditado estão divididas. Montem a frase na ordem.', 45, done => {
  const SAYINGS = ['Água mole em pedra dura tanto bate até que fura', 'Mais vale um pássaro na mão do que dois voando', 'Quem não tem cão caça com gato',
    'De grão em grão a galinha enche o papo', 'Em terra de cego quem tem um olho é rei', 'Quem espera sempre alcança', 'Deus ajuda quem cedo madruga', 'Filho de peixe peixinho é'];
  const ok = score(2, done, 'Ditados'), list = sample(SAYINGS, 2);
  let s = 0;
  const next = () => {
    wipe();
    const words = list[s++].split(' '), order = shuffle(range(words.length)), half = Math.ceil(words.length / 2);
    let at = 0;
    const views = [];
    both((z, p) => {
      views[p] = say(z, '…');
      const mine = order.slice(p * half, p * half + half);
      grid(z, 3, mine.map(i => words[i]), (k, b) => {
        if (words[mine[k]] !== words[at]) return bad();
        b.disabled = true; b.classList.add('off'); good(++at);
        views.forEach(v => v.textContent = words.slice(0, at).join(' '));
        if (at === words.length && ok() < 2) later(next, 900);
      }, { w: 112, h: 'min(44px,6vh)' }).forEach(b => b.style.fontSize = '1rem');
    });
    ok(0);
  };
  next();
});

/* Um recebe um segredo e o outro escolhe entre opções. */
function guess(done, { items, options = 9, rounds = 3, tip, show, ask = 'Qual é?', cols = 3, w = 112 }) {
  const ok = score(rounds, done, 'Acertos'), miss = strikes(3, done);
  let who = rand(2);
  const next = () => {
    wipe();
    const opts = sample(items, options), target = pick(opts);
    say(zones[who], tip); show(zones[who], target, opts);
    say(zones[1 - who], ask);
    grid(zones[1 - who], cols, opts, i => {
      if (opts[i] !== target) return miss();
      good(9); freeze(); who = 1 - who; if (ok() < rounds) later(next, 350);
    }, { w, h: 'min(46px,6.2vh)' }).forEach(b => b.style.fontSize = '1rem');
    ok(0);
  };
  next();
}
const secret = (z, t) => code(z, t);

game('🎭', 'Mímica', 'Um faz mímica sem som nenhum; o outro descobre.', 50, done => guess(done, {
  items: ['🐘 Elefante', '🏊 Nadar', '🎸 Guitarrista', '🐒 Macaco', '🍳 Cozinhar', '🤖 Robô', '🦖 Dinossauro', '🎣 Pescar', '😴 Sonâmbulo', '🐔 Galinha', '🏹 Arqueiro', '🧗 Escalar', '🪥 Escovar os dentes', '🚗 Dirigir'],
  tip: 'Faça mímica (sem falar!):', show: secret
}));

game('☝️', 'Uma palavra só', 'Dê UMA única palavra de dica. Sem gestos!', 60, done => guess(done, {
  items: ['Lua', 'Sal', 'Ponte', 'Rei', 'Mel', 'Neve', 'Livro', 'Fogo', 'Mar', 'Dente', 'Chave', 'Circo', 'Trem', 'Anel', 'Nuvem', 'Queijo', 'Espelho', 'Vulcão', 'Abelha', 'Relógio', 'Castelo', 'Pirata'],
  options: 12, tip: 'Uma palavra de dica para:', show: secret
}));

game('✏️', 'Desenho no ar', 'Um desenha no ar, ou nas costas da mão, e o outro adivinha.', 50, done => guess(done, {
  items: ['🏠 Casa', '☀️ Sol', '🐟 Peixe', '🌳 Árvore', '⛵ Barco', '❤️ Coração', '⭐ Estrela', '🐍 Cobra', '☂️ Guarda-chuva', '🔑 Chave', '🍎 Maçã', '👓 Óculos', '✈️ Avião', '🌙 Lua'],
  tip: 'Desenhe com o dedo, sem falar:', show: secret
}));

game('🔊', 'Som misterioso', 'Imite só com SONS, sem palavras. A dupla adivinha.', 45, done => guess(done, {
  items: ['🐄 Vaca', '🚑 Ambulância', '🌧️ Chuva', '🚂 Trem', '🐝 Abelha', '📞 Telefone', '🌊 Mar', '🚁 Helicóptero', '🐺 Lobo', '⏰ Despertador', '🏎️ Corrida', '🐸 Sapo', '🚪 Porta rangendo', '👶 Bebê'],
  rounds: 4, tip: 'Imite este som:', show: secret
}));

game('🎬', 'Filme de emojis', 'Descreva a cena sem dizer as palavras que você vê. A dupla acha.', 50, done => guess(done, {
  items: ['🦈 🏖️ 😱', '👻 🏚️ 🔦', '🚀 👽 🌕', '🐶 🎒 🗺️', '👑 🐉 🏰', '🏴‍☠️ 🦜 💰', '🕵️ 💎 🌃', '🧙 🪄 📚', '🤖 ❤️ 🌱', '⛷️ 🏔️ ☃️', '🍳 🐭 🇫🇷', '🚗 💨 🏁'],
  options: 6, tip: 'Conte esta história sem citar os desenhos:', show: secret, cols: 2, w: 150
}));

game('🌈', 'Categoria relâmpago', 'Digam nomes revezando e toquem ao falar. A dupla não pode travar!', 40, (done, L) => {
  const TOPICS = ['Frutas', 'Animais', 'Países', 'Marcas de carro', 'Cores', 'Times de futebol', 'Comidas de festa', 'Profissões', 'Coisas de cozinha', 'Cidades do Brasil'];
  const ok = score(10 + L * 2, done, 'Respostas');
  const topic = pick(TOPICS);
  let turn = rand(2), last = 0;
  const views = both(z => { el(z, 'h2', '', `${topic}!`); say(z, 'Sem repetir'); return null; });
  const buttons = both((z, p) => btn(z, '', () => {
    if (p !== turn || performance.now() - last < 700) return;
    last = performance.now(); turn = 1 - turn; good(3); paint(); ok();
  }, 'big huge'));
  const paint = () => buttons.forEach((b, p) => { b.textContent = p === turn ? 'Falei!' : 'Vez da dupla'; b.style.opacity = p === turn ? 1 : .45; });
  paint();
});

game('🔗', 'Intruso em comum', 'Cada um vê 4 figuras. Só UMA aparece para os dois: achem juntos!', 40, done => {
  const PICS = ['🐙', '🌵', '🚀', '🎸', '🍕', '⚽', '👑', '🐝', '🌙', '🎈', '🍄', '⚓', '🔔', '🦀', '🎲', '🧲', '🪁', '🥥', '🎯', '🧩'];
  const ok = score(4, done, 'Achados'), miss = strikes(3, done);
  const next = () => {
    wipe();
    const p = sample(PICS, 11), same = p[0], mine = [shuffle([same, ...p.slice(1, 6)]), shuffle([same, ...p.slice(6, 11)])];
    let picked = [false, false];
    both((z, n) => {
      say(z, 'Descrevam o que veem e toquem no que é igual');
      grid(z, 3, mine[n], (i, b) => {
        if (mine[n][i] !== same) return miss();
        picked[n] = true; b.classList.add('on'); good(n);
        if (picked[0] && picked[1]) { freeze(); if (ok() < 4) later(next, 300); }
      }, { h: 'min(66px,9vh)' });
    });
    ok(0);
  };
  next();
});
}
