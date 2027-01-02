/* Lógica: quebra-cabeças em que cada um controla só uma parte. */
{
const game = category('logica', '🧩 Lógica em dupla');

game('⚖️', 'Balança', 'Cada um escolhe pedras até os dois pratos pesarem igual, sem ficar vazio.', 45, (done, L) => {
  const ok = score(3, done, 'Equilíbrios');
  const next = () => {
    wipe();
    const total = 12 + rand(10 + L * 6);
    /* Garante solução: cada lado tem um subconjunto que soma o mesmo total. */
    const make = () => {
      const a = 2 + rand(total - 6), b = 2 + rand(total - a - 3);
      return shuffle([a, b, total - a - b, 2 + rand(9), 2 + rand(9), 2 + rand(9)]);
    };
    const stones = [make(), make()], on = [new Set(), new Set()];
    const views = [];
    const sum = p => [...on[p]].reduce((s, i) => s + stones[p][i], 0);
    both((z, p) => {
      views[p] = el(z, 'h2');
      grid(z, 3, stones[p], (i, b) => {
        on[p].has(i) ? on[p].delete(i) : on[p].add(i); b.classList.toggle('on', on[p].has(i)); beep(300 + sum(p) * 8, .05);
        paint();
        if (sum(0) && sum(0) === sum(1)) { good(9); freeze(); if (ok() < 3) later(next, 500); }
      });
    });
    const paint = () => views.forEach((v, p) => v.textContent = `Você ${sum(p)} ⚖️ Dupla ${sum(1 - p)}`);
    ok(0); paint();
  };
  next();
});

game('💡', 'Apaguem tudo', 'Cada toque inverte a luz e as vizinhas, inclusive do outro lado. Apaguem todas!', 60, (done, L) => {
  const W = 3, H = 4, lit = Array(W * H).fill(false);
  const flip = i => {
    const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = y + dy;
      if (a >= 0 && a < W && b >= 0 && b < H) lit[b * W + a] = !lit[b * W + a];
    }
  };
  while (!lit.some(Boolean)) sample(range(W * H), 3 + Math.min(L, 3)).forEach(flip);
  /* Linhas 0-1 são de quem está em cima (vistas viradas), 2-3 de quem está embaixo. */
  const idx = [[5, 4, 3, 2, 1, 0], [6, 7, 8, 9, 10, 11]], cells = [];
  const paint = () => {
    idx.forEach((list, p) => list.forEach((n, k) => { cells[p][k].textContent = lit[n] ? '💡' : ''; cells[p][k].classList.toggle('on', lit[n]); }));
    const left = lit.filter(Boolean).length;
    info.forEach(h => h.textContent = `Acesas: ${left}`);
  };
  const info = both((z, p) => {
    const h = el(z, 'h2');
    say(z, 'A borda do meio toca a da dupla');
    cells[p] = grid(z, 3, idx[p].map(() => ''), k => { flip(idx[p][k]); good(rand(6)); paint(); if (!lit.some(Boolean)) done(true); }, { cls: 'closed', w: 90, h: 'min(64px,9vh)' });
    return h;
  });
  paint();
});

game('🧪', 'Tubos de cor', 'Separem as cores. Só se move a bolinha do topo; dá para passar entre vocês.', 70, (done, L) => {
  const COL = ['🔴', '🔵', '🟢', '🟡'], n = 3 + Math.min(L, 1), CAP = 3;
  let tubes;
  const solved = () => tubes.every(t => !t.length || (t.length === CAP && t.every(b => b === t[0])));
  do {
    const balls = shuffle(COL.slice(0, n).flatMap(c => Array(CAP).fill(c)));
    tubes = range(6).map(i => i < n ? balls.slice(i * CAP, i * CAP + CAP) : []);
  } while (solved());
  tubes = shuffle(tubes);
  let from = null;
  const views = [];
  const paint = () => views.forEach((b, i) => { b.textContent = range(CAP).map(k => tubes[i][CAP - 1 - k] || '⚫').join('\n'); b.classList.toggle('on', from === i); });
  both((z, p) => {
    say(z, 'Toque num tubo e depois no destino');
    views.push(...grid(z, 3, range(3), k => {
      const i = p * 3 + k;
      if (from === null) { if (tubes[i].length) from = i; }
      else if (from === i) from = null;
      else if (tubes[i].length < CAP) { tubes[i].push(tubes[from].pop()); from = null; good(2); }
      else { from = null; bad(); }
      paint();
      if (solved()) done(true);
    }, { w: 60, h: 'min(110px,15vh)', cls: 'closed' }));
  });
  views.forEach(v => { v.style.whiteSpace = 'pre'; v.style.fontSize = 'min(1.4rem,3vh)'; v.style.lineHeight = '1.25'; });
  paint();
});

game('🚰', 'Encanamento', 'Girem os canos para a água ir da torneira até a planta, passando pelos dois lados.', 60, (done, L) => {
  const W = 4, HALF = 2, H = HALF * 2, DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  /* Caminho que desce da linha 0 até a última; cada casa tem duas aberturas (bits: cima, direita, baixo, esquerda). */
  let x = rand(W), y = 0, from = 0;
  const startX = x, mask = Array(W * H).fill(0);
  while (y < H) {
    const tx = rand(W), out = x === tx ? 2 : x < tx ? 1 : 3;
    const path = [];
    while (x !== tx) { path.push([x, out]); x += DIR[out][0]; }
    path.push([x, 2]);
    for (const [cx, o] of path) { mask[y * W + cx] = (1 << from) | (1 << o); from = (o + 2) % 4; }
    y++;
  }
  const endX = x;
  const cells = mask.map(m => m || pick([5, 10, 3, 6, 12, 9]));
  const turnBits = m => ((m << 1) | (m >> 3)) & 15;
  const flow = () => {
    const wet = new Set();
    let cx = startX, cy = 0, side = 0;
    while (cx >= 0 && cx < W && cy >= 0 && cy < H) {
      const i = cy * W + cx, m = cells[i];
      if (wet.has(i) || !(m & (1 << side))) break;
      wet.add(i);
      const out = [0, 1, 2, 3].find(d => d !== side && m & (1 << d));
      cx += DIR[out][0]; cy += DIR[out][1]; side = (out + 2) % 4;
      if (cy === H && cx === endX) return { wet, done: true };
    }
    return { wet, done: false };
  };
  do { cells.forEach((m, i) => { for (let r = rand(4); r--;) cells[i] = turnBits(cells[i]); }); } while (flow().done);
  const views = [];
  const pipe = m => {
    const ends = [[20, 0], [40, 20], [20, 40], [0, 20]].filter((_, d) => m & (1 << d));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="${ends.map(([x, y]) => `M20 20L${x} ${y}`).join('')}" stroke="#171a2b" stroke-width="10" stroke-linecap="round" fill="none"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  };
  const paint = () => {
    const f = flow();
    /* A metade de cima é girada 180°, então o desenho e a ordem são invertidos para o mapa ficar contínuo. */
    views.forEach(([b, i, p]) => { b.style.backgroundImage = pipe(p ? cells[i] : turnBits(turnBits(cells[i]))); b.classList.toggle('on', f.wet.has(i)); });
    if (f.done) done(true);
  };
  both((z, p) => {
    const order = p ? range(W * HALF, W * HALF) : range(W * HALF).reverse();
    const mark = p ? `🌱 embaixo da coluna ${endX + 1}` : `🚰 entra na coluna ${W - startX} (da sua esquerda)`;
    say(z, mark);
    const g = grid(z, W, order.map(() => ''), k => { cells[order[k]] = turnBits(cells[order[k]]); beep(350, .04); paint(); }, { w: 62, h: 'min(58px,8vh)' });
    g.forEach((b, k) => { b.style.backgroundRepeat = 'no-repeat'; b.style.backgroundPosition = 'center'; b.style.backgroundSize = 'auto 100%'; views.push([b, order[k], p]); });
  });
  paint();
});

game('🎛️', 'Senha lógica', 'Cada um define dois dígitos. Testem e usem as pistas para descobrir o código.', 70, (done) => {
  const secret = range(4).map(() => rand(4) + 1), guess = [1, 1, 1, 1], ready = [false, false];
  const logs = [], btns = [];
  let tries = 7;
  both((z, p) => {
    say(z, `Dígitos de 1 a 4. Os seus: ${p ? '3º e 4º' : '1º e 2º'}`);
    const cells = grid(z, 2, [1, 1], (i, b) => { const k = p * 2 + i; guess[k] = guess[k] % 4 + 1; b.textContent = guess[k]; ready[p] = false; btns[p].textContent = 'Testar'; beep(300 + guess[k] * 60, .05); });
    btns[p] = btn(z, 'Testar', () => {
      ready[p] = true; btns[p].textContent = 'Esperando a dupla…';
      if (!ready[0] || !ready[1]) return;
      const exact = guess.filter((g, i) => g === secret[i]).length;
      const common = [1, 2, 3, 4].reduce((s, d) => s + Math.min(guess.filter(g => g === d).length, secret.filter(x => x === d).length), 0);
      const text = `${guess.join('')} → ✅${exact} 🔄${common - exact}`;
      logs.forEach(l => { el(l, 'div', '', text); while (l.children.length > 4) l.firstChild.remove(); });
      ready.fill(false); tries--; btns.forEach(b => b.textContent = `Testar (${tries})`);
      if (exact === 4) { good(9); done(true); } else if (!tries) done(false); else good();
    }, 'tile');
    btns[p].style.padding = '0 20px';
    logs[p] = el(z, 'div'); logs[p].style.fontWeight = '800';
  });
  msg('✅ lugar certo · 🔄 lugar errado');
});

game('🏭', 'Fábrica de números', 'Cada um tem duas máquinas. Combinem a ordem para chegar à meta.', 50, (done, L) => {
  const OPS = [['+3', n => n + 3], ['×2', n => n * 2], ['−1', n => n - 1], ['+5', n => n + 5], ['−4', n => n - 4], ['×3', n => n * 3], ['+7', n => n + 7]];
  const ok = score(3, done, 'Pedidos');
  const next = () => {
    wipe();
    const ops = sample(OPS, 4), start = 1 + rand(5);
    let goal;
    do { goal = start; range(4 + Math.min(L, 2)).forEach(() => { const v = pick(ops)[1](goal); if (v >= 0 && v <= 200) goal = v; }); } while (goal === start);
    let n = start;
    const views = [];
    const paint = () => views.forEach(v => v.textContent = `${n}  →  meta ${goal}`);
    both((z, p) => {
      views[p] = code(z, '');
      grid(z, 2, ops.slice(p * 2, p * 2 + 2).map(o => o[0]), i => {
        n = ops[p * 2 + i][1](n); beep(350 + (n % 20) * 20, .05);
        if (n < 0 || n > 300) { n = start; bad(); }
        paint();
        if (n === goal) { good(9); freeze(); if (ok() < 3) later(next, 600); }
      }, { w: 110, h: 'min(70px,9vh)' });
      btn(z, `↺ Voltar ao ${start}`, () => { n = start; paint(); }, 'tile').style.padding = '0 16px';
    });
    ok(0); paint();
  };
  next();
});

game('❓', 'Quem falta?', 'Juntos vocês têm quase todos os números. Descubram o único que falta.', 40, (done) => {
  const ok = score(3, done, 'Rodadas'), miss = strikes(3, done);
  const next = () => {
    wipe();
    const all = shuffle(range(21, 1)), gone = all.pop();
    both((z, p) => {
      say(z, 'Os seus (de 1 a 21):');
      grid(z, 5, all.slice(p * 10, p * 10 + 10), null, { w: 44, h: 'min(30px,4vh)', cls: 'closed' });
      say(z, 'Qual falta?');
      const opts = shuffle([gone, ...sample(all, 4)]);
      grid(z, 5, opts, i => {
        if (opts[i] !== gone) return miss();
        good(9); freeze(); if (ok() < 3) later(next, 300);
      }, { w: 56 });
    });
    ok(0);
  };
  next();
});

game('🚂', 'Manobra de vagões', 'Ponham os vagões em ordem. Cada um troca vizinhos na sua linha; o do meio cruza.', 60, (done, L) => {
  const N = 4;
  let lanes;
  const sorted = () => lanes.flat().every((v, i) => v === i + 1);
  do { const v = shuffle(range(N * 2, 1)); lanes = [v.slice(0, N), v.slice(N)]; } while (sorted());
  const views = [[], []];
  const paint = () => views.forEach((g, p) => g.forEach((c, i) => c.textContent = lanes[p][i]));
  const after = () => { beep(380, .05); paint(); if (sorted()) done(true); };
  both((z, p) => {
    say(z, p ? 'Você: 5 6 7 8, da esquerda para a direita' : 'Você: 1 2 3 4, da esquerda para a direita');
    views[p] = grid(z, N, range(N).map(() => ''), null, { w: 62 });
    grid(z, N - 1, ['⇄', '⇄', '⇄'], i => { const l = lanes[p]; [l[i], l[i + 1]] = [l[i + 1], l[i]]; after(); }, { w: 62 });
    btn(z, '⇅ Trocar o 1º com o da dupla', () => { [lanes[0][0], lanes[1][0]] = [lanes[1][0], lanes[0][0]]; after(); }, 'tile').style.padding = '0 12px';
  });
  paint();
});
}
