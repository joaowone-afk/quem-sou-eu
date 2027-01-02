// Física do hóquei de mesa, em unidades reais: metros, segundos e quilos.
// Não depende do navegador, então roda igual no jogo e nos testes (Node).
//
// Coordenadas: x vai de 0 a W (largura), y de 0 a L (comprimento).
// O jogador 0 defende o gol de y = L; o jogador 1 defende o de y = 0.
(function (raiz) {
  'use strict';

  const W = 1.0;
  let L = 2.0;                      // o comprimento acompanha o formato da tela (ver comprimento())
  const GOL = 0.42;                 // largura da boca do gol
  const GX0 = (W - GOL) / 2, GX1 = (W + GOL) / 2;

  const DISCO = { r: 0.062, m: 0.03 };
  DISCO.I = 0.5 * DISCO.m * DISCO.r ** 2;   // inércia de um disco maciço
  const BATE = { r: 0.095, m: 0.55 };       // rebatedor + massa efetiva da mão

  const PASSO = 1 / 1000;           // 1 ms: a 12 m/s o disco anda 12 mm, não atravessa nada
  const VMAX_DISCO = 12, VMAX_BATE = 6.5;
  const G = 9.81;

  // Colchão de ar: quase nada de atrito seco, um pouco de viscosidade e arrasto.
  const ATRITO_SECO = 0.0035, VISCOSO = 0.11, ARRASTO = 0.013, FREIO_GIRO = 0.25;
  const SOPRO = 0.03;               // empurrãozinho irregular dos furinhos (m/s²)

  // Rebatedor "direto" (gente jogando): chega ao dedo no mesmo quadro, sem atraso nenhum.
  // O deslocamento por passo é limitado só para não pular por cima do disco.
  const SALTO = 0.03, SUAVE = 0.1;

  // No robô, a mão puxa o rebatedor como uma mola criticamente amortecida, com força limitada.
  const OMEGA = 95, AMAX = 420;

  const limita = (v, a, b) => v < a ? a : v > b ? b : v;

  // Batidas fortes dissipam mais energia: o coeficiente cai com a velocidade.
  const restituicao = (base, v) => base - 0.14 * Math.min(1, v / 10);

  function criar() {
    return {
      t: 0,
      disco: { x: W / 2, y: L / 2, vx: 0, vy: 0, giro: 0, ang: 0, ativo: true },
      bate: [L - 0.3, 0.3].map(y => ({ x: W / 2, y, vx: 0, vy: 0, ax: W / 2, ay: y })),
      eventos: [],
    };
  }

  function sacar(e, lado) {
    Object.assign(e.disco, {
      x: W / 2, y: lado === 0 ? L / 2 + 0.28 : L / 2 - 0.28,
      vx: 0, vy: 0, giro: 0, ativo: true,
    });
  }

  // Muda o comprimento da mesa, mantendo tudo no lugar proporcional.
  function comprimento(e, novo) {
    const k = novo / L;
    L = novo;
    e.disco.y *= k;
    for (const b of e.bate) { b.y *= k; b.ay *= k; }
  }

  // Área permitida ao centro do rebatedor: só a própria metade.
  function limites(lado) {
    return {
      x0: BATE.r, x1: W - BATE.r,
      y0: lado === 0 ? L / 2 + BATE.r : BATE.r,
      y1: lado === 0 ? L - BATE.r : L / 2 - BATE.r,
    };
  }

  function moverRebatedor(b, lado, dt, resta) {
    const q = limites(lado);
    const ax = limita(b.ax, q.x0, q.x1), ay = limita(b.ay, q.y0, q.y1);
    if (b.direto) {
      // Divide o caminho até o dedo pelos passos que faltam neste quadro.
      let dx = (ax - b.x) / resta, dy = (ay - b.y) / resta;
      const n = Math.hypot(dx, dy);
      if (n > SALTO) { dx *= SALTO / n; dy *= SALTO / n; }
      b.x += dx; b.y += dy;
      // A velocidade que vale na batida é suavizada e tem teto, para o chute não virar loteria.
      b.vx += (dx / dt - b.vx) * SUAVE; b.vy += (dy / dt - b.vy) * SUAVE;
      const v = Math.hypot(b.vx, b.vy);
      if (v > VMAX_BATE) { b.vx *= VMAX_BATE / v; b.vy *= VMAX_BATE / v; }
      return;
    }
    let fx = OMEGA * OMEGA * (ax - b.x) - 2 * OMEGA * b.vx;
    let fy = OMEGA * OMEGA * (ay - b.y) - 2 * OMEGA * b.vy;
    const f = Math.hypot(fx, fy);
    if (f > AMAX) { fx *= AMAX / f; fy *= AMAX / f; }
    b.vx += fx * dt; b.vy += fy * dt;
    const v = Math.hypot(b.vx, b.vy);
    if (v > VMAX_BATE) { b.vx *= VMAX_BATE / v; b.vy *= VMAX_BATE / v; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    prenderRebatedor(b, q);
  }

  function prenderRebatedor(b, q) {
    if (b.x < q.x0) { b.x = q.x0; if (b.vx < 0) b.vx = 0; }
    if (b.x > q.x1) { b.x = q.x1; if (b.vx > 0) b.vx = 0; }
    if (b.y < q.y0) { b.y = q.y0; if (b.vy < 0) b.vy = 0; }
    if (b.y > q.y1) { b.y = q.y1; if (b.vy > 0) b.vy = 0; }
  }

  // Impulso no ponto de contato. (nx, ny) aponta do obstáculo para o disco.
  // O atrito de Coulomb na tangente troca velocidade por giro, e giro por velocidade.
  function colidir(d, nx, ny, outro, base, mu) {
    const ovx = outro ? outro.vx : 0, ovy = outro ? outro.vy : 0;
    const inv = outro && !outro.direto ? 1 / BATE.m : 0;   // mão firme não recua
    const tx = -ny, ty = nx;
    const rvx = d.vx - ovx, rvy = d.vy - ovy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return 0;
    // O ponto de contato fica em -r·n, e o giro soma -giro·r na tangente.
    const vt = rvx * tx + rvy * ty - d.giro * DISCO.r;
    const e = -vn < 0.05 ? 0 : restituicao(base, -vn);
    const jn = -(1 + e) * vn / (1 / DISCO.m + inv);
    const jt = limita(-vt / (1 / DISCO.m + inv + DISCO.r ** 2 / DISCO.I), -mu * jn, mu * jn);
    d.vx += (jn * nx + jt * tx) / DISCO.m;
    d.vy += (jn * ny + jt * ty) / DISCO.m;
    d.giro -= jt * DISCO.r / DISCO.I;
    if (outro) {
      outro.vx -= (jn * nx + jt * tx) * inv;
      outro.vy -= (jn * ny + jt * ty) * inv;
    }
    return -vn;
  }

  function tabela(e, nx, ny, x, y) {
    const v = colidir(e.disco, nx, ny, null, 0.9, 0.14);
    if (v > 0.08) e.eventos.push({ tipo: 'tabela', v, x, y });
  }

  function paredes(e) {
    const d = e.disco, r = DISCO.r;
    if (d.y < 0 || d.y > L) {       // já dentro da boca: laterais do túnel
      if (d.x < GX0 + r) { d.x = GX0 + r; tabela(e, 1, 0, GX0, d.y); }
      if (d.x > GX1 - r) { d.x = GX1 - r; tabela(e, -1, 0, GX1, d.y); }
      return;
    }
    if (d.x < r) { d.x = r; tabela(e, 1, 0, 0, d.y); }
    if (d.x > W - r) { d.x = W - r; tabela(e, -1, 0, W, d.y); }
    for (const yy of [0, L]) {
      if (Math.abs(d.y - yy) >= r) continue;
      // Ponto mais próximo da parede de fundo: na boca do gol é a quina da trave.
      const px = d.x <= GX0 || d.x >= GX1 ? d.x : (d.x < W / 2 ? GX0 : GX1);
      let nx = d.x - px, ny = d.y - yy, dist = Math.hypot(nx, ny);
      if (dist >= r) continue;
      if (dist < 1e-9) { nx = 0; ny = yy === 0 ? 1 : -1; } else { nx /= dist; ny /= dist; }
      d.x = px + nx * r; d.y = yy + ny * r;
      tabela(e, nx, ny, px, yy);
    }
  }

  function rebatidas(e, lado) {
    const d = e.disco, b = e.bate[lado], R = DISCO.r + BATE.r;
    let nx = d.x - b.x, ny = d.y - b.y;
    const dist = Math.hypot(nx, ny);
    if (dist >= R) return;
    if (dist < 1e-9) { nx = 0; ny = lado === 0 ? -1 : 1; } else { nx /= dist; ny /= dist; }
    d.x = b.x + nx * R; d.y = b.y + ny * R;
    const v = colidir(d, nx, ny, b, 0.88, 0.2);
    if (v > 0.08) e.eventos.push({ tipo: 'rebatedor', lado, v, x: b.x + nx * BATE.r, y: b.y + ny * BATE.r });

    // Disco espremido contra a tabela: quem cede é a mão.
    paredes(e);
    const fx = d.x - b.x, fy = d.y - b.y, f = Math.hypot(fx, fy);
    if (f < R - 1e-9 && f > 1e-9) {
      const ux = fx / f, uy = fy / f;
      b.x = d.x - ux * R; b.y = d.y - uy * R;
      const vn = b.vx * ux + b.vy * uy;
      if (vn > 0) { b.vx -= vn * ux; b.vy -= vn * uy; }
      prenderRebatedor(b, limites(lado));
    }
  }

  function deslizar(e, dt) {
    const d = e.disco;
    const v = Math.hypot(d.vx, d.vy);
    if (v > 1e-6) {
      const a = ATRITO_SECO * G + VISCOSO * v + ARRASTO * v * v;
      const k = Math.max(0, v - a * dt) / v;
      d.vx *= k; d.vy *= k;
    }
    // O ar não sai perfeitamente igual de todos os furos: campo suave, varia no espaço e no tempo.
    d.vx += SOPRO * Math.sin(17 * d.y + 1.3 * e.t) * dt;
    d.vy += SOPRO * Math.sin(19 * d.x - 0.9 * e.t) * dt;
    d.giro *= 1 - FREIO_GIRO * dt;
    d.ang += d.giro * dt;
    d.x += d.vx * dt; d.y += d.vy * dt;
  }

  // Avança exatamente um PASSO. Os eventos (batidas, gol) se acumulam em e.eventos.
  // resta: quantos passos faltam no quadro, contando este.
  function passo(e, resta = 1) {
    const dt = PASSO, d = e.disco;
    e.t += dt;
    moverRebatedor(e.bate[0], 0, dt, resta);
    moverRebatedor(e.bate[1], 1, dt, resta);
    if (!d.ativo) return;
    deslizar(e, dt);
    paredes(e);
    rebatidas(e, 0);
    rebatidas(e, 1);
    const n = Math.hypot(d.vx, d.vy);
    if (n > VMAX_DISCO) { d.vx *= VMAX_DISCO / n; d.vy *= VMAX_DISCO / n; }
    if (d.y < -DISCO.r || d.y > L + DISCO.r) {
      d.ativo = false;
      e.eventos.push({ tipo: 'gol', lado: d.y < 0 ? 0 : 1, v: Math.hypot(d.vx, d.vy), x: d.x, y: d.y });
    }
  }

  const Fisica = { W, get L() { return L; }, GOL, GX0, GX1, DISCO, BATE, PASSO, VMAX_DISCO, VMAX_BATE, criar, comprimento, sacar, passo, limites, limita };
  if (typeof module !== 'undefined' && module.exports) module.exports = Fisica;
  else raiz.Fisica = Fisica;
})(globalThis);
