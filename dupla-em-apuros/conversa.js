/* Conversa: um vê, o outro age. Não vale espiar o lado da dupla. */
{
const game = category('conversa', '🗣️ Conversa: um vê, o outro faz');

/* Rodadas alternando quem fala (s) e quem age (k). */
function turns(n, done, setup) {
  let turn = rand(2), solved = 0;
  const next = () => {
    wipe();
    setup(zones[turn], zones[1 - turn], () => {
      good(solved * 3); freeze();
      if (++solved >= n) return done(true);
      turn = 1 - turn; later(next, 350);
    }, `${solved + 1}/${n}`);
  };
  next();
}

game('🗝️', 'Senha secreta', 'Quem vê a senha fala; quem tem os botões digita.', 45, (done, L) => {
  const ICONS = ['🍎', '🍌', '🍇', '🍋', '🍒', '🥝'], size = 4 + Math.min(L, 2);
  turns(2, done, (s, k, ok, n) => {
    const secret = range(size).map(() => pick(ICONS));
    let at = 0;
    say(s, `Senha ${n}. Dite para a sua dupla:`); code(s, secret.join(''));
    const typed = code(k, '·'.repeat(size));
    const items = shuffle(ICONS);
    grid(k, 3, items, i => {
      if (items[i] !== secret[at]) { at = 0; bad(); } else good(++at);
      typed.textContent = secret.slice(0, at).join('') + '·'.repeat(size - at);
      if (at === size) { at = 0; ok(); }
    });
  });
});

game('🔐', 'Cofre', 'Um dita os números; o outro gira os três discos até bater.', 40, (done) => {
  turns(3, done, (s, k, ok) => {
    const target = range(3).map(() => rand(10)), dial = range(3).map(() => rand(10));
    say(s, 'A combinação é:'); code(s, target.join(' - '));
    say(k, 'Girem o cofre');
    const views = [];
    const check = () => { if (dial.every((d, i) => d === target[i])) ok(); };
    const turn = (i, d) => { dial[i] = (dial[i] + d + 10) % 10; views[i].textContent = dial[i]; beep(300 + dial[i] * 30, .04); check(); };
    grid(k, 3, ['▲', '▲', '▲'], i => turn(i, 1));
    const r = grid(k, 3, dial, null, { cls: 'closed' }); views.push(...r);
    grid(k, 3, ['▼', '▼', '▼'], i => turn(i, -1));
    if (dial.every((d, i) => d === target[i])) turn(0, 1);
  });
});

game('🧨', 'Desarme', 'Um tem o manual com a ordem dos fios; o outro corta. Errou, perde uma chance.', 40, (done, L) => {
  const COLORS = ['🔴 vermelho', '🔵 azul', '🟢 verde', '🟡 amarelo', '🟣 roxo', '⚪ branco'];
  const miss = strikes(3, done);
  turns(2, done, (s, k, ok, n) => {
    const wires = sample(COLORS, 5 + Math.min(L, 1)), order = sample(wires, 3 + Math.min(L, 1));
    let at = 0;
    say(s, `Manual da bomba ${n}. Cortar nesta ordem:`);
    order.forEach((w, i) => say(s, `${i + 1}º ${w}`));
    say(k, 'Os fios:');
    const show = shuffle(wires);
    grid(k, 2, show.map(w => w + ' ✂'), (i, b) => {
      if (show[i] !== order[at]) return miss();
      b.disabled = true; b.classList.add('off'); good(++at);
      if (at === order.length) ok();
    }, { w: 160, h: 'min(44px, 6vh)' });
  });
});

game('🗺️', 'Mapa do tesouro', 'Um vê o caminho; o outro anda casa por casa, ouvindo as direções.', 45, (done, L) => {
  turns(2, done, (s, k, ok) => {
    const N = 5, len = 7 + L;
    let path;
    do {
      path = [20 + rand(5)];
      while (path.length < len) {
        const c = path.at(-1), x = c % N, y = Math.floor(c / N);
        const free = [y > 0 && c - N, x > 0 && c - 1, x < N - 1 && c + 1].filter(v => v !== false && !path.includes(v));
        if (!free.length) break;
        path.push(pick(free));
      }
    } while (path.length < len);
    say(s, 'Guie do 🚩 até o 💎');
    grid(s, N, range(25).map(i => i === path[0] ? '🚩' : i === path.at(-1) ? '💎' : path.includes(i) ? '•' : ''), null, { w: 40, h: 'min(34px,4.6vh)', cls: 'closed' });
    say(k, 'Comece no 🚩 e siga');
    let at = 1;
    const cells = grid(k, N, range(25).map(i => i === path[0] ? '🚩' : ''), (i, b) => {
      if (i !== path[at]) { bad(); at = 1; cells.forEach((c, j) => { c.classList.remove('on'); c.textContent = j === path[0] ? '🚩' : ''; }); return; }
      b.classList.add('on'); good(at++);
      if (at === path.length) { b.textContent = '💎'; ok(); }
    }, { w: 40, h: 'min(34px,4.6vh)' });
  });
});

game('🕵️', 'Retrato falado', 'Um descreve o suspeito; o outro monta o retrato.', 45, (done) => {
  const PARTS = [['🎩', '🧢', '👑', '⛑️', '🎓'], ['🐶', '🐱', '🦊', '🐻', '🐼'], ['🎸', '☂️', '🔦', '🎈', '🥖']];
  turns(3, done, (s, k, ok) => {
    const target = PARTS.map(p => pick(p)), chosen = [null, null, null];
    say(s, 'O suspeito:'); target.forEach(t => code(s, t));
    say(k, 'Chapéu, cara e objeto:');
    PARTS.forEach((opts, r) => {
      const cells = grid(k, 5, opts, i => {
        chosen[r] = opts[i]; cells.forEach((c, j) => c.classList.toggle('on', j === i)); good(r);
        if (chosen.every((c, j) => c === target[j])) ok();
      }, { w: 60, h: 'min(42px,5.5vh)' });
    });
  });
});

game('🎨', 'Pintura ditada', 'Um vê o desenho; o outro pinta os quadradinhos iguais.', 50, (done, L) => {
  turns(2, done, (s, k, ok) => {
    const target = sample(range(16), 5 + Math.min(L, 3)), mine = new Set();
    const o = { w: 44, h: 'min(40px,5.4vh)' };
    say(s, 'Dite este desenho:');
    grid(s, 4, range(16).map(() => ''), null, o).forEach((c, i) => c.classList.add(target.includes(i) ? 'on' : 'closed'));
    say(k, 'Pinte aqui:');
    grid(k, 4, range(16).map(() => ''), (i, b) => {
      mine.has(i) ? mine.delete(i) : mine.add(i); b.classList.toggle('on', mine.has(i)); beep(400, .04);
      if (mine.size === target.length && target.every(t => mine.has(t))) ok();
    }, o);
  });
});

game('🔍', 'Quase iguais', 'Um descreve o símbolo sem dizer o nome dele; o outro acha.', 40, (done) => {
  const SETS = [['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘', '🌙'], ['😀', '😃', '😄', '😁', '😆', '🙂', '😊', '😅', '😉'],
    ['🕐', '🕑', '🕒', '🕓', '🕔', '🕕', '🕖', '🕗', '🕘'], ['⬆️', '⬇️', '⬅️', '➡️', '↗️', '↘️', '↙️', '↖️', '🔄']];
  const miss = strikes(3, done);
  turns(4, done, (s, k, ok, n) => {
    const set = shuffle(pick(SETS)), target = pick(set);
    say(s, `Descreva (${n}). Não vale dizer o nome!`); code(s, target).style.fontSize = '4rem';
    say(k, 'Qual é?');
    grid(k, 3, set, i => set[i] === target ? ok() : miss());
  });
});

game('🛸', 'Nave em pane', 'Cada um lê uma ordem que só o OUTRO consegue cumprir. Gritem!', 45, (done, L) => {
  const WORDS = ['Turbina', 'Pepino', 'Laser', 'Bigode', 'Quasar', 'Panqueca', 'Fluxo', 'Ganso', 'Reator', 'Paçoca', 'Vórtice', 'Chinelo'];
  const names = shuffle(WORDS), panels = [names.slice(0, 6), names.slice(6)];
  const ok = score(10 + L * 2, done, 'Consertos');
  const order = [], want = [null, null];
  const ask = p => { want[p] = pick(panels[1 - p].filter(w => w !== want[p])); order[p].textContent = `Liguem: ${want[p].toUpperCase()}!`; };
  both((z, p) => {
    order[p] = el(z, 'h2');
    grid(z, 3, panels[p], i => {
      if (panels[p][i] !== want[1 - p]) return bad();
      good(); ok(); ask(1 - p);
    }, { w: 110 });
  });
  ask(0); ask(1);
});
}
