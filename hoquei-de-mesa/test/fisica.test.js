const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../fisica.js');
const { Robo } = require('../robo.js');

const longe = e => { e.bate[0].ax = e.bate[1].ax = 0; };
const rodar = (e, s, cada) => { for (let i = 0; i < s / F.PASSO; i++) { F.passo(e); cada?.(e); } };
const energia = d => 0.5 * F.DISCO.m * (d.vx ** 2 + d.vy ** 2) + 0.5 * F.DISCO.I * d.giro ** 2;

test('o colchão de ar quase não freia o disco', () => {
  const e = F.criar(); longe(e);
  Object.assign(e.disco, { x: 0.5, y: 0.4, vy: 1 });
  rodar(e, 1);
  assert.ok(e.disco.vy > 0.8 && e.disco.vy < 1, `vy=${e.disco.vy}`);
});

test('tabela: perde energia, nunca ganha, mesmo com giro', () => {
  for (const giro of [0, 80, -80]) {
    const e = F.criar(); longe(e);
    Object.assign(e.disco, { x: 0.8, y: 1, vx: 4, vy: 2, giro });
    const antes = energia(e.disco);
    rodar(e, 0.08);
    assert.ok(e.disco.vx < 0);
    assert.ok(energia(e.disco) < antes);
  }
});

test('o atrito na tabela põe giro no disco, e o giro muda o ângulo de saída', () => {
  const sai = giro => {
    const e = F.criar(); longe(e);
    Object.assign(e.disco, { x: 0.8, y: 1, vx: 4, vy: 0, giro });
    rodar(e, 0.08);
    return e.disco;
  };
  assert.ok(Math.abs(sai(0).vy) < 0.02);
  // Girando em sentidos opostos, sai para lados opostos.
  assert.ok(sai(100).vy * sai(-100).vy < 0);
  const e = F.criar(); longe(e);
  Object.assign(e.disco, { x: 0.8, y: 1, vx: 3, vy: 3 });
  rodar(e, 0.1);
  assert.ok(Math.abs(e.disco.giro) > 5);
});

test('rebatida conserva o momento linear do par disco + rebatedor', () => {
  const e = F.criar(), b = e.bate[0];
  // Sobreposição mínima, para a colisão acontecer no primeiro passo.
  Object.assign(b, { x: 0.5, y: 1.5, vx: 0, vy: -3, ax: 0.5, ay: 1.5 });
  Object.assign(e.disco, { x: 0.5, y: 1.5 - F.DISCO.r - F.BATE.r - 0.001 });
  F.passo(e);
  assert.ok(e.disco.vy < -3, 'o disco sai mais rápido que o rebatedor');
  const p = F.DISCO.m * e.disco.vy + F.BATE.m * b.vy;
  // A mão também faz força durante o passo (até AMAX·m·dt), daí a folga.
  assert.ok(Math.abs(p + 3 * F.BATE.m) < 420 * F.BATE.m * F.PASSO + 0.01);
});

test('disco na velocidade máxima não atravessa tabela nem rebatedor', () => {
  for (let i = 0; i < 300; i++) {
    const e = F.criar(), a = Math.random() * Math.PI * 2;
    Object.assign(e.disco, { x: 0.5, y: 1, vx: 12 * Math.cos(a), vy: 12 * Math.sin(a) });
    rodar(e, 1, ({ disco: d }) => {
      if (!d.ativo) return;
      assert.ok(d.x >= F.DISCO.r - 1e-6 && d.x <= F.W - F.DISCO.r + 1e-6);
      const naBoca = d.x > F.GX0 && d.x < F.GX1;
      assert.ok(naBoca || (d.y >= F.DISCO.r - 1e-6 && d.y <= F.L - F.DISCO.r + 1e-6), `${d.x} ${d.y}`);
    });
  }
});

test('espremer o disco no canto não explode nem o expulsa da mesa', () => {
  const e = F.criar();
  Object.assign(e.disco, { x: 0.1, y: 1.9 });
  Object.assign(e.bate[0], { ax: 0, ay: 2 });
  rodar(e, 2, ({ disco: d, bate: [b] }) => {
    if (d.x > F.GX0) return;             // escorregou pelo fundo até a boca do gol
    assert.ok(d.x > 0.061 && d.y < 1.939 && Number.isFinite(d.x + d.y + b.x + b.y));
    assert.ok(Math.hypot(d.vx, d.vy) <= F.VMAX_DISCO + 1e-9);
  });
});

test('chute reto no gol vale ponto para quem chutou', () => {
  const e = F.criar(); longe(e);
  rodar(e, 0.5);
  Object.assign(e.disco, { x: 0.5, y: 1, vx: 0, vy: -4, giro: 0 });
  rodar(e, 1);
  const gol = e.eventos.find(v => v.tipo === 'gol');
  assert.equal(gol?.lado, 0);
});

test('o rebatedor de quem joga chega ao dedo no mesmo quadro', () => {
  const e = F.criar(), b = e.bate[0];
  b.direto = true; b.ax = 0.7; b.ay = 1.5;
  for (let n = 16; n; n--) F.passo(e, n);
  assert.ok(Math.hypot(b.x - 0.7, b.y - 1.5) < 1e-9);
});

test('dedo pulando pela mesa não faz o disco escapar nem ficar dentro do rebatedor', () => {
  const e = F.criar();
  e.bate.forEach(b => { b.direto = true; });
  F.sacar(e, 0);
  for (let q = 0; q < 20000; q++) {
    if (q % 5 === 0) for (const b of e.bate) { b.ax = Math.random(); b.ay = Math.random() * 2; }
    for (let n = 16; n; n--) {
      F.passo(e, n);
      const d = e.disco;
      if (!d.ativo) { F.sacar(e, q % 2); break; }
      assert.ok(Number.isFinite(d.x + d.y) && d.x > 0.061 && d.x < 0.939 && d.y > -0.07 && d.y < 2.07);
    }
    e.eventos.length = 0;
  }
});

function partida(n0, n1, segundos) {
  const e = F.criar(), r = [new Robo(0, n0), new Robo(1, n1)], gols = [0, 0];
  let preso = 0, maior = 0;
  F.sacar(e, 0);
  for (let i = 0; i < segundos * 1000; i++) {
    if (i % 16 === 0) r.forEach(k => k.mover(e, 0.016));
    F.passo(e);
    // Tempo seguido na mesma metade = disco encalhado.
    const metade = e.disco.y > 1;
    preso = metade === partida.m ? preso + 1 : 0; partida.m = metade;
    maior = Math.max(maior, preso);
    const g = e.eventos.find(v => v.tipo === 'gol');
    if (g) { gols[g.lado]++; F.sacar(e, 1 - g.lado); }
    e.eventos.length = 0;
  }
  return { gols, encalhe: maior / 1000 };
}

test('robôs jogam 10 minutos sem encalhar, e o difícil vence o fácil', () => {
  const a = partida('medio', 'medio', 600), b = partida('dificil', 'facil', 600);
  console.log('médio x médio', a, '| difícil x fácil', b);
  assert.ok(a.gols[0] + a.gols[1] > 5);
  assert.ok(b.gols[0] > b.gols[1] * 1.5);
  assert.ok(a.encalhe < 15 && b.encalhe < 15);
});
