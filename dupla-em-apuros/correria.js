/* Correria: muita coisa ao mesmo tempo, dividida entre os dois. */
{
const game = category('correria', '⚡ Correria');

/* Botões numerados divididos entre os dois, para tocar na ordem dada. */
function inOrder(done, seq, label) {
  const ok = score(seq.length, done, 'Na ordem'), half = seq.length / 2, mixed = shuffle(seq);
  let at = 0;
  both((z, p) => {
    say(z, label);
    const mine = mixed.slice(p * half, p * half + half);
    grid(z, 3, mine, (i, b) => {
      if (mine[i] !== seq[at]) return bad();
      b.disabled = true; b.classList.add('off'); good(at++ / 2); ok();
    });
  });
}
game('1️⃣', 'Em ordem', 'Os números estão divididos. Toquem do menor ao maior.', 22, (done, L) => {
  const down = L % 2, n = range(12, 1);
  inOrder(done, down ? n.reverse() : n, down ? 'Do 12 ao 1!' : 'Do 1 ao 12');
});
game('🔤', 'Alfabeto', 'As letras estão divididas. Toquem em ordem alfabética.', 30, done => {
  const letters = sample([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], 12).sort();
  inOrder(done, letters, 'De A a Z');
});

game('🫧', 'Estoura-bolhas', 'Estourem as bolhas. Nunca toquem nas bombas!', 38, (done, L) => {
  const ok = score(24 + L * 4, done, 'Bolhas'), miss = strikes(3, done);
  both(z => {
    const cells = grid(z, 4, range(12).map(() => ''), (i, b) => {
      const v = b.textContent;
      if (!v) return;
      b.textContent = '';
      if (v === '💣') miss(); else { beep(600 + rand(300), .05); ok(); }
    }, { cls: 'closed' });
    const spawn = () => {
      const c = pick(cells.filter(c => !c.textContent));
      if (c) { c.textContent = Math.random() < .18 + L * .03 ? '💣' : '🫧'; later(() => c.textContent = '', 1800); }
      later(spawn, 360);
    };
    spawn();
  });
});

game('🐹', 'Toupeiras gêmeas', 'Toquem nas toupeiras. A dourada só cai se os DOIS baterem nela!', 35, (done, L) => {
  const ok = score(18 + L * 4, done, 'Toupeiras');
  let gold = null;
  const boards = both((z, p) => grid(z, 3, range(9).map(() => ''), (i, b) => {
    if (b.textContent === '🐹') { b.textContent = ''; good(2); ok(); }
    else if (b.textContent === '🌟' && gold) {
      gold[p] = performance.now(); beep(700, .05);
      if (Math.abs(gold[0] - gold[1]) < 450) { boards.forEach(g => g[i].textContent = ''); gold = null; good(9); ok(3); }
    }
  }, { cls: 'closed', h: 'min(52px,7vh)' }));
  const spawn = () => {
    for (const g of boards) { const c = pick(g.filter(c => !c.textContent)); if (c) { c.textContent = '🐹'; later(() => { if (c.textContent === '🐹') c.textContent = ''; }, 1500 - L * 150); } }
    later(spawn, 800);
  };
  const golden = () => {
    const i = rand(9);
    gold = [-1e9, -2e9];
    boards.forEach(g => g[i].textContent = '🌟');
    later(() => { boards.forEach(g => { if (g[i].textContent === '🌟') g[i].textContent = ''; }); gold = null; later(golden, 2500); }, 2200);
  };
  spawn(); later(golden, 2500);
});

game('♻️', 'Reciclagem', 'Cada um tem só duas lixeiras. Não é sua? Passe para a dupla.', 45, (done, L) => {
  const BINS = [['📄 Papel', ['📰', '📦', '📒', '✉️']], ['🥤 Plástico', ['🧴', '🥤', '🛍️', '🪥']], ['🍾 Vidro', ['🍾', '🫙', '🍷', '🔍']], ['🍌 Orgânico', ['🍌', '🍎', '🥚', '🍞']]];
  const ok = score(14 + L * 3, done, 'Reciclados'), miss = strikes(4, done);
  const queue = [[], []];
  const newItem = () => { const t = rand(4); return { t, ch: pick(BINS[t][1]) }; };
  const views = [];
  const paint = () => views.forEach((v, p) => v.textContent = queue[p][0]?.ch || '…');
  both((z, p) => {
    views[p] = code(z, ''); views[p].style.fontSize = '3rem';
    const bins = [BINS[p * 2], BINS[p * 2 + 1]];
    grid(z, 2, bins.map(b => b[0]), i => {
      const it = queue[p][0];
      if (!it) return;
      if (it.t !== p * 2 + i) return miss();
      queue[p].shift(); good(3); ok(); if (queue[0].length + queue[1].length < 2) add(); paint();
    }, { w: 150 });
    btn(z, '↔ Passar para a dupla', () => { if (queue[p].length) { queue[1 - p].push(queue[p].shift()); beep(330, .06); paint(); } }, 'tile').style.padding = '0 14px';
  });
  const add = () => queue[rand(2)].push(newItem());
  add(); add(); paint();
});

game('🍕', 'Pizzaria', 'Um lê o pedido; cada um tem metade dos ingredientes. Montem na ordem!', 45, (done, L) => {
  const ING = ['🍅', '🧀', '🍄', '🫒', '🌽', '🧅', '🥓', '🌿'], ok = score(3, done, 'Pizzas');
  const pantry = shuffle(ING);
  let order = [], at = 0, reader = rand(2), views;
  views = both((z, p) => {
    const t = code(z, ''), made = code(z, '');
    const buttons = grid(z, 4, pantry.slice(p * 4, p * 4 + 4), i => {
      if (pantry[p * 4 + i] !== order[at]) { bad(); at = 0; }
      else good(++at);
      views.forEach(v => v.made.textContent = '🫓 ' + order.slice(0, at).join(''));
      if (at === order.length) { freeze(); if (ok() < 3) later(() => { views.forEach(v => v.buttons.forEach(b => b.disabled = false)); next(); }, 500); }
    });
    return { t, made, buttons };
  });
  function next() {
    order = range(4 + Math.min(L, 2)).map(() => pick(ING)); at = 0; reader = 1 - reader;
    views.forEach((v, p) => { v.t.textContent = p === reader ? `Pedido: ${order.join('')}` : 'Escute o pedido…'; v.made.textContent = '🫓'; });
  }
  next();
});

game('➕', 'Conta combinada', 'Escolham um número cada um para somar a meta. Acertem 5.', 35, (done, L) => {
  const ok = score(5, done, 'Contas');
  const next = () => {
    wipe();
    const nums = [sample(range(9 + L * 5, 1), 6), sample(range(9 + L * 5, 1), 6)];
    const goal = pick(nums[0]) + pick(nums[1]), chosen = [null, null];
    both((z, p) => {
      el(z, 'h2', '', `Meta: ${goal}`);
      const cells = grid(z, 3, nums[p], i => {
        chosen[p] = nums[p][i]; cells.forEach((c, j) => c.classList.toggle('on', j === i)); beep(450, .05);
        if (chosen[0] !== null && chosen[1] !== null && chosen[0] + chosen[1] === goal) { good(9); freeze(); if (ok() < 5) later(next, 350); }
      });
    });
    ok(0);
  };
  next();
});

game('🪧', 'Regra do outro', 'A SUA regra aparece na tela da dupla. Perguntem e respondam rápido!', 40, (done, L) => {
  const SHAPES = ['●', '■', '▲'], INK = ['#e11d48', '#2563eb', '#16a34a'], NAMES = ['VERMELHO', 'AZUL', 'VERDE'], SHAPE_NAMES = ['BOLA', 'QUADRADO', 'TRIÂNGULO'];
  const ok = score(12 + L * 3, done, 'Acertos'), miss = strikes(4, done);
  const cards = [0, 1].map(() => ({}));
  const views = [], rules = [];
  const deal = p => {
    const c = cards[p];
    c.color = rand(3); c.shape = rand(3); c.byColor = Math.random() < .5; c.target = rand(3);
    if (Math.random() < .5) c[c.byColor ? 'color' : 'shape'] = c.target;
    views[p].textContent = SHAPES[c.shape]; views[p].style.color = INK[c.color];
    rules[1 - p].textContent = `Regra da dupla: é ${(c.byColor ? NAMES : SHAPE_NAMES)[c.target]}?`;
  };
  both((z, p) => {
    rules[p] = say(z, '');
    views[p] = code(z, ''); views[p].style.cssText = 'font-size:4rem;background:#fff;border-radius:18px;padding:0 24px';
    grid(z, 2, ['✅ Sim', '❌ Não'], i => {
      const c = cards[p], yes = (c.byColor ? c.color : c.shape) === c.target;
      if (yes === (i === 0)) { good(2); ok(); } else miss();
      deal(p);
    }, { w: 140 });
  });
  deal(0); deal(1);
});

game('🚒', 'Bombeiros', 'Um bombeia água; o outro apaga o fogo. Os papéis trocam!', 40, (done, L) => {
  const ok = score(18 + L * 4, done, 'Fogos apagados'), miss = strikes(3, done);
  let water = 3, pumper = rand(2), cells = [], pumpBtn, gauge;
  const setup = () => {
    wipe();
    const p = pumper, f = 1 - pumper;
    say(zones[p], 'Você BOMBEIA');
    gauge = code(zones[p], '');
    pumpBtn = btn(zones[p], '💧 BOMBEAR', () => { water = Math.min(6, water + 1); beep(200 + water * 40, .04); paint(); }, 'big huge');
    say(zones[f], 'Você APAGA');
    cells = grid(zones[f], 3, range(9).map(() => ''), (i, b) => {
      if (!b.textContent || !water) return;
      water--; b.textContent = ''; good(1); paint(); ok();
    }, { cls: 'closed' });
    ok(0); paint();
  };
  const paint = () => gauge.textContent = '💧'.repeat(water) || 'vazio!';
  const fire = () => {
    const c = pick(cells.filter(c => !c.textContent));
    if (c) { c.textContent = '🔥'; later(() => { if (c.isConnected && c.textContent) { c.textContent = ''; miss(); } }, 4200 - L * 400); }
    later(fire, 1100 - Math.min(L, 3) * 100);
  };
  const swap = () => { pumper = 1 - pumper; water = 3; beep(990, .2); setup(); later(swap, 9000); };
  setup(); later(fire, 700); later(swap, 9000);
});
}
