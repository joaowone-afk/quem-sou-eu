/* Ação: os dedos se mexem pela tela toda, cada um na sua metade. */
{
const game = category('acao', '🕹️ Ação com os dedos');
const hearts = (n, max, x, y) => emoji('❤'.repeat(Math.max(0, max - n)), x, y, 18);

game('🏓', 'Bate e volta', 'Movam as raquetes. Não deixem a bola passar!', 45, (done, L) => {
  const A = arena(), { W, H, f } = A, need = 8 + L * 2, ok = score(need, done, 'Rebatidas');
  const pw = Math.max(70, W * (.28 - L * .03)), ys = [40, H - 40], speed = H * (.4 + L * .06);
  const ball = { x: W / 2, y: A.cy, vx: speed * between(-.5, .5), vy: pick([-1, 1]) * speed };
  let wait = .9;
  loop(dt => {
    cls();
    if ((wait -= dt) < 0) {
      const before = ball.y;
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      if (ball.x < 11 || ball.x > W - 11) { ball.x = clamp(ball.x, 11, W - 11); ball.vx *= -1; }
      const p = ball.vy < 0 ? 0 : 1, y = ys[p] + (p ? -11 : 11);
      if ((before - y) * (ball.y - y) <= 0 && before !== ball.y && Math.abs(ball.x - f[p].x) < pw / 2 + 11) {
        ball.y = y; ball.vy *= -1.03; ball.vx = (ball.x - f[p].x) / (pw / 2) * speed * .8; good(rand(8)); ok();
      }
      if (ball.y < 8 || ball.y > H - 8) return done(false);
    }
    f.forEach((q, p) => line({ x: q.x - pw / 2, y: ys[p] }, { x: q.x + pw / 2, y: ys[p] }, '#fff', 12));
    dot(ball.x, ball.y, 11, '#ffd23f');
  });
});

/* Objetos soltos na tela, longe da barra do meio. */
const spot = A => { const p = rand(2); return { x: between(30, A.W - 30), y: p ? between(A.bottom + 30, A.H - 30) : between(30, A.top - 30) }; };

game('🪢', 'Corda elástica', 'A corda liga os dois dedos. Passem ela nas estrelas e fujam das bombas.', 40, (done, L) => {
  const A = arena(), ok = score(10 + L * 2, done, 'Estrelas'), miss = strikes(3, done);
  const things = [];
  const add = bomb => {
    let o, tries = 0;
    do o = { ...spot(A), bomb }; while (bomb && segDist(o, ...A.f) < 70 && ++tries < 20);
    things.push(o);
  };
  range(3).forEach(() => add(false)); range(2 + Math.min(L, 3)).forEach(() => add(true));
  loop(() => {
    cls(); line(...A.f, '#ffd23f', 5);
    for (const o of [...things]) {
      if (A.f[0].down && A.f[1].down && segDist(o, ...A.f) < 20) {
        things.splice(things.indexOf(o), 1);
        if (o.bomb) { miss(); later(() => add(true), 800); } else { good(rand(9)); ok(); add(false); }
      }
      emoji(o.bomb ? '💣' : '⭐', o.x, o.y);
    }
    A.f.forEach(q => dot(q.x, q.y, 22, '#ffffffaa'));
  });
});

game('🐱', 'Rede de resgate', 'Seus dedos esticam uma rede. Peguem os gatos; não estiquem demais!', 40, (done, L) => {
  const A = arena(), { W, f } = A, ok = score(10 + L * 2, done, 'Gatos salvos'), miss = strikes(3, done);
  /* Os gatos caem de uma metade para a outra; a rede é formada pelas posições horizontais. */
  const cats = [], max = W * (.55 - Math.min(L, 3) * .05);
  let next = .8;
  loop(dt => {
    cls();
    const a = f[0].x, b = f[1].x, width = Math.abs(a - b), torn = width > max, y = A.H - 70;
    if ((next -= dt) < 0) { cats.push({ x: between(40, W - 40), y: A.bottom }); next = 1.5 - Math.min(L, 3) * .15; }
    line({ x: a, y }, { x: b, y }, torn ? '#ff4d6d' : '#fff', torn ? 2 : 6);
    line({ x: a, y }, f[1], '#ffffff55', 2); line({ x: b, y: A.bottom }, { x: b, y }, '#ffffff33', 2);
    if (torn) emoji('A rede rasgou! Juntem mais.', W / 2, y + 30, 16);
    for (const c of [...cats]) {
      const before = c.y; c.y += (A.H - A.bottom) * (.32 + L * .05) * dt;
      if (before < y && c.y >= y) {
        cats.splice(cats.indexOf(c), 1);
        if (!torn && c.x > Math.min(a, b) - 12 && c.x < Math.max(a, b) + 12) { good(rand(9)); ok(); } else miss();
      }
      emoji('🐱', c.x, c.y);
    }
    emoji('Cada dedo é uma ponta: ← →', W / 2, 30, 14);
    f.forEach(q => dot(q.x, q.y, 22, '#ffffffaa'));
  });
});

game('🌍', 'Escudo do planeta', 'Cada um move o seu escudo. Não deixem os meteoros atingirem o planeta.', 40, (done, L) => {
  const A = arena(), { W, f } = A, miss = strikes(4, done), goal = 16 + L * 3, ok = score(goal, done, 'Meteoros');
  const planet = { x: W / 2, y: A.cy }, rocks = [];
  let next = .6, hurt = 0;
  loop(dt => {
    cls();
    if ((next -= dt) < 0) {
      const p = rand(2);
      const s = { x: between(20, W - 20), y: p ? A.H : 0, p };
      s.t = 0; s.from = { x: s.x, y: s.y }; rocks.push(s); next = .95 - Math.min(L, 4) * .1;
    }
    for (const r of [...rocks]) {
      r.t += dt / (3 - Math.min(L, 3) * .3);
      r.x = r.from.x + (planet.x - r.from.x) * r.t; r.y = r.from.y + (planet.y - r.from.y) * r.t;
      if (dist(r, f[r.p]) < 42) { rocks.splice(rocks.indexOf(r), 1); good(rand(6)); ok(); }
      else if (dist(r, planet) < 34) { rocks.splice(rocks.indexOf(r), 1); hurt++; miss(); }
      emoji('☄️', r.x, r.y, 28);
    }
    emoji('🌍', planet.x, planet.y, 54); hearts(hurt, 4, W / 2, planet.y + 42);
    f.forEach(q => { ring(q.x, q.y, 30, '#7ff0ff', 6); });
  });
});

game('🏒', 'Disco em equipe', 'Empurrem o disco com os dedos até cada alvo que aparecer.', 50, (done, L) => {
  const A = arena(), { W, H, f } = A, ok = score(6 + L, done, 'Alvos');
  const puck = { x: W / 2, y: A.cy, vx: 0, vy: 0 };
  let target = spot(A);
  loop(dt => {
    cls();
    for (const q of f) {
      const d = dist(puck, q);
      if (q.down && d < 44 && d > 0) { const k = (44 - d) * 22; puck.vx += (puck.x - q.x) / d * k; puck.vy += (puck.y - q.y) / d * k; beep(240, .03); }
    }
    puck.x += puck.vx * dt; puck.y += puck.vy * dt;
    puck.vx *= Math.pow(.35, dt); puck.vy *= Math.pow(.35, dt);
    if (puck.x < 16 || puck.x > W - 16) { puck.x = clamp(puck.x, 16, W - 16); puck.vx *= -.8; }
    if (puck.y < 16 || puck.y > H - 16) { puck.y = clamp(puck.y, 16, H - 16); puck.vy *= -.8; }
    ring(target.x, target.y, 30, '#7ff0b9', 7);
    if (dist(puck, target) < 30) { good(9); ok(); target = spot(A); }
    dot(puck.x, puck.y, 16, '#ffd23f');
    f.forEach(q => ring(q.x, q.y, 27, '#ffffff99', 4));
  });
});

game('🌀', 'Dois vaga-lumes', 'Cada um junta as luzes da sua cor, na sua metade E na do outro. Cuidado com os sapos!', 55, (done, L) => {
  const A = arena(), ok = score(12 + L * 2, done, 'Luzes'), miss = strikes(4, done);
  const COL = ['#7ff0ff', '#ffd23f'], dots = [0, 1, 0, 1].map(c => ({ ...spot(A), c }));
  const frogs = range(2 + Math.min(L, 3)).map(() => ({ ...spot(A), a: between(0, 6.3), cool: 0 }));
  /* O vaga-lume acompanha o dedo, ampliando o movimento vertical para alcançar a tela toda. */
  const bug = p => {
    const q = A.f[p], half = p ? A.H - A.bottom : A.top, t = p ? (A.H - q.y) / half : q.y / half;
    return { x: q.x, y: p ? A.H - clamp(t, 0, 1) * A.H : clamp(t, 0, 1) * A.H };
  };
  loop(dt => {
    cls();
    const bugs = [bug(0), bug(1)];
    for (const s of frogs) {
      s.x += Math.cos(s.a) * 60 * dt; s.y += Math.sin(s.a) * 60 * dt; s.cool -= dt;
      if (s.x < 20 || s.x > A.W - 20) s.a = Math.PI - s.a;
      if (s.y < 20 || s.y > A.H - 20) s.a = -s.a;
      s.x = clamp(s.x, 20, A.W - 20); s.y = clamp(s.y, 20, A.H - 20);
      if (s.cool < 0 && bugs.some(b => dist(b, s) < 24)) { s.cool = 1.5; miss(); }
      emoji('🐸', s.x, s.y);
    }
    for (const d of dots) {
      if (dist(bugs[d.c], d) < 24) { good(rand(9)); ok(); Object.assign(d, spot(A)); }
      dot(d.x, d.y, 9, COL[d.c]);
    }
    bugs.forEach((b, p) => { dot(b.x, b.y, 16, COL[p] + '66'); dot(b.x, b.y, 8, COL[p]); });
  });
});

game('✨', 'Alinhamento', 'Façam o raio entre os dedos tocar as 3 esferas ao mesmo tempo.', 40, (done) => {
  const A = arena(), ok = score(5, done, 'Alinhamentos');
  let orbs, hold = 0;
  const make = () => {
    const a = { x: between(40, A.W - 40), y: A.top - between(30, 120) }, b = { x: between(40, A.W - 40), y: A.bottom + between(30, 120) };
    orbs = [.08, between(.4, .6), .92].map(t => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }));
    hold = 0;
  };
  make();
  loop(dt => {
    cls();
    const [a, b] = A.f, hit = orbs.map(o => segDist(o, a, b) < 16);
    line(a, b, '#ff7ad9', 4);
    orbs.forEach((o, i) => { dot(o.x, o.y, 13, hit[i] ? '#7ff0b9' : '#fff'); });
    hold = a.down && b.down && hit.every(Boolean) ? hold + dt : 0;
    if (hold) ring(A.W / 2, A.cy, 26, '#7ff0b9', 2 + hold * 14);
    if (hold > .6) { good(9); ok(); make(); }
    A.f.forEach(q => dot(q.x, q.y, 22, '#ffffffaa'));
  });
});

game('🎈', 'Balões no ar', 'Deem tapas nos balões. Nenhum pode cair!', 30, (done, L) => {
  const balls = [], miss = strikes(1, done);
  const A = arena({
    onDown: (p, q) => {
      for (const b of balls) if (dist(b, q) < 52) { b.vy = b.p ? -between(230, 300) : between(230, 300); b.vx = (b.x - q.x) * 5; good(rand(8)); }
    }
  });
  /* Cada balão pertence a uma metade: a "gravidade" puxa para a borda daquele jogador. */
  range(2 + Math.min(L, 2)).forEach(i => balls.push({ p: i % 2, x: between(50, A.W - 50), y: i % 2 ? A.bottom + 60 + i * 15 : A.top - 60 - i * 15, vx: between(-40, 40), vy: 0 }));
  let time = 0, wait = 1;
  loop(dt => {
    cls();
    if ((wait -= dt) < 0) {
      time += dt;
      for (const b of balls) {
        b.vy += (b.p ? 190 : -190) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.pow(.5, dt);
        if (b.x < 24 || b.x > A.W - 24) { b.x = clamp(b.x, 24, A.W - 24); b.vx *= -1; }
        if (b.p ? b.y < A.bottom + 24 : b.y > A.top - 24) { b.y = b.p ? A.bottom + 24 : A.top - 24; b.vy *= -.4; }
        if (b.p ? b.y > A.H : b.y < 0) return miss();
      }
      if (time > 15) return done(true);
    }
    balls.forEach(b => emoji('🎈', b.x, b.y, 48));
    emoji(`Aguentem: ${Math.max(0, Math.ceil(15 - time))}s`, A.W / 2, A.cy - 45, 18);
  });
});

/* Labirinto em grade, controlado pelos dois. allowed[p] são as direções de cada jogador. */
function maze(done, goals, allowed, L) {
  const COLS = 7, ROWS = 7, ARROW = { up: '⬆️', down: '⬇️', left: '⬅️', right: '➡️' };
  const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const ok = score(goals, done, 'Tesouros');
  let walls, pos = 24, gem, cells;
  const reach = () => {
    const seen = new Set([pos]), q = [pos];
    for (const c of q) for (const [dx, dy] of Object.values(D)) {
      const x = c % COLS + dx, y = Math.floor(c / COLS) + dy, n = y * COLS + x;
      if (x >= 0 && x < COLS && y >= 0 && y < ROWS && !walls.has(n) && !seen.has(n)) { seen.add(n); q.push(n); }
    }
    return seen.has(gem);
  };
  do { walls = new Set(sample(range(49).filter(i => i !== pos), 11 + Math.min(L, 3) * 2)); gem = pick(range(49).filter(i => i !== pos && !walls.has(i))); } while (!reach());
  const newGem = () => { do gem = rand(49); while (gem === pos || walls.has(gem) || !reach()); };
  const paint = () => cells.forEach(g => g.forEach((c, i) => {
    c.textContent = i === pos ? '🐭' : i === gem ? '💎' : '';
    c.style.background = walls.has(i) ? '#171a2b' : '#ffffff40';
  }));
  const move = dir => {
    const [dx, dy] = D[dir], x = pos % COLS + dx, y = Math.floor(pos / COLS) + dy, n = y * COLS + x;
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS || walls.has(n)) return beep(150, .06);
    pos = n; beep(400, .03);
    if (pos === gem) { good(9); if (ok() < goals) newGem(); }
    paint();
  };
  cells = both((z, p) => {
    const g = grid(z, COLS, range(49).map(() => ''), null, { w: 34, h: 'min(28px,3.7vh)', cls: 'closed' });
    g[0].parentElement.style.gap = '2px';
    g.forEach(c => { c.style.fontSize = '1rem'; c.style.borderRadius = '5px'; });
    grid(z, allowed[p].length, allowed[p].map(d => ARROW[d]), i => move(allowed[p][i]), { w: 110, h: 'min(52px,7vh)' });
    return g;
  });
  paint();
}
game('↔️', 'Eixos divididos', 'Um só anda para os lados; o outro só para cima e para baixo.', 45, (done, L) => {
  const h = rand(2), a = ['left', 'right'], b = ['up', 'down'];
  maze(done, 4, h ? [a, b] : [b, a], L);
});
game('🤐', 'Sem palavras', 'Cada um tem duas direções. PROIBIDO falar: só olhares e gestos!', 50, (done, L) => {
  const d = shuffle(['up', 'down', 'left', 'right']);
  maze(done, 3, [d.slice(0, 2), d.slice(2)], L);
});
}
