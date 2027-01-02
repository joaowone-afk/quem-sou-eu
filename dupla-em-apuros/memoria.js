/* Memória dividida entre os dois. */
{
const game = category('memoria', '🧠 Memória a dois');
const PICS = ['🐙', '🌵', '🚀', '🎸', '🍕', '⚽', '👑', '🐝', '🌙', '🎈', '🍄', '⚓', '🔔', '🦀', '🎲', '🧲', '🪁', '🥥'];

game('🃏', 'Pares cruzados', 'Cada par tem uma carta de cada lado. Virem uma cada e contem o que saiu.', 55, (done, L) => {
  const set = sample(PICS, L ? 9 : 6), ok = score(set.length, done, 'Pares');
  let open = [null, null], busy = false;
  both((z, p) => {
    const order = shuffle(set);
    grid(z, 3, order.map(() => ''), (i, b) => {
      if (busy || open[p] || b.textContent) return;
      b.textContent = order[i]; open[p] = b; beep(440 + p * 100, .06);
      if (!open[0] || !open[1]) return;
      if (open[0].textContent === open[1].textContent) { open.forEach(o => o.classList.add('off')); open = [null, null]; good(5); ok(); }
      else { busy = true; later(() => { open.forEach(o => o.textContent = ''); open = [null, null]; busy = false; }, 900); }
    }, { cls: 'closed' });
  });
});

game('🚦', 'Luzes em sequência', 'A sequência pisca nos dois lados. Repitam na ordem, cada um nos seus botões.', 70, (done, L) => {
  const LIGHTS = ['🔴', '🟡', '🔵', '🟢'], goal = 5 + L, seq = [];
  const ok = score(goal - 2, done, 'Rodadas');
  let at = 0, showing = true, cells = [];
  const info = both(z => el(z, 'h2'));
  both((z, p) => cells.push(...grid(z, 2, LIGHTS.slice(p * 2, p * 2 + 2), i => {
    if (showing) return;
    const n = p * 2 + i;
    if (n !== seq[at]) { bad(); showing = true; later(play, 700); return; }
    good(n * 3);
    if (++at === seq.length) { showing = true; ok(); if (seq.length < goal) { seq.push(rand(4)); later(play, 700); } }
  }, { w: 120, h: 'min(90px,12vh)', cls: 'off' })));
  function play() {
    showing = true; at = 0; info.forEach(h => h.textContent = 'Olhem…');
    seq.forEach((n, i) => later(() => {
      cells[n].classList.remove('off'); beep(520 + n * 120, .2);
      later(() => cells[n].classList.add('off'), 380);
    }, 400 + i * 600));
    later(() => { showing = false; cells.forEach(c => c.classList.add('off')); info.forEach(h => h.textContent = 'Agora vocês!'); }, 400 + seq.length * 600);
  }
  while (seq.length < 3) seq.push(rand(4));
  play();
});

game('🛒', 'Lista de compras', 'Decore sua lista. Depois você compra a da sua DUPLA: perguntem!', 45, (done, L) => {
  const GOODS = ['🍞', '🥛', '🥚', '🧀', '🍅', '🥕', '🍌', '🍫', '🧼', '🧻', '🐟', '🥩'];
  const size = 3 + Math.min(L, 2), lists = [sample(GOODS, size), sample(GOODS, size)];
  const ok = score(size * 2, done, 'No carrinho'), miss = strikes(4, done);
  const views = both((z, p) => [say(z, 'Decore a SUA lista:'), code(z, lists[p].join(''))]);
  later(() => {
    views.flat().forEach(v => v.remove());
    both((z, p) => {
      say(z, 'Compre a lista da sua dupla');
      const need = new Set(lists[1 - p]);
      grid(z, 4, GOODS, (i, b) => {
        b.disabled = true;
        if (need.has(GOODS[i])) { b.classList.add('on'); good(); ok(); } else { b.classList.add('off'); miss(); }
      });
    });
  }, 4500);
});

game('🎒', 'Memória emprestada', 'Um decora os objetos e dita de cabeça; o outro pega na prateleira.', 40, (done, L) => {
  const all = sample(PICS, 12), want = all.slice().sort(() => Math.random() - .5).slice(0, 5 + Math.min(L, 2));
  const s = rand(2), ok = score(want.length, done, 'Objetos'), miss = strikes(4, done);
  const view = [say(zones[s], 'Decore! Some em 6 segundos.'), code(zones[s], want.join(''))];
  say(zones[1 - s], 'Espere a dupla decorar…');
  later(() => {
    view.forEach(v => v.remove()); say(zones[s], 'Agora dite de cabeça!');
    grid(zones[1 - s], 4, all, (i, b) => {
      b.disabled = true;
      if (want.includes(all[i])) { b.classList.add('on'); good(); ok(); } else { b.classList.add('off'); miss(); }
    });
  }, 6000);
});

game('🔢', 'Quantos eram?', 'Cada um conta o seu bicho na chuva. Depois, somem os dois.', 30, (done) => {
  const kinds = sample(['🐸', '🐤', '🐞', '🐠', '🦋'], 2), counts = [0, 0], ok = score(2, done, 'Rodadas');
  const play = () => {
    wipe();
    counts[0] = counts[1] = 0;
    const views = both((z, p) => { say(z, `Conte só ${kinds[p]}`); return code(z, ''); });
    const n = 9;
    range(n).forEach(i => later(() => views.forEach((v, p) => {
      const ch = pick(kinds.concat('🌿')); if (ch === kinds[p]) counts[p]++; v.textContent = ' '.repeat(rand(8)) + ch; beep(300, .03);
    }), 500 + i * 550));
    later(() => {
      const total = counts[0] + counts[1];
      wipe();
      both(z => {
        say(z, `Quantos ${kinds[0]} e ${kinds[1]} no total que cada um contou?`);
        grid(z, 5, range(20), i => {
          if (i !== total) { bad(); return later(play, 300); }
          good(8); freeze(); if (ok() < 2) later(play, 400);
        }, { w: 54, h: 'min(36px,4.8vh)' });
      });
      ok(0);
    }, 500 + n * 550 + 300);
  };
  play();
});

game('🙈', 'Números escondidos', 'Decorem onde estão. Depois toquem do menor ao maior, mesmo escondidos.', 35, (done, L) => {
  const nums = shuffle(range(8 + Math.min(L, 2) * 2, 1)), half = nums.length / 2;
  const ok = score(nums.length, done, 'Achados'), miss = strikes(3, done);
  let next = 1;
  const cells = [];
  both((z, p) => {
    const mine = nums.slice(p * half, p * half + half);
    cells.push(...grid(z, Math.ceil(half / 2), mine, (i, b) => {
      if (mine[i] !== next) return miss();
      b.textContent = mine[i]; b.classList.remove('closed'); b.disabled = true; good(next++); ok();
    }));
  });
  later(() => cells.forEach(c => { c.textContent = '?'; c.classList.add('closed'); }), 4000);
});

game('🧊', 'Piso de vidro', 'Vejam o caminho seguro. Atravessem revezando: uma linha cada um.', 35, (done, L) => {
  const rows = 3 + Math.min(L, 1), safe = [0, 1].map(() => range(rows).map(() => rand(3)));
  const ok = score(rows * 2, done, 'Passos');
  let step = 0;
  const cells = both((z, p) => grid(z, 3, range(rows * 3).map(() => ''), (i, b) => {
    const r = Math.floor(i / 3), c = i % 3;
    if (step % 2 !== p || r !== Math.floor(step / 2)) return;
    if (safe[p][r] !== c) { bad(); step = 0; cells.flat().forEach(x => x.textContent = ''); return ok(-99); }
    b.textContent = '👣'; good(step++); ok();
  }, { h: 'min(40px,5.4vh)' }));
  cells.forEach((g, p) => safe[p].forEach((c, r) => g[r * 3 + c].textContent = '✅'));
  later(() => cells.flat().forEach(x => x.textContent = ''), 3500);
});

game('🥁', 'Eco', 'Um cria um ritmo tocando 5 vezes; o outro repete igualzinho.', 40, (done) => {
  const ok = score(2, done, 'Ecos');
  let lead = rand(2), taps = [], echo = null;
  const info = both(z => el(z, 'h2'));
  const label = () => info.forEach((h, p) => h.textContent = echo ? (p === lead ? 'Escutando…' : 'Repita!') : (p === lead ? 'Crie o ritmo (5 toques)' : 'Escute…'));
  both((z, p) => btn(z, '🥁', () => {
    if (p !== (echo ? 1 - lead : lead)) return;
    taps.push(performance.now()); beep(p ? 330 : 440, .08);
    if (taps.length < 5) return;
    const gaps = taps.slice(1).map((t, i) => t - taps[i]);
    if (!echo) echo = gaps;
    else {
      const err = gaps.reduce((s, g, i) => s + Math.abs(g - echo[i]), 0) / 4;
      if (err < 180) { good(9); ok(); lead = 1 - lead; } else bad();
      echo = null;
    }
    taps = []; label();
  }, 'big huge'));
  label();
});
}
