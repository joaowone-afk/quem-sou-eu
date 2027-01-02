// Adversário do computador. Joga pelas mesmas regras de quem está do outro lado:
// só escolhe para onde a mão vai, com atraso de reação, velocidade e pontaria limitadas.
(function (raiz) {
  'use strict';
  const F = typeof module !== 'undefined' && module.exports ? require('./fisica.js') : raiz.Fisica;
  const { W, DISCO, BATE, limita } = F;
  const R = DISCO.r + BATE.r;

  const NIVEIS = {
    facil:   { atraso: 0.24, mao: 1.3, golpe: 1.6, erro: 0.16, defesa: 0.16, ataca: 0.9 },
    medio:   { atraso: 0.14, mao: 2.4, golpe: 2.9, erro: 0.08, defesa: 0.13, ataca: 1.8 },
    dificil: { atraso: 0.07, mao: 4.2, golpe: 4.8, erro: 0.03, defesa: 0.085, ataca: 3.2 },
  };

  // Dobra x de volta para dentro da mesa, como reflexões nas tabelas.
  function refletir(x) {
    const a = DISCO.r, c = W - 2 * a;
    let u = (x - a) % (2 * c);
    if (u < 0) u += 2 * c;
    return a + (u > c ? 2 * c - u : u);
  }

  class Robo {
    constructor(lado, nivel) {
      this.lado = lado;
      this.n = NIVEIS[nivel];
      this.visto = [];
      this.mira = W / 2;
      this.parado = 0;
      this.golpeando = 0;
      this.desvio = 0;
      this.batendo = 0;
      this.vx = 0;
    }

    // Tudo é pensado como se o robô defendesse y = 0; o lado 0 é espelhado.
    mover(e, dt) {
      const vira = this.lado === 0, n = this.n, b = e.bate[this.lado], d = e.disco;
      const px = x => vira ? W - x : x, py = y => vira ? F.L - y : y, s = vira ? -1 : 1;
      const m = { x: px(b.x), y: py(b.y) };
      if (this.hx === undefined) { this.hx = m.x; this.hy = m.y; }

      this.visto.push({ t: e.t, x: px(d.x), y: py(d.y), vx: d.vx * s, vy: d.vy * s });
      while (this.visto.length > 1 && this.visto[1].t <= e.t - n.atraso) this.visto.shift();
      const o = this.visto[0], at = e.t - o.t;
      const p = { x: refletir(o.x + o.vx * at), y: Math.max(DISCO.r, o.y + o.vy * at), vx: o.vx, vy: o.vy };
      const v = Math.hypot(p.vx, p.vy);

      let x, y, vel = n.mao;
      if (p.vy > 0) this.longe = true;
      const meu = p.y < F.L / 2 + DISCO.r;
      this.parado = d.ativo && meu ? this.parado + dt : 0;
      this.golpeando = Math.max(0, this.golpeando - dt);

      if (!d.ativo) {
        x = W / 2; y = 0.28;
      } else if (p.vy < -0.3 && (!meu || v > n.ataca) && p.y > 0.16) {
        // Vem chute: cobre o ponto em que o disco cruza a linha de defesa.
        // A cada chute ou tabela ele reavalia o ponto, e pode errar.
        if (Math.abs(p.vx - this.vx) > 0.3 || this.longe) this.desvio = (Math.random() + Math.random() - 1) * 2 * n.defesa;
        this.vx = p.vx; this.longe = false;
        y = 0.17;
        const tt = Math.max(0, (p.y - y) / -p.vy);
        x = limita(refletir(p.x + p.vx * tt) + this.desvio, 0.3, 0.7);
      } else if (meu) {
        // Disco ao alcance: vai para trás dele e bate na direção do gol (ou de uma tabela).
        if (this.golpeando === 0) {
          this.golpeando = 0.9;
          const sorte = Math.random();
          const alvo = W / 2 + (Math.random() - 0.5) * 0.2;
          this.mira = (sorte < 0.55 ? alvo : sorte < 0.78 ? -alvo : 2 * W - alvo) + (Math.random() - 0.5) * 4 * n.erro;
        }
        const fx = p.x + p.vx * 0.06, fy = p.y + p.vy * 0.06;
        const dx = this.mira - fx, dy = F.L - fy, q = Math.hypot(dx, dy);
        // Ponto de onde bater, atrás do disco, sem sair da mesa.
        const ax = limita(fx - dx / q * (R + 0.04), BATE.r, W - BATE.r);
        const ay = Math.max(BATE.r, fy - dy / q * (R + 0.04));
        const cx = fx - m.x, cy = fy - m.y, c = Math.hypot(cx, cy) || 1;
        this.batendo = Math.max(0, this.batendo - dt);
        if (this.parado > 4 && fy >= 0.24) {
          x = fx; y = fy; vel = n.golpe;       // enrolou demais: vai direto no disco
        } else if (fy < 0.24) {
          // Encostado no fundo não dá para passar por trás: dá um toque e sai da frente.
          const ciclo = e.t % 0.9, canto = fx < W / 2 ? 1 : -1;
          if (ciclo < 0.3) { x = fx + canto * 0.05; y = fy; vel = n.golpe * 0.7; }
          else { x = limita(fx + canto * 0.38, 0.3, 0.7); y = 0.3; }
        } else if (this.batendo > 0 || (Math.hypot(m.x - ax, m.y - ay) < 0.03 && cy > 0.3 * c)) {
          if (!this.batendo) this.batendo = 0.18;
          x = fx + cx / c * 0.12; y = fy + cy / c * 0.12; vel = n.golpe;
        } else {
          x = ax; y = ay;
          // Se está na frente do disco, contorna (pelo lado com espaço) para não fazer gol contra.
          if (m.y > fy - R * 0.5 && Math.abs(cx) < R + 0.02) {
            const lado = Math.abs(fx - W / 2) > 0.2 ? Math.sign(W / 2 - fx) : m.x >= fx ? 1 : -1;
            x = fx + lado * (R + 0.05);
            if (Math.abs(cx) < R) y = Math.max(m.y, fy);
          }
        }
      } else {
        x = W / 2 + (p.x - W / 2) * 0.45; y = 0.24;
      }

      const ex = x - this.hx, ey = y - this.hy, c = Math.hypot(ex, ey), anda = vel * dt;
      const k = c > anda ? anda / c : 1;
      this.hx = limita(this.hx + ex * k, BATE.r, W - BATE.r);
      this.hy = limita(this.hy + ey * k, BATE.r, F.L / 2 - BATE.r);
      b.ax = px(this.hx); b.ay = py(this.hy);
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { Robo, NIVEIS };
  else raiz.Robo = Robo;
})(globalThis);
