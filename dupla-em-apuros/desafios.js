/* Desafios: mecanismos com física, em fases. Lado a lado, cada um controla uma parte. */
{
const game = category('desafios', '⚙️ Desafios com física (lado a lado)', true);
const PC = ['#2dd4bf', '#fb923c'], GOLD = '#ffd23f', GOAL = '#7ff0b9', W = 360, H = 600;
const KEYS = [['a', 'd', 'w', 's'], ['arrowleft', 'arrowright', 'arrowup', 'arrowdown']];

/* Campo lógico de 360 x 600 com fases e vidas próprias.
   build(fase) cria o estado S; S.reset(), se existir, repõe só o que muda depois de um erro.
   update(S, dt) avança a física e chama F.win() ou F.fail(); draw(S) desenha. */
function field(done, { stages = 3, lives = 4 }, build, update, draw) {
  const top = $('#mid').getBoundingClientRect().bottom;
  const k = Math.min(innerWidth / W, (innerHeight - top) / H), ox = (innerWidth - W * k) / 2, oy = top + (innerHeight - top - H * k) / 2;
  const held = {};
  const F = {
    stage: 0, lives, time: 0, over: false, rest: 1, note: '', after: null,
    p: [0, 1].map(i => ({ x: i ? 300 : 60, y: 300, x0: 0, y0: 0, touch: false, id: null, down: false, sx: 0, sy: 0 })),
    status() { $('#lives').textContent = `Fase ${Math.min(F.stage + 1, stages)}/${stages} ❤ ${F.lives}`; },
    win() {
      good(9); F.stage++;
      if (F.stage >= stages) { F.over = true; return done(true); }
      F.note = 'Boa! 🙌'; F.rest = 1; F.after = () => F.S = build(F.stage); F.status();
    },
    fail(note = 'Ops! 💥') {
      if (F.after || F.over) return;
      bad(); navigator.vibrate?.(120); F.lives--; F.status();
      if (F.lives <= 0) { F.over = true; return done(false); }
      F.note = note; F.rest = .8; F.after = () => { if (F.S.reset) F.S.reset(); else F.S = build(F.stage); };
    },
    step(dt) {
      if (F.over) return;
      F.p.forEach((p, i) => {
        const [l, r, u, d] = KEYS[i].map(c => held[c] ? 1 : 0), kx = r - l, ky = d - u;
        p.down = p.touch || !!(l + r + u + d);
        p.sx = clamp(kx + (p.touch ? (p.x - p.x0) / 42 : 0), -1, 1);
        p.sy = clamp(ky + (p.touch ? (p.y - p.y0) / 42 : 0), -1, 1);
        if (ky) p.y = clamp(p.y + ky * 300 * dt, 0, H);
      });
      if (F.rest > 0) { F.rest -= dt; if (F.rest <= 0) { F.note = ''; const f = F.after; F.after = null; f?.(); } return; }
      F.time += dt; update(F.S, dt, F.p, F);
    }
  };
  zones.forEach((z, i) => {
    const p = F.p[i], at = e => { p.x = clamp((e.clientX - ox) / k, 0, W); p.y = clamp((e.clientY - oy) / k, 0, H); };
    z.onpointerdown = e => { e.preventDefault(); if (p.id !== null) return; try { z.setPointerCapture(e.pointerId); } catch {} p.id = e.pointerId; at(e); p.x0 = p.x; p.y0 = p.y; p.touch = true; };
    z.onpointermove = e => { if (e.pointerId === p.id) at(e); };
    z.onpointerup = z.onpointercancel = e => { if (e.pointerId === p.id) { p.id = null; p.touch = false; } };
  });
  onKey = (key, down) => held[key] = down;
  F.S = build(0); F.note = 'Preparem-se…'; F.status();
  window.FIELD = F;
  loop(dt => {
    F.step(dt); cls();
    ctx.save(); ctx.translate(ox, oy); ctx.scale(k, k);
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); ctx.fillStyle = '#131a33'; ctx.fillRect(0, 0, W, H);
    draw(F.S, F.p, F);
    F.p.forEach((p, i) => { if (p.touch) { ring(p.x0, p.y0, 42, PC[i] + '55', 2); dot(p.x, p.y, 12, PC[i] + '88'); } });
    if (F.note) { ctx.fillStyle = '#131a33cc'; ctx.fillRect(0, 260, W, 80); text(F.note, 180, 300, 30); }
    ctx.restore();
  });
  return F;
}
function text(t, x, y, size = 16, color = '#fff') { ctx.font = `800 ${size}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(t, x, y); }
const spin = (x, y, a, fn) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); fn(); ctx.restore(); };
const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
const mine = (x, y, r) => { dot(x, y, r, '#ef4444'); dot(x, y, r * .55, '#7f1d1d'); };
const target = (g, t) => { ring(g.x, g.y, 20 + Math.sin(t * 5) * 3, GOAL, 5); dot(g.x, g.y, 8, GOAL); };

/* Caminho livre em grade de 10 px, para garantir que o mapa sorteado tem solução. */
function route(a, b, blocked) {
  const S = 10, C = 37, key = p => Math.round(p.y / S) * C + Math.round(p.x / S);
  const goal = key(b), prev = new Map([[key(a), -1]]), q = [key(a)];
  for (const n of q) {
    if (n === goal) { const out = []; for (let m = n; m >= 0; m = prev.get(m)) out.unshift({ x: m % C * S, y: Math.floor(m / C) * S }); return out; }
    for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
      const x = n % C + dx, y = Math.floor(n / C) + dy, m = y * C + x;
      if (x < 2 || x > 34 || y < 2 || y > 58 || prev.has(m) || blocked(x * S, y * S)) continue;
      prev.set(m, n); q.push(m);
    }
  }
  return null;
}
/* Sorteia perigos redondos e gemas, tudo alcançável a partir do início. */
function field2d({ start, goal, count, r, clear, gems = 0, y0 = 90, y1 = 500 }) {
  for (;;) {
    const holes = [], g = goal();
    for (let t = 0; holes.length < count && t < 1500; t++) {
      const h = { x: between(25, W - 25), y: between(y0, y1), r };
      if (holes.every(o => dist(o, h) > r * 2 + 8) && dist(h, g) > r + clear + 12 && dist(h, start) > r + clear + 20) holes.push(h);
    }
    const blocked = (x, y) => holes.some(h => Math.hypot(h.x - x, h.y - y) < r + clear);
    if (!route(start, g, blocked)) continue;
    const stars = [];
    for (let t = 0; stars.length < gems && t < 600; t++) {
      const s = { x: between(45, W - 45), y: between(y0 + 10, y1), got: false };
      if (!blocked(s.x, s.y) && stars.every(o => dist(o, s) > 80) && dist(s, g) > 60 && route(start, s, blocked)) stars.push(s);
    }
    if (stars.length === gems) return { holes, goal: g, stars, blocked };
  }
}
/* Empurra uma bola para fora de um segmento. Devolve a normal do choque. */
function bounce(b, a, c, rad, rest, surf) {
  const dx = c.x - a.x, dy = c.y - a.y, t = clamp(((b.x - a.x) * dx + (b.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  const px = a.x + dx * t, py = a.y + dy * t, d = Math.hypot(b.x - px, b.y - py);
  if (d >= rad || !d) return false;
  const nx = (b.x - px) / d, ny = (b.y - py) / d, s = surf ? surf(px, py) : { x: 0, y: 0 };
  b.x = px + nx * rad; b.y = py + ny * rad;
  const vn = (b.vx - s.x) * nx + (b.vy - s.y) * ny;
  if (vn < 0) { b.vx -= (1 + rest) * vn * nx; b.vy -= (1 + rest) * vn * ny; }
  return true;
}

game('⚖️', 'Barra e bolinha', 'Cada um sobe ou desce uma ponta da barra (arraste ↑↓). Levem a bola ao alvo verde sem cair nos buracos.', 170, (done, L) =>
  field(done, { stages: 3, lives: 4 }, n => {
    const S = field2d({ start: { x: 180, y: 540 }, goal: () => ({ x: between(50, 310), y: 50 }), count: 10 + n * 4 + L * 2, r: 15, clear: 12 });
    S.wind = n === 2 ? pick([-1, 1]) * 40 : 0;
    S.reset = () => { S.l = S.r = 555; S.x = 180; S.y = 546; S.v = 0; };
    S.reset(); return S;
  }, (S, dt, p, F) => {
    const l = clamp(S.l + p[0].sy * 170 * dt, 40, 575), r = clamp(S.r + p[1].sy * 170 * dt, 40, 575);
    if (Math.abs(l - S.r) <= 150 || Math.abs(l - S.r) < Math.abs(S.l - S.r)) S.l = l;
    if (Math.abs(S.l - r) <= 150 || Math.abs(S.l - r) < Math.abs(S.l - S.r)) S.r = r;
    S.blow = S.wind * (Math.sin(F.time * 1.2) > -.2 ? 1 : 0);
    S.v = (S.v + (900 * Math.sin(Math.atan((S.r - S.l) / 340)) + S.blow) * dt) * Math.pow(.45, dt);
    S.x += S.v * dt;
    if (S.x < 19 || S.x > 341) { S.x = clamp(S.x, 19, 341); S.v *= -.35; }
    S.y = S.l + (S.r - S.l) * (S.x - 10) / 340 - 10;
    if (S.holes.some(h => dist(h, S) < 15)) return F.fail('Caiu! 🕳️');
    if (dist(S.goal, S) < 20) F.win();
  }, (S, p, F) => {
    S.holes.forEach(h => { dot(h.x, h.y, 17, '#46507a'); dot(h.x, h.y, 15, '#05070f'); });
    target(S.goal, F.time);
    if (S.wind) text(S.blow ? (S.wind > 0 ? 'vento →→→' : '←←← vento') : 'sem vento', 180, 14, 14, '#8fd3ff');
    line({ x: 10, y: S.l }, { x: 350, y: S.r }, '#e5e7eb', 6); dot(10, S.l, 9, PC[0]); dot(350, S.r, 9, PC[1]);
    dot(S.x, S.y, 9, GOLD);
  }));

game('🏗️', 'Dois guinchos', 'A carga pende de dois cabos. Cada um solta ou recolhe o seu (arraste ↑↓). Peguem as gemas e entreguem no alvo.', 170, (done, L) => {
  const A = { x: 14, y: 14 }, B = { x: 346, y: 14 }, D = 332;
  const spotOf = (a, b) => { const x = (a * a - b * b + D * D) / (2 * D); return { x: 14 + x, y: 14 + Math.sqrt(Math.max(0, a * a - x * x)) }; };
  const valid = (a, b) => { const x = (a * a - b * b + D * D) / (2 * D); return x > 10 && x < D - 10 && a * a - x * x > 24 * 24 && 14 + Math.sqrt(a * a - x * x) < 588; };
  field(done, { stages: 3, lives: 4 }, n => {
    const S = field2d({ start: { x: 180, y: 70 }, goal: () => ({ x: between(60, 300), y: 560 }), count: 6 + n * 3 + L, r: 16, clear: 24, gems: 2 + Math.min(n, 1), y0: 140, y1: 490 });
    S.reset = () => { S.a = S.b = Math.hypot(166, 56); S.x = 180; S.y = 70; S.vx = S.vy = 0; };
    S.reset(); return S;
  }, (S, dt, p, F) => {
    const a = S.a + p[0].sy * 115 * dt, b = S.b + p[1].sy * 115 * dt;
    if (valid(a, b)) { S.a = a; S.b = b; } else if (valid(a, S.b)) S.a = a; else if (valid(S.a, b)) S.b = b;
    const t = spotOf(S.a, S.b);
    S.vx += ((t.x - S.x) * 70 - S.vx * 5) * dt; S.vy += ((t.y - S.y) * 70 - S.vy * 7) * dt;
    S.x += S.vx * dt; S.y += S.vy * dt;
    if (S.holes.some(h => dist(h, S) < h.r + 12)) return F.fail();
    for (const s of S.stars) if (!s.got && dist(s, S) < 24) { s.got = true; good(4); }
    if (S.stars.every(s => s.got) && dist(S.goal, S) < 20) F.win();
  }, (S, p, F) => {
    line(A, S, PC[0], 3); line(B, S, PC[1], 3); dot(A.x, A.y, 12, PC[0]); dot(B.x, B.y, 12, PC[1]);
    S.holes.forEach(h => mine(h.x, h.y, h.r));
    S.stars.forEach(s => s.got || emoji('💎', s.x, s.y, 24));
    if (S.stars.every(s => s.got)) target(S.goal, F.time); else ring(S.goal.x, S.goal.y, 20, '#ffffff44', 4);
    box(S.x - 11, S.y - 11, 22, 22, GOLD); ctx.strokeStyle = '#7c5b00'; ctx.lineWidth = 2; ctx.strokeRect(S.x - 11, S.y - 11, 22, 22);
  });
});

game('🚀', 'Foguete de dois motores', 'Cada um segura para ligar o motor do seu lado. Pousem devagar e retos na base verde.', 240, (done, L) =>
  field(done, { stages: 3, lives: 5 }, n => {
    const S = field2d({ start: { x: 60, y: 560 }, goal: () => n ? { x: between(200, 310), y: between(90, 200) } : { x: 290, y: 400 }, count: n * 3 + Math.min(L, 2), r: 18, clear: 34, y0: 120, y1: 470 });
    S.pad = { x: S.goal.x, y: S.goal.y + 14 };
    S.reset = () => Object.assign(S, { x: 60, y: 572, a: 0, vx: 0, vy: 0, w: 0, fire: [false, false] });
    S.reset(); return S;
  }, (S, dt, p, F) => {
    S.fire = [p[0].down, p[1].down];
    const on = S.fire[0] + S.fire[1];
    S.vx += Math.sin(S.a) * on * 62 * dt; S.vy += (60 - Math.cos(S.a) * on * 62) * dt;
    S.w += ((S.fire[0] - S.fire[1]) * 2.4 - S.a * 1.6) * dt; S.w *= Math.pow(.3, dt);
    S.vx *= Math.pow(.75, dt);
    S.vy *= Math.pow(.85, dt);
    const before = S.y;
    S.a += S.w * dt; S.x += S.vx * dt; S.y += S.vy * dt;
    if (S.x < 14 || S.x > 346) { S.x = clamp(S.x, 14, 346); S.vx *= -.4; }
    if (S.y < 16) { S.y = 16; S.vy = Math.max(0, S.vy); }
    const soft = S.vy < 80 && Math.abs(S.a) < .4;
    if (S.y > 572) {
      if (!soft) return F.fail('Batida! 💥');
      S.y = 572; S.vy = 0; S.vx *= Math.pow(.02, dt); S.a *= Math.pow(.05, dt);
    }
    const pad = S.pad, over = Math.abs(S.x - pad.x) < 38;
    if (over && before + 14 <= pad.y + 1 && S.y + 14 >= pad.y) { S.y = pad.y - 14; return soft ? F.win() : F.fail('Rápido ou torto demais! 💥'); }
    if (over && Math.abs(S.y - pad.y) < 12 && S.y > pad.y) { S.y = pad.y + 12; S.vy = Math.abs(S.vy) * .4; }
    if (S.holes.some(h => dist(h, S) < h.r + 12)) F.fail();
  }, (S, p, F) => {
    box(0, 586, W, 14, '#46507a'); S.holes.forEach(h => emoji('🪨', h.x, h.y, 38));
    box(S.pad.x - 34, S.pad.y, 68, 8, GOAL); ring(S.pad.x, S.pad.y - 24, 12 + Math.sin(F.time * 5) * 2, GOAL + '88', 2);
    spin(S.x, S.y, S.a, () => {
      [-8, 8].forEach((x, i) => { if (S.fire[i]) { ctx.beginPath(); ctx.moveTo(x - 4, 12); ctx.lineTo(x + 4, 12); ctx.lineTo(x, 24 + Math.random() * 10); ctx.fillStyle = '#ff8a3d'; ctx.fill(); } box(x - 4, 4, 8, 9, PC[i]); });
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(9, -3); ctx.lineTo(9, 7); ctx.lineTo(-9, 7); ctx.lineTo(-9, -3); ctx.fillStyle = '#fff'; ctx.fill(); dot(0, -3, 4, '#38bdf8');
    });
    text(`velocidade ${Math.round(Math.max(0, S.vy))}`, 300, 16, 13, S.vy < 80 ? GOAL : '#ff6b6b');
  }));

game('🌀', 'Labirinto inclinado', 'Um inclina a mesa para os lados (←→), o outro para cima e para baixo (↑↓). Levem a bola ao alvo e fujam dos buracos.', 170, (done, L) =>
  field(done, { stages: 3, lives: 5 }, n => {
    const C = [4, 5, 6][n], R = [6, 8, 9][n], cw = W / C, ch = H / R, open = new Set(), seen = new Set([0]), stack = [0], from = {};
    const near = c => [[c % C > 0, c - 1], [c % C < C - 1, c + 1], [c >= C, c - C], [c < C * (R - 1), c + C]].filter(v => v[0]).map(v => v[1]);
    const id = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
    while (stack.length) {
      const c = stack.at(-1), next = near(c).filter(x => !seen.has(x));
      if (!next.length) { stack.pop(); continue; }
      const x = pick(next); seen.add(x); from[x] = c; open.add(id(c, x)); stack.push(x);
    }
    const last = C * R - 1, path = []; for (let c = last; c !== undefined; c = from[c]) path.unshift(c);
    const centre = c => ({ x: (c % C + .5) * cw, y: (Math.floor(c / C) + .5) * ch });
    const walls = [];
    for (let c = 0; c < C * R; c++) {
      const x = c % C, y = Math.floor(c / C);
      if (x < C - 1 && !open.has(id(c, c + 1))) walls.push([{ x: (x + 1) * cw, y: y * ch }, { x: (x + 1) * cw, y: (y + 1) * ch }]);
      if (y < R - 1 && !open.has(id(c, c + C))) walls.push([{ x: x * cw, y: (y + 1) * ch }, { x: (x + 1) * cw, y: (y + 1) * ch }]);
    }
    const S = { walls, path: path.map(centre), goal: centre(last), holes: sample(range(C * R).filter(c => !path.includes(c)), 4 + n * 3 + L).map(centre) };
    S.reset = () => Object.assign(S, centre(0), { vx: 0, vy: 0, tx: 0, ty: 0 });
    S.reset(); return S;
  }, (S, dt, p, F) => {
    S.tx += (p[0].sx - S.tx) * 8 * dt; S.ty += (p[1].sy - S.ty) * 8 * dt;
    for (let i = 0; i < 3; i++) {
      const h = dt / 3, f = Math.pow(.3, h);
      S.vx = (S.vx + S.tx * 330 * h) * f; S.vy = (S.vy + S.ty * 330 * h) * f;
      S.x += S.vx * h; S.y += S.vy * h;
      if (S.x < 12 || S.x > W - 12) { S.x = clamp(S.x, 12, W - 12); S.vx *= -.3; }
      if (S.y < 12 || S.y > H - 12) { S.y = clamp(S.y, 12, H - 12); S.vy *= -.3; }
      for (const [a, b] of S.walls) bounce(S, a, b, 13, .3);
    }
    if (S.holes.some(h => dist(h, S) < 13)) return F.fail('Caiu! 🕳️');
    if (dist(S.goal, S) < 16) F.win();
  }, (S, p, F) => {
    S.holes.forEach(h => { dot(h.x, h.y, 16, '#46507a'); dot(h.x, h.y, 14, '#05070f'); });
    target(S.goal, F.time); S.walls.forEach(([a, b]) => line(a, b, '#8b95c9', 6));
    dot(S.x, S.y, 10, GOLD); line(S, { x: S.x + S.tx * 26, y: S.y + S.ty * 26 }, '#ffffff88', 2);
  }));

game('🛶', 'Remadores', 'Cada um segura para remar do seu lado. Só um remando faz o barco virar. Cheguem ao fim do rio!', 170, (done, L) =>
  field(done, { stages: 2, lives: 5 }, n => {
    const ph = between(0, 6), len = 1300 + n * 300, half = 112 - n * 14 - L * 4;
    const mid = d => 180 + 75 * Math.sin(d / 210 + ph) * Math.min(1, d / 250);
    const S = { len, half, mid, rocks: [], safe: 0 };
    for (let d = 330; d < len - 120; d += 175 - n * 20) { const s = pick([-1, 1]); S.rocks.push({ x: mid(d) + s * between(32, 55), d, r: 17 }); }
    S.reset = () => Object.assign(S, { d: S.safe, x: mid(S.safe), a: 0, v: 0, w: 0 });
    S.reset(); return S;
  }, (S, dt, p, F) => {
    const l = p[0].down ? 1 : 0, r = p[1].down ? 1 : 0;
    S.v = (S.v + (l + r) * 48 * dt) * Math.pow(.42, dt); S.w = (S.w + (l - r) * 3 * dt) * Math.pow(.12, dt);
    S.a = clamp(S.a + S.w * dt, -1.3, 1.3); S.x += Math.sin(S.a) * S.v * dt; S.d += Math.cos(S.a) * S.v * dt;
    S.row = (S.row || 0) + dt * 7; S.l = l; S.r = r;
    /* Ponto seguro: no meio do trecho entre duas pedras. */
    const passed = S.rocks.filter(k => k.d < S.d - 70).at(-1); if (passed) S.safe = Math.max(S.safe, passed.d + 65);
    if (Math.abs(S.x - S.mid(S.d)) > S.half - 12 || S.rocks.some(k => Math.hypot(k.x - S.x, k.d - S.d) < k.r + 13)) return F.fail('Bateu! 🪨');
    if (S.d > S.len) F.win();
  }, S => {
    const y = d => 450 - (d - S.d);
    box(0, 0, W, H, '#2f6b3c');
    ctx.beginPath(); for (let s = 0; s <= H; s += 15) ctx.lineTo(S.mid(S.d + 450 - s) - S.half, s); for (let s = H; s >= 0; s -= 15) ctx.lineTo(S.mid(S.d + 450 - s) + S.half, s); ctx.fillStyle = '#2b7fc4'; ctx.fill();
    S.rocks.forEach(k => { const s = y(k.d); if (s > -30 && s < 630) { dot(k.x, s, k.r, '#6b7280'); dot(k.x - 4, s - 4, k.r * .5, '#9ca3af'); } });
    const e = y(S.len); if (e > -20) { box(0, e, W, 10, '#fff'); text('CHEGADA', 180, e - 14, 18); }
    spin(S.x, 450, S.a, () => {
      const o = on => on ? Math.sin(S.row) * 9 : 0;
      line({ x: -6, y: 0 }, { x: -24, y: o(S.l) }, PC[0], 4); line({ x: 6, y: 0 }, { x: 24, y: o(S.r) }, PC[1], 4);
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 20, 0, 0, 7); ctx.fillStyle = '#b7793e'; ctx.fill();
    });
    text(`${Math.max(0, Math.round((S.len - S.d) / 10))} m`, 180, 16, 16);
  }));

game('🛋️', 'Mudança do sofá', 'Cada um carrega uma ponta do sofá (arraste para andar). Girem para passar nas portas e não acordem os cães.', 170, (done, L) => {
  const LEN = 76;
  field(done, { stages: 3, lives: 4 }, n => {
    const rows = [[300], [390, 210], [430, 285, 140]][n], gap = 62 - n * 4;
    let prev = 180;
    const doors = rows.map(y => { let x; do x = between(50, 310); while (Math.abs(x - prev) < 90); prev = x; return { x, y }; });
    const walls = doors.flatMap(d => [{ x: 0, y: d.y - 7, w: d.x - gap / 2, h: 14 }, { x: d.x + gap / 2, y: d.y - 7, w: W - d.x - gap / 2, h: 14 }]);
    /* Cada cão ronda a frente de uma porta: dá para girar o sofá antes e passar quando ele se afasta. */
    const dogs = (n === 1 ? (L ? [1, 0] : [1]) : [0]).map((i, k) => ({ y: doors[i].y + 32, x: 180, r: 13, v: (42 + n * 6 + L * 4) * (k ? -1 : 1) }));
    const S = { doors, walls, gap, dogs };
    S.reset = () => { S.e = [{ x: 180 - LEN / 2, y: 540 }, { x: 180 + LEN / 2, y: 540 }]; };
    S.reset(); return S;
  }, (S, dt, p, F) => {
    const e = S.e;
    e.forEach((q, i) => { q.x += p[i].sx * 90 * dt; q.y += p[i].sy * 90 * dt; });
    for (let it = 0; it < 6; it++) {
      const d = dist(e[0], e[1]) || 1, k = (d - LEN) / d / 2, dx = (e[1].x - e[0].x) * k, dy = (e[1].y - e[0].y) * k;
      e[0].x += dx; e[0].y += dy; e[1].x -= dx; e[1].y -= dy;
      for (let s = 0; s <= 6; s++) {
        const t = s / 6, c = { x: e[0].x + (e[1].x - e[0].x) * t, y: e[0].y + (e[1].y - e[0].y) * t }, r = 12;
        let px = 0, py = 0;
        if (c.x < r) px = r - c.x; if (c.x > W - r) px = W - r - c.x; if (c.y < r) py = r - c.y; if (c.y > H - r) py = H - r - c.y;
        for (const w of S.walls) {
          const nx = clamp(c.x, w.x, w.x + w.w), ny = clamp(c.y, w.y, w.y + w.h), d2 = Math.hypot(c.x - nx, c.y - ny);
          if (d2 > 0 && d2 < r) { px += (c.x - nx) / d2 * (r - d2); py += (c.y - ny) / d2 * (r - d2); }
          else if (!d2 && w.w > 0) py += c.y < w.y + 7 ? -4 : 4;
        }
        e[0].x += px * (1 - t); e[0].y += py * (1 - t); e[1].x += px * t; e[1].y += py * t;
      }
    }
    for (const g of S.dogs) {
      g.x += g.v * dt; if (g.x < 30 || g.x > 330) { g.x = clamp(g.x, 30, 330); g.v *= -1; }
      if (segDist(g, e[0], e[1]) < g.r + 12) return F.fail('Au au! 🐕');
    }
    if (e[0].y < 95 && e[1].y < 95) F.win();
  }, S => {
    box(0, 0, W, 95, '#14532d'); text('CAMINHÃO', 180, 45, 20, GOAL);
    S.walls.forEach(w => box(w.x, w.y, w.w, w.h, '#8b95c9')); S.dogs.forEach(g => emoji('🐕', g.x, g.y, 30));
    line(S.e[0], S.e[1], '#a855f7', 24); S.e.forEach((q, i) => dot(q.x, q.y, 8, PC[i]));
  });
});

game('🧲', 'Ímãs', 'Segurem para ligar o seu ímã e deslizem ↑↓ na lateral. Puxem a bola até as gemas e depois ao alvo, longe das minas.', 170, (done, L) =>
  field(done, { stages: 3, lives: 5 }, n => {
    const S = field2d({ start: { x: 180, y: 560 }, goal: () => ({ x: between(80, 280), y: 60 }), count: 4 + n * 2 + L, r: 15, clear: 30, gems: 1 + n, y0: 130, y1: 480 });
    S.m = [{ x: 12, y: 400, on: false }, { x: 348, y: 400, on: false }];
    S.reset = () => Object.assign(S, { x: 180, y: 578, vx: 0, vy: 0 });
    S.reset(); return S;
  }, (S, dt, p, F) => {
    S.vy += 90 * dt;
    S.m.forEach((m, i) => {
      m.on = p[i].down; if (!m.on) return;
      m.y += clamp(p[i].y - m.y, -420 * dt, 420 * dt);
      const d = dist(m, S) || 1, f = 300 * (1 - d / 760); S.vx += (m.x - S.x) / d * f * dt; S.vy += (m.y - S.y) / d * f * dt;
    });
    const k = Math.pow(.22, dt); S.vx *= k; S.vy *= k; S.x += S.vx * dt; S.y += S.vy * dt;
    if (S.x < 30 || S.x > 330) { S.x = clamp(S.x, 30, 330); S.vx *= -.3; }
    if (S.y < 12 || S.y > 588) { S.y = clamp(S.y, 12, 588); S.vy *= -.3; }
    if (S.holes.some(h => dist(h, S) < h.r + 10)) return F.fail();
    for (const s of S.stars) if (!s.got && dist(s, S) < 24) { s.got = true; good(4); }
    if (S.stars.every(s => s.got) && dist(S.goal, S) < 24) F.win();
  }, (S, p, F) => {
    S.m.forEach((m, i) => { line({ x: m.x, y: 10 }, { x: m.x, y: 590 }, '#46507a', 4); if (m.on) line(m, S, PC[i] + '66', 3); box(m.x - 11, m.y - 20, 22, 40, m.on ? PC[i] : '#6b7280'); });
    S.holes.forEach(h => mine(h.x, h.y, h.r)); S.stars.forEach(s => s.got || emoji('💎', s.x, s.y, 24));
    if (S.stars.every(s => s.got)) target(S.goal, F.time); else ring(S.goal.x, S.goal.y, 20, '#ffffff44', 4);
    dot(S.x, S.y, 11, '#d1d5db'); dot(S.x - 3, S.y - 3, 4, '#fff');
  }));

game('🎈', 'Balão e ventiladores', 'O balão sobe sozinho pela caverna. Mirem o ventilador na altura dele (↑↓) e segurem para soprar.', 130, (done, L) =>
  field(done, { stages: 2, lives: 5 }, n => {
    const ph = between(0, 6), len = 1500 + n * 300, half = 92 - n * 10 - L * 3, mid = d => 180 + 62 * Math.sin(d / 165 + ph) * Math.min(1, d / 200);
    const S = { len, half, mid, n, d: 0, y: 360, m: [{ y: 400, on: false }, { y: 400, on: false }], sky: [] };
    for (let d = 420; d < len - 100; d += 260) S.sky.push({ d, x: mid(d) + pick([-1, 1]) * (half - 24) });
    S.reset = () => { S.d = Math.max(0, S.d - 90); if (S.sky.some(c => Math.abs(c.d - S.d) < 60)) S.d = Math.max(0, S.d - 80); S.x = mid(S.d); S.vx = 0; };
    S.reset(); return S;
  }, (S, dt, p, F) => {
    S.d += (52 + S.n * 8) * dt; S.y = 360 + Math.sin(F.time * .8) * 120;
    const world = S.d;
    S.m.forEach((m, i) => {
      m.on = p[i].down; if (!m.on) return;
      m.y += clamp(p[i].y - m.y, -460 * dt, 460 * dt);
      if (Math.abs(m.y - S.y) < 55) S.vx += (i ? -1 : 1) * 200 * dt;
    });
    S.vx *= Math.pow(.35, dt); S.x += S.vx * dt;
    if (Math.abs(S.x - S.mid(world)) > S.half - 15 || S.sky.some(c => Math.hypot(c.x - S.x, c.d - world) < 31)) return F.fail('Estourou! 💥');
    if (S.d > S.len) F.win();
  }, S => {
    const wy = d => S.y - (d - S.d), at = s => S.d + S.y - s;
    box(0, 0, W, H, '#3b2f4d');
    ctx.beginPath(); for (let s = 0; s <= H; s += 12) ctx.lineTo(S.mid(Math.max(0, at(s))) - S.half, s); for (let s = H; s >= 0; s -= 12) ctx.lineTo(S.mid(Math.max(0, at(s))) + S.half, s); ctx.fillStyle = '#16203f'; ctx.fill();
    S.sky.forEach(c => { const s = wy(c.d); if (s > -30 && s < 630) mine(c.x, s, 16); });
    const e = wy(S.len); if (e > -20) { box(0, e, W, 8, GOAL); text('SAÍDA', 180, e - 14, 18, GOAL); }
    S.m.forEach((m, i) => {
      const x = i ? 346 : 14; box(x - 10, m.y - 24, 20, 48, m.on ? PC[i] : '#6b7280');
      if (m.on) for (let k = 0; k < 3; k++) { const q = (performance.now() / 4 + k * 50) % 150; line({ x: i ? 330 - q : 30 + q, y: m.y - 16 + k * 16 }, { x: i ? 312 - q : 48 + q, y: m.y - 16 + k * 16 }, '#ffffff66', 2); }
    });
    emoji('🎈', S.x, S.y, 34); text(`${Math.max(0, Math.round((S.len - S.d) / 10))} m`, 180, 16, 16);
  }));

game('🪙', 'Pinball a dois', 'Cada um bate o seu flipper (toque ou segure). Acertem todos os alvos sem perder a bola.', 180, (done, L) => {
  const PIV = [{ x: 92, y: 520 }, { x: 268, y: 520 }], LEN = 72;
  const tip = (i, a) => ({ x: PIV[i].x + (i ? -1 : 1) * Math.cos(a) * LEN, y: PIV[i].y + Math.sin(a) * LEN });
  field(done, { stages: 2, lives: 6 }, n => {
    const S = { f: [{ a: .42, w: 0 }, { a: .42, w: 0 }], bumps: n ? [{ x: 105, y: 230, r: 22 }, { x: 255, y: 230, r: 22 }, { x: 180, y: 320, r: 20 }] : [{ x: 120, y: 260, r: 24 }, { x: 240, y: 260, r: 24 }] };
    S.targets = range(4 + n * 2).map(i => { const c = 4 + n * 2; return { x: 45 + 270 * i / (c - 1), y: 70 + (i % 2) * 65, r: 17, hit: false }; });
    S.walls = [[{ x: 8, y: 440 }, PIV[0]], [{ x: 352, y: 440 }, PIV[1]]];
    S.reset = () => Object.assign(S, { x: pick([70, 290]), y: 330, vx: between(-20, 20), vy: 0 });
    S.reset(); return S;
  }, (S, dt, p, F) => {
    const N = 8, h = dt / N;
    for (let s = 0; s < N; s++) {
      S.f.forEach((f, i) => { const old = f.a, goal = p[i].down ? -.5 : .42; f.a += clamp(goal - f.a, -13 * h, 9 * h); f.w = (f.a - old) / h; });
      S.vy += 430 * h; S.x += S.vx * h; S.y += S.vy * h;
      if (S.x < 17 || S.x > 343) { S.x = clamp(S.x, 17, 343); S.vx *= -.7; }
      if (S.y < 17) { S.y = 17; S.vy = Math.abs(S.vy) * .7; }
      S.walls.forEach(([a, b]) => bounce(S, a, b, 12, .3));
      S.f.forEach((f, i) => bounce(S, PIV[i], tip(i, f.a), 15, .25, (x, y) => { const w = i ? -f.w : f.w; return { x: -w * (y - PIV[i].y), y: w * (x - PIV[i].x) }; }));
      for (const b of S.bumps) if (bounce(S, b, b, b.r + 9, .9)) { const d = dist(S, b); S.vx += (S.x - b.x) / d * 60; S.vy += (S.y - b.y) / d * 60; beep(300, .04); }
      for (const t of S.targets) if (!t.hit && dist(t, S) < t.r + 10) { t.hit = true; good(rand(9)); }
      const v = Math.hypot(S.vx, S.vy); if (v > 720) { S.vx *= 720 / v; S.vy *= 720 / v; }
    }
    if (S.targets.every(t => t.hit)) return F.win();
    if (S.y > 615) F.fail('Bola perdida!');
  }, S => {
    S.walls.forEach(([a, b]) => line(a, b, '#8b95c9', 7)); line({ x: 4, y: 0 }, { x: 4, y: 440 }, '#8b95c9', 8); line({ x: 356, y: 0 }, { x: 356, y: 440 }, '#8b95c9', 8);
    S.targets.forEach(t => { dot(t.x, t.y, t.r, t.hit ? '#2b3457' : GOLD); if (!t.hit) text('★', t.x, t.y, 20, '#7c5b00'); });
    S.bumps.forEach(b => { dot(b.x, b.y, b.r, '#e11d48'); dot(b.x, b.y, b.r * .6, '#fecdd3'); });
    S.f.forEach((f, i) => line(PIV[i], tip(i, f.a), PC[i], 13)); dot(S.x, S.y, 9, '#fff');
  });
});

game('💣', 'Canhão de dois', 'Esquerda mira (↑↓). Direita segura para carregar a força e solta para atirar. Acertem o alvo atrás do muro.', 170, (done, L) => {
  const O = { x: 34, y: 556 }, G = 330;
  const fly = (a, pow, S, step) => {
    const b = { x: O.x + Math.cos(a) * 34, y: O.y - Math.sin(a) * 34, vx: Math.cos(a) * pow, vy: -Math.sin(a) * pow };
    for (let t = 0; t < 6; t += 1 / 60) {
      const r = move(b, S, 1 / 60); step?.(b); if (r) return r;
    }
  };
  const move = (b, S, dt) => {
    b.vy += G * dt; b.vx += S.wind * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (dist(b, S.goal) < 27) return 'hit';
    if (b.x < 0 || b.x > W + 30 || b.y > 585 || S.walls.some(w => b.x > w.x - 7 && b.x < w.x + w.w + 7 && b.y > w.y - 7 && b.y < w.y + w.h + 7)) return 'miss';
  };
  const power = c => 180 + c * 440;
  field(done, { stages: 4, lives: 8 }, n => {
    for (;;) {
      const x = between(130, 220), h = between(140, 330), S = { goal: { x: between(x + 65, 330), y: between(260, 540) }, wind: n > 1 ? pick([-1, 1]) * between(25, 60 + L * 10) : 0, a: .8, c: 0, ball: null, trail: [] };
      S.walls = [{ x, y: 586 - h, w: 18, h }]; if (n === 3) S.walls.push({ x: x + 18, y: 586 - h - 150, w: 18, h: 50 });
      S.best = null;
      for (let a = .2; a < 1.5 && !S.best; a += .04) for (let c = 0; c <= 1; c += .04) if (fly(a, power(c), S) === 'hit' && fly(a + .02, power(c), S) === 'hit') { S.best = { a, c }; break; }
      if (S.best) { S.reset = () => { S.ball = null; S.c = 0; S.wait = true; }; return S; }
    }
  }, (S, dt, p, F) => {
    if (S.ball) {
      S.trail.push({ x: S.ball.x, y: S.ball.y });
      const r = move(S.ball, S, dt);
      if (r === 'hit') F.win(); else if (r) F.fail('Quase! Ajustem a mira');
      return;
    }
    S.a = clamp(S.a - p[0].sy * .8 * dt, .1, 1.52);
    if (S.wait) { if (!p[1].down) S.wait = false; return; }
    if (p[1].down) { S.up = (S.up ?? 1); S.c += S.up * dt * .55; if (S.c > 1 || S.c < 0) { S.c = clamp(S.c, 0, 1); S.up *= -1; } S.armed = true; }
    else if (S.armed) { S.armed = false; S.trail = []; const q = power(S.c); S.ball = { x: O.x + Math.cos(S.a) * 34, y: O.y - Math.sin(S.a) * 34, vx: Math.cos(S.a) * q, vy: -Math.sin(S.a) * q }; S.last = S.c; S.up = 1; beep(90, .25, 'sawtooth'); }
  }, (S, p, F) => {
    box(0, 586, W, 14, '#2f6b3c'); S.walls.forEach(w => box(w.x, w.y, w.w, w.h, '#8b95c9'));
    target(S.goal, F.time); S.trail.forEach((q, i) => i % 4 || dot(q.x, q.y, 2, '#ffffff66'));
    line(O, { x: O.x + Math.cos(S.a) * 34, y: O.y - Math.sin(S.a) * 34 }, PC[0], 18); dot(O.x, O.y, 17, '#6b7280');
    box(338, 40, 14, 160, '#2b3457'); box(338, 200 - S.c * 160, 14, S.c * 160, PC[1]); if (S.last !== undefined) box(332, 199 - S.last * 160, 26, 3, '#fff');
    text(`${Math.round(S.a * 57.3)}°`, 34, 510, 16); if (S.wind) text(`vento ${S.wind > 0 ? '→' : '←'} ${Math.abs(Math.round(S.wind))}`, 180, 16, 15, '#8fd3ff');
    if (S.ball) dot(S.ball.x, S.ball.y, 8, GOLD);
  });
});

game('🏭', 'Triagem de bolas', 'Esquerda inclina a rampa de cima; direita, as duas de baixo (←→). Cada bola no cesto da sua cor!', 150, (done, L) => {
  const COL = ['#ef4444', '#3b82f6', '#22c55e', '#facc15'];
  const ramps = S => [[{ x: 180, y: 190 }, 50, S.a[0]], [{ x: 90, y: 370 }, 60, S.a[1]], [{ x: 270, y: 370 }, 60, S.a[1]]].map(([c, l, a]) => [{ x: c.x - Math.cos(a) * l, y: c.y - Math.sin(a) * l }, { x: c.x + Math.cos(a) * l, y: c.y + Math.sin(a) * l }]);
  field(done, { stages: 2, lives: 5 }, n => ({ n, a: [.35, -.35], balls: [], next: .3, ok: 0, need: 8 + n * 2, bag: [], reset() {} }),
  (S, dt, p, F) => {
    S.a = S.a.map((a, i) => clamp(a + p[i].sx * 3.2 * dt, -.48, .48));
    if ((S.next -= dt) < 0) {
      if (!S.bag.length) S.bag = shuffle([0, 1, 2, 3]);
      S.balls.push({ x: 180 + between(-4, 4), y: -10, vx: 0, vy: 40, c: S.bag.pop() }); S.next = (S.n ? 2.7 : 3.4) - L * .2;
    }
    const segs = ramps(S);
    for (const b of S.balls.slice()) {
      for (let s = 0; s < 4; s++) {
        const h = dt / 4; b.vy += 260 * h; b.vx *= Math.pow(.6, h); b.vy *= Math.pow(.7, h); b.x += b.vx * h; b.y += b.vy * h;
        b.x = clamp(b.x, 10, 350); segs.forEach(([q, r]) => bounce(b, q, r, 12, .1));
        for (const x of [90, 180, 270]) if (b.y > (x === 180 ? 330 : 480) && Math.abs(b.x - x) < 11) { b.x = x + Math.sign(b.x - x || 1) * 11; b.vx *= -.3; }
      }
      if (b.y > 560) {
        S.balls.splice(S.balls.indexOf(b), 1);
        if (Math.floor(b.x / 90) === b.c) { S.ok++; good(S.ok); if (S.ok >= S.need) return F.win(); } else return F.fail('Cesto errado!');
      }
    }
  }, S => {
    COL.forEach((c, i) => { box(i * 90 + 4, 530, 82, 66, c + '99'); text(['VERM.', 'AZUL', 'VERDE', 'AMAR.'][i], i * 90 + 45, 575, 15); });
    [90, 180, 270].forEach(x => line({ x, y: x === 180 ? 330 : 480 }, { x, y: 600 }, '#8b95c9', 6));
    ramps(S).forEach(([a, b], i) => line(a, b, PC[i ? 1 : 0], 9)); S.balls.forEach(b => dot(b.x, b.y, 10, COL[b.c]));
    text(`${S.ok}/${S.need}`, 40, 20, 18);
  });
});

game('🛒', 'Garçom na ladeira', 'Esquerda acelera e freia o carrinho (←→). Direita inclina a bandeja (←→). Não derrubem o melão!', 170, (done, L) =>
  field(done, { stages: 2, lives: 5 }, n => {
    const ph = between(0, 6), amp = 26 + n * 10 + L * 3, y = x => 430 + Math.min(1, x / 200) * amp * (Math.sin(x / 95 + ph) + .7 * Math.sin(x / 47 + ph * 2));
    const S = { ground: y, len: 1300 + n * 300, safe: 0 };
    S.reset = () => Object.assign(S, { x: S.safe, v: 0, t: 0, u: 0, uv: 0 });
    S.reset(); return S;
  }, (S, dt, p, F) => {
    const th = Math.atan((S.ground(S.x + 14) - S.ground(S.x - 14)) / 28);
    const old = S.v; S.v = clamp((S.v + (p[0].sx * 130 + 90 * Math.sin(th)) * dt) * Math.pow(.55, dt), -60, 130);
    S.x += S.v * dt; if (S.x < 0) { S.x = 0; S.v = 0; }
    S.t += clamp(p[1].sx * .75 - S.t, -3 * dt, 3 * dt); S.th = th; S.tilt = th + S.t;
    S.uv = (S.uv + (330 * Math.sin(S.tilt) - (S.v - old) / dt * .7) * dt) * Math.pow(.4, dt); S.u += S.uv * dt;
    if (S.x > S.safe + 350) S.safe += 350;
    if (Math.abs(S.u) > 50) return F.fail('Lá se foi o melão! 🍈');
    if (S.x > S.len) F.win();
  }, S => {
    const sx = x => x - S.x + 150, cy = S.ground(S.x);
    box(0, 0, W, H, '#1d3a5f'); ctx.beginPath(); ctx.moveTo(0, H); for (let s = 0; s <= W; s += 6) ctx.lineTo(s, S.ground(Math.max(0, S.x + s - 150))); ctx.lineTo(W, H); ctx.fillStyle = '#2f6b3c'; ctx.fill();
    const e = sx(S.len); if (e < W + 40) { line({ x: e, y: S.ground(S.len) }, { x: e, y: S.ground(S.len) - 90 }, '#fff', 4); emoji('🏁', e + 14, S.ground(S.len) - 84, 30); }
    spin(150, cy, S.th || 0, () => { box(-22, -30, 44, 16, PC[0]); dot(-14, -9, 9, '#111827'); dot(14, -9, 9, '#111827'); line({ x: 0, y: -30 }, { x: 0, y: -62 }, '#d1d5db', 4); });
    const c = { x: 150 + Math.sin(S.th || 0) * 62, y: cy - Math.cos(S.th || 0) * 62 };
    spin(c.x, c.y, S.tilt || 0, () => { line({ x: -50, y: 0 }, { x: 50, y: 0 }, PC[1], 6); emoji('🍈', S.u, -15, 26); });
    text(`${Math.max(0, Math.round((S.len - S.x) / 10))} m`, 180, 20, 18);
  }));

game('🔦', 'Laser e espelhos', 'Cada um gira o seu espelho (←→). Mantenham o raio no alvo por um instante. Não esquentem as bombas!', 150, (done, L) => {
  const M = 30, seg = m => [{ x: m.x - Math.cos(m.a) * M, y: m.y - Math.sin(m.a) * M }, { x: m.x + Math.cos(m.a) * M, y: m.y + Math.sin(m.a) * M }];
  const aim = (m, from, to) => { const u = dist(from, m), v = dist(to, m); return Math.atan2((to.y - m.y) / v - (m.y - from.y) / u, (to.x - m.x) / v - (m.x - from.x) / u) + Math.PI / 2; };
  /* Segue o raio, refletindo nos espelhos. Devolve os pontos e o que foi tocado. */
  const trace = S => {
    let o = S.src, d = { x: (S.m[0].x - o.x), y: (S.m[0].y - o.y) }, last = null; const k = Math.hypot(d.x, d.y); d = { x: d.x / k, y: d.y / k };
    const pts = [o];
    for (let b = 0; b < 6; b++) {
      let t = 900, hit = null;
      for (const m of S.m) {
        if (m === last) continue;
        const [p, q] = seg(m), ex = q.x - p.x, ey = q.y - p.y, det = d.x * ey - d.y * ex; if (Math.abs(det) < 1e-6) continue;
        const s = ((p.x - o.x) * ey - (p.y - o.y) * ex) / det, u = ((p.x - o.x) * d.y - (p.y - o.y) * d.x) / det;
        if (s > 1 && s < t && u >= 0 && u <= 1) { t = s; hit = m; }
      }
      for (const c of [S.goal, ...S.bombs]) { const s = (c.x - o.x) * d.x + (c.y - o.y) * d.y, h = Math.abs((c.x - o.x) * d.y - (c.y - o.y) * d.x); if (s > 0 && s < t && h < 15) { t = s; hit = c; } }
      const e = { x: o.x + d.x * t, y: o.y + d.y * t }; pts.push(e);
      if (!S.m.includes(hit)) return { pts, hit };
      const nx = -Math.sin(hit.a), ny = Math.cos(hit.a), v = d.x * nx + d.y * ny; d = { x: d.x - 2 * v * nx, y: d.y - 2 * v * ny }; o = e; last = hit;
    }
    return { pts, hit: null };
  };
  field(done, { stages: 4, lives: 4 }, n => {
    for (;;) {
      const S = { src: { x: 180, y: 585 }, m: [{ x: between(45, 100), y: between(230, 420), a: between(0, 3.1) }, { x: between(260, 315), y: between(230, 420), a: between(0, 3.1) }], bombs: [], hold: 0, heat: 0, n };
      S.g0 = { x: between(60, 300), y: between(50, 130) }; S.goal = { ...S.g0 };
      if (Math.abs(S.m[0].y - S.m[1].y) < 30 && n) continue;
      const path = [S.src, S.m[0], S.m[1], S.g0];
      for (let t = 0; S.bombs.length < 1 + n + Math.min(L, 2) && t < 400; t++) { const b = { x: between(30, 330), y: between(50, 500) }; if ([0, 1, 2].every(i => segDist(b, path[i], path[i + 1]) > 48) && S.bombs.every(o => dist(o, b) > 50)) S.bombs.push(b); }
      S.reset = () => { S.heat = S.hold = 0; S.m.forEach(m => m.a += .25); };
      const a0 = S.m.map(m => m.a), sol = () => { S.m[0].a = aim(S.m[0], S.src, S.m[1]); S.m[1].a = aim(S.m[1], S.m[0], S.goal); };
      sol(); const okay = trace(S).hit === S.goal; S.m.forEach((m, i) => m.a = a0[i]);
      if (okay && trace(S).hit !== S.goal) return S;
    }
  }, (S, dt, p, F) => {
    S.m.forEach((m, i) => m.a += Math.sign(p[i].sx) * p[i].sx * p[i].sx * 1.5 * dt);
    if (S.n > 1) S.goal.x = S.g0.x + Math.sin(F.time * .7) * 18;
    const { hit } = trace(S);
    S.hold = hit === S.goal ? S.hold + dt : 0;
    S.heat = S.bombs.includes(hit) ? S.heat + dt : Math.max(0, S.heat - dt); S.hot = S.bombs.includes(hit) ? hit : null;
    if (S.heat > 1) return F.fail('A bomba esquentou! 💥');
    if (S.hold > .7) F.win();
  }, (S, p, F) => {
    const { pts } = trace(S); for (let i = 1; i < pts.length; i++) { line(pts[i - 1], pts[i], '#ff2d5544', 9); line(pts[i - 1], pts[i], '#ff6b8a', 3); }
    target(S.goal, F.time); if (S.hold) ring(S.goal.x, S.goal.y, 10 + S.hold * 30, '#fff', 3);
    S.bombs.forEach(b => emoji('💣', b.x, b.y, S.hot === b ? 28 + S.heat * 16 : 28));
    S.m.forEach((m, i) => { line(...seg(m), PC[i], 7); dot(m.x, m.y, 5, '#fff'); }); dot(S.src.x, S.src.y, 12, '#e11d48');
  });
  FIELD.aim = aim;
});
}
