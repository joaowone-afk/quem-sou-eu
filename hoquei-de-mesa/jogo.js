{
  'use strict';
  const { W, L, GX0, GX1, DISCO, BATE, PASSO, limita } = Fisica;
  const $ = id => document.getElementById(id);
  const tela = $('mesa'), ctx = tela.getContext('2d');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COR = { tinta: '#14323a', fundo: '#0b8f98', raio: '#13a0a8', amarelo: '#ffc629', ocre: '#e29f06', gelo: '#f7fcfd' };
  const TIME = [
    { base: '#1d4fd8', claro: '#6f97ff', escuro: '#12338f' },
    { base: '#e3215f', claro: '#ff7ba3', escuro: '#960f3b' },
  ];
  const MOLDURA = 0.085, CALHA = 0.06;

  // ---------- Estado ----------
  let e = Fisica.criar();
  let robos = [];
  // fase: demo (menu, robôs jogando) | jogo | gol (esperando o saque) | fim
  let fase = 'demo', pausado = false, gols = [0, 0], espera = 0, sacador = 0;
  let cfg = { modo: 'pc', nivel: 'medio', meta: 7, som: true };
  let ondas = [], rastro = [], tremor = 0, festa = 0, caindo = null;
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('hoquei-de-mesa') || '{}')); } catch {}
  const salvar = () => { try { localStorage.setItem('hoquei-de-mesa', JSON.stringify(cfg)); } catch {} };

  // ---------- Tela: em pé no celular, deitada no computador ----------
  let dpr = 1, lar = 0, alt = 0, s = 1, ox = 0, oy = 0, deitada = false, estatica;

  const praTela = (x, y) => deitada ? [ox + (L - y) * s, oy + x * s] : [ox + x * s, oy + y * s];
  const praMesa = (sx, sy) => deitada ? [(sy - oy) / s, L - (sx - ox) / s] : [(sx - ox) / s, (sy - oy) / s];
  // Vetor da tela (direita, baixo) para a mesa
  const dirMesa = (dx, dy) => deitada ? [dy, -dx] : [dx, dy];
  const usarMesa = c => deitada
    ? c.setTransform(0, s * dpr, -s * dpr, 0, (ox + L * s) * dpr, oy * dpr)
    : c.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);

  function medir() {
    dpr = Math.min(2, devicePixelRatio || 1);
    lar = innerWidth; alt = innerHeight;
    tela.width = Math.round(lar * dpr); tela.height = Math.round(alt * dpr);
    deitada = lar > alt;
    const topo = 60 + (parseFloat(getComputedStyle($('placar')).top) || 6) - 6, pe = 10;
    const cx = (deitada ? L : W) + 2 * MOLDURA, cy = (deitada ? W : L) + 2 * MOLDURA;
    s = Math.min((lar - 12) / cx, (alt - topo - pe) / cy);
    ox = (lar - (cx - 2 * MOLDURA) * s) / 2;
    oy = topo + (alt - topo - pe - cy * s) / 2 + MOLDURA * s;
    desenharEstatica();
  }

  const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); };

  // ---------- Parte fixa: fundo, moldura, superfície ----------
  function desenharEstatica() {
    estatica = document.createElement('canvas');
    estatica.width = tela.width; estatica.height = tela.height;
    const c = estatica.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = COR.fundo; c.fillRect(0, 0, lar, alt);
    // Raios de lona de circo
    c.fillStyle = COR.raio;
    const mx = lar / 2, my = alt / 2, R = lar + alt;
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7;
      c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + R * Math.cos(a), my + R * Math.sin(a));
      c.lineTo(mx + R * Math.cos(a + Math.PI / 14), my + R * Math.sin(a + Math.PI / 14)); c.fill();
    }

    usarMesa(c);
    const M = MOLDURA, [hx, hy] = dirMesa(0, 1);
    c.fillStyle = '#0a3c4455'; c.beginPath(); c.roundRect(-M + hx * .035, -M + hy * .035, W + 2 * M, L + 2 * M, .09); c.fill();
    c.fillStyle = COR.ocre; c.beginPath(); c.roundRect(-M + hx * .014, -M + hy * .014, W + 2 * M, L + 2 * M, .09); c.fill();
    c.fillStyle = COR.amarelo; c.beginPath(); c.roundRect(-M, -M, W + 2 * M, L + 2 * M, .09); c.fill();

    // Bocas dos gols
    for (const [y, t] of [[-CALHA, 1], [L, 0]]) {
      c.fillStyle = TIME[t].escuro; c.beginPath(); c.roundRect(GX0 - .018, y - (t ? .014 : 0), GX1 - GX0 + .036, CALHA + .014, .016); c.fill();
      c.fillStyle = '#0c1d22'; c.fillRect(GX0, y, GX1 - GX0, CALHA);
    }

    // Superfície
    c.save();
    c.beginPath(); c.rect(0, 0, W, L); c.clip();
    c.fillStyle = COR.gelo; c.fillRect(0, 0, W, L);
    c.fillStyle = '#1d4fd80f'; c.fillRect(0, L / 2, W, L / 2);
    c.fillStyle = '#e3215f0f'; c.fillRect(0, 0, W, L / 2);
    c.lineWidth = .012;
    for (const [y, t] of [[0, 1], [L, 0]]) {
      c.strokeStyle = TIME[t].base;
      circ(c, W / 2, y, .27); c.stroke();
      const q = t ? .5 : L - .5;
      c.beginPath(); c.moveTo(0, q); c.lineTo(W, q); c.stroke();
    }
    c.strokeStyle = COR.tinta;
    c.beginPath(); c.moveTo(0, L / 2); c.lineTo(W, L / 2); c.stroke();
    c.fillStyle = COR.gelo; circ(c, W / 2, L / 2, .15); c.fill(); c.stroke();
    // Estrela no centro
    c.fillStyle = COR.amarelo; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - (deitada ? Math.PI : Math.PI / 2), r = i % 2 ? .045 : .105;
      c.lineTo(W / 2 + r * Math.cos(a), L / 2 + r * Math.sin(a));
    }
    c.fill();
    // Furinhos de ar
    c.fillStyle = '#14323a38';
    for (let x = .05; x < W; x += .05) for (let y = .05; y < L - .01; y += .05) { circ(c, x, y, .0032); c.fill(); }
    // Sombra da tabela na borda do lado da luz (em cima, na tela)
    c.fillStyle = '#14323a26';
    if (deitada) c.fillRect(0, 0, .016, L); else c.fillRect(0, 0, W, .016);
    c.restore();
    // Trilho de metal, aberto nos gols
    c.strokeStyle = '#8fa6ad'; c.lineWidth = .014; c.lineCap = 'round';
    const k = .007;
    for (const y of [-k, L + k]) for (const [a, b] of [[-k, GX0], [GX1, W + k]]) { c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke(); }
    for (const x of [-k, W + k]) { c.beginPath(); c.moveTo(x, -k); c.lineTo(x, L + k); c.stroke(); }
  }

  const lampadas = [];
  {
    const m = MOLDURA * .56, passo = .105;
    const nx = Math.round(W / passo), ny = Math.round(L / passo);
    const gol = x => x > GX0 - .06 && x < GX1 + .06;
    for (let i = 0; i <= nx; i++) lampadas.push([i * W / nx, -m]);
    for (let i = 0; i <= ny; i++) lampadas.push([W + m, i * L / ny]);
    for (let i = nx; i >= 0; i--) lampadas.push([i * W / nx, L + m]);
    for (let i = ny; i >= 0; i--) lampadas.push([-m, i * L / ny]);
    for (let i = lampadas.length; i--;) { const [x, y] = lampadas[i]; if ((y < 0 || y > L) && gol(x)) lampadas.splice(i, 1); }
  }

  function desenharDisco(x, y, ang, k = 1) {
    const r = DISCO.r * k, [hx, hy] = dirMesa(.25, 1);
    ctx.fillStyle = '#14323a40'; circ(ctx, x + hx * .011, y + hy * .011, r); ctx.fill();
    ctx.fillStyle = '#0d2127'; circ(ctx, x + hx * .004, y + hy * .004, r); ctx.fill();
    ctx.fillStyle = '#21434d'; circ(ctx, x, y, r); ctx.fill();
    // Marcas que giram junto, para dar para ver o efeito
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = COR.amarelo;
    for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.arc(0, 0, r * .8, -.38, .38); ctx.arc(0, 0, r * .52, .38, -.38, true); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#0d2127'; circ(ctx, x, y, r * .3); ctx.fill();
  }

  function desenharRebatedor(b, t) {
    const { x, y } = b, r = BATE.r, [hx, hy] = dirMesa(.25, 1);
    const luz = (q, a, z) => {
      const g = ctx.createLinearGradient(x - hx * q, y - hy * q, x + hx * q, y + hy * q);
      g.addColorStop(0, a); g.addColorStop(1, z); return g;
    };
    ctx.fillStyle = '#14323a40'; circ(ctx, x + hx * .02, y + hy * .02, r); ctx.fill();
    ctx.fillStyle = t.escuro; circ(ctx, x + hx * .007, y + hy * .007, r); ctx.fill();
    ctx.fillStyle = luz(r, t.claro, t.base); circ(ctx, x, y, r); ctx.fill();
    ctx.fillStyle = luz(r * .8, t.escuro, t.base); circ(ctx, x, y, r * .8); ctx.fill();
    // Pino onde a mão segura
    ctx.fillStyle = '#00000038'; circ(ctx, x + hx * .01, y + hy * .01, r * .47); ctx.fill();
    ctx.fillStyle = t.escuro; circ(ctx, x, y, r * .46); ctx.fill();
    ctx.fillStyle = luz(r * .46, t.claro, t.base); circ(ctx, x - hx * .006, y - hy * .006, r * .43); ctx.fill();
    ctx.fillStyle = '#ffffff90'; circ(ctx, x - hx * .016 - hy * .004, y - hy * .016 + hx * .004, r * .11); ctx.fill();
  }

  // Gols grandes na própria mesa; a dois, no celular em pé, o de cima fica virado para quem joga lá.
  function desenharNumeros() {
    if (fase === 'demo') return;
    for (const t of [0, 1]) {
      const [sx, sy] = praTela(W / 2, t ? L * .33 : L * .67);
      ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
      if (t && !deitada && cfg.modo === 'dois') ctx.rotate(Math.PI);
      ctx.font = `${.26 * s}px "Titan One", system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = TIME[t].base + '2b';
      ctx.fillText(gols[t], 0, 0);
    }
  }

  function desenhar(agora) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(estatica, 0, 0);
    desenharNumeros();
    usarMesa(ctx);
    if (tremor > .0003 && !calmo) ctx.translate((Math.random() - .5) * tremor, (Math.random() - .5) * tremor);

    const fila = calmo ? 0 : Math.floor(agora / (festa > 0 ? 90 : 420));
    lampadas.forEach(([x, y], i) => {
      const acesa = (i + fila) % 3 !== 0;
      if (acesa) { ctx.fillStyle = '#fff3b8'; circ(ctx, x, y, .018); ctx.fill(); }
      ctx.fillStyle = acesa ? '#fffef4' : '#c98a00'; circ(ctx, x, y, .0115); ctx.fill();
    });

    const d = e.disco;
    if (rastro.length > 1) {
      ctx.lineCap = 'round';
      for (let i = 1; i < rastro.length; i++) {
        const a = rastro[i - 1], b = rastro[i], k = i / rastro.length;
        ctx.strokeStyle = `rgba(11,143,152,${.35 * k * limita((b.v - 1.5) / 4, 0, 1)})`;
        ctx.lineWidth = DISCO.r * 1.8 * k;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    if (caindo) {
      ctx.save(); ctx.beginPath(); ctx.rect(GX0, -CALHA, GX1 - GX0, L + 2 * CALHA); ctx.clip();
      ctx.globalAlpha = 1 - caindo.t;
      desenharDisco(caindo.x, caindo.y, d.ang, 1 - .35 * caindo.t);
      ctx.restore();
    } else if (d.ativo) desenharDisco(d.x, d.y, d.ang);

    desenharRebatedor(e.bate[0], TIME[0]);
    desenharRebatedor(e.bate[1], TIME[1]);

    for (const o of ondas) {
      ctx.strokeStyle = o.cor; ctx.globalAlpha = 1 - o.t; ctx.lineWidth = .009 * (1 - o.t);
      for (let i = 0; i < 6; i++) {
        const a = o.a + i * Math.PI / 3, r0 = .015 + o.f * .07 * o.t, r1 = r0 + .008 + o.f * .025;
        ctx.beginPath(); ctx.moveTo(o.x + r0 * Math.cos(a), o.y + r0 * Math.sin(a)); ctx.lineTo(o.x + r1 * Math.cos(a), o.y + r1 * Math.sin(a)); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Regras ----------
  const feliz = lado => cfg.modo === 'dois' || lado === 0;
  const aviso = (txt, lado) => {
    const el = $('aviso');
    el.classList.remove('on'); el.textContent = txt;
    if (!txt) return;
    el.style.setProperty('--cor', lado === undefined ? COR.tinta : TIME[lado].base);
    void el.offsetWidth; el.classList.add('on');
  };
  const placar = () => { $('gols0').textContent = gols[0]; $('gols1').textContent = gols[1]; };

  function marcou(ev) {
    caindo = { x: ev.x, y: ev.y, dir: Math.sign(ev.y - 1), t: 0 };
    sacador = 1 - ev.lado;                       // quem levou o gol saca
    festa = 1.4; tremor = .02;
    if (fase === 'demo') { espera = 1.2; return; }
    gols[ev.lado]++; placar();
    Som.gol(feliz(ev.lado));
    navigator.vibrate?.(80);
    espera = 1.4; fase = 'gol';
    if (gols[ev.lado] >= cfg.meta) { fase = 'fim'; Som.fim(feliz(ev.lado)); }
    aviso('Gol!', ev.lado);
  }

  function sacar() {
    Fisica.sacar(e, sacador);
    caindo = null; rastro = []; aviso('');
    if (fase === 'gol') fase = 'jogo';
  }

  function comecar() {
    e = Fisica.criar(); gols = [0, 0]; placar(); ondas = [];
    robos = cfg.modo === 'pc' ? [new Robo(1, cfg.nivel)] : [];
    $('nome0').textContent = cfg.modo === 'pc' ? 'Você' : 'Azul';
    $('nome1').textContent = cfg.modo === 'pc' ? 'Computador' : 'Rosa';
    sacador = cfg.modo === 'pc' ? 0 : Math.random() < .5 ? 0 : 1;
    fase = 'gol'; espera = .9; e.disco.ativo = false; caindo = null; rastro = []; festa = 0;
    dedos.clear(); teclas.clear(); pausado = false;
    $('menu').hidden = true; $('placar').hidden = false;
    document.activeElement?.blur();
    aviso('Valendo!'); Som.ventilador(true);
  }

  function demo() {
    fase = 'demo'; pausado = false;
    e = Fisica.criar(); robos = [new Robo(0, 'medio'), new Robo(1, 'medio')];
    caindo = null; rastro = []; festa = 0;
    Fisica.sacar(e, 0);
    abrirPainel('Hóquei de mesa', '', 'Jogar', true);
    $('placar').hidden = true;
  }

  function abrirPainel(titulo, resultado, botao, opcoes) {
    $('titulo').textContent = titulo;
    $('resultado').textContent = resultado; $('resultado').hidden = !resultado;
    $('jogar').textContent = botao;
    $('opcoes').hidden = !opcoes; $('sair').hidden = opcoes;
    $('menu').hidden = false;
    Som.ventilador(false); aviso('');
    ajuda();
  }

  function pausar(v) {
    if (fase === 'demo' || (fase === 'fim' && espera <= 0)) return;
    pausado = v;
    if (v) abrirPainel('Pausa', `${gols[0]} a ${gols[1]}`, 'Continuar', false);
    else { $('menu').hidden = true; Som.ventilador(true); document.activeElement?.blur(); }
  }

  function terminar() {
    const g = gols[0] > gols[1] ? 0 : 1;
    const t = cfg.modo === 'dois' ? (g ? 'Rosa venceu!' : 'Azul venceu!') : g ? 'O computador venceu' : 'Você venceu!';
    abrirPainel(t, `${Math.max(...gols)} a ${Math.min(...gols)}`, 'Jogar de novo', false);
  }

  function ajuda() {
    const toque = matchMedia('(pointer: coarse)').matches, dois = cfg.modo === 'dois';
    $('ajuda').textContent = toque
      ? (dois ? 'Cada um arrasta o dedo na sua metade da mesa.' : 'Arraste o dedo na metade azul. Puxe e solte a mão com força para chutar.')
      : (dois ? 'Azul: mouse ou W A S D. Rosa: setas do teclado. P pausa.' : 'Mova o mouse, ou use as setas. Quanto mais rápida a mão, mais forte o chute. P pausa.');
  }

  // ---------- Controles ----------
  const dedos = new Map(), teclas = new Set();

  function mirar(lado, ev) {
    let [x, y] = praMesa(ev.clientX, ev.clientY);
    // No toque o rebatedor vai um pouco à frente do dedo, para não ficar escondido.
    if (ev.pointerType === 'touch') y += lado === 0 ? -.05 : .05;
    e.bate[lado].ax = x; e.bate[lado].ay = y;
  }
  const jogando = () => fase !== 'demo' && !pausado;

  tela.addEventListener('pointerdown', ev => {
    Som.iniciar();
    if (!jogando()) return;
    ev.preventDefault();
    let lado = 0;
    if (cfg.modo === 'dois' && ev.pointerType !== 'mouse') lado = praMesa(ev.clientX, ev.clientY)[1] < L / 2 ? 1 : 0;
    if ([...dedos.values()].includes(lado)) return;   // um dedo por rebatedor
    dedos.set(ev.pointerId, lado);
    try { tela.setPointerCapture(ev.pointerId); } catch {}
    mirar(lado, ev);
  });
  tela.addEventListener('pointermove', ev => {
    if (!jogando()) return;
    const lado = ev.pointerType === 'mouse' ? 0 : dedos.get(ev.pointerId);
    if (lado !== undefined) mirar(lado, ev);
  });
  for (const t of ['pointerup', 'pointercancel']) tela.addEventListener(t, ev => dedos.delete(ev.pointerId));
  tela.addEventListener('contextmenu', ev => ev.preventDefault());

  const WASD = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
  const SETAS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  addEventListener('keydown', ev => {
    if ((ev.code === 'KeyP' || ev.code === 'Escape') && !ev.repeat) return pausar(!pausado);
    if (!jogando() || !(WASD[ev.code] || SETAS[ev.code])) return;
    ev.preventDefault(); teclas.add(ev.code);
  });
  addEventListener('keyup', ev => teclas.delete(ev.code));

  const velTecla = [[0, 0], [0, 0]];
  function teclado(dt) {
    for (const lado of [0, 1]) {
      if (lado && cfg.modo === 'pc') continue;
      const mapas = cfg.modo === 'pc' ? [WASD, SETAS] : [lado ? SETAS : WASD];
      let dx = 0, dy = 0;
      for (const m of mapas) for (const k in m) if (teclas.has(k)) { dx += m[k][0]; dy += m[k][1]; }
      const v = velTecla[lado], n = Math.hypot(dx, dy) || 1, [mx, my] = dirMesa(dx / n, dy / n);
      if (!dx && !dy) { v[0] = v[1] = 0; continue; }
      // A mão acelera: um toque curto ajusta, segurar chuta forte.
      const k = Math.min(1, dt * 11);
      v[0] += (mx * 3.2 - v[0]) * k; v[1] += (my * 3.2 - v[1]) * k;
      const b = e.bate[lado], q = Fisica.limites(lado);
      b.ax = limita(b.ax + v[0] * dt, q.x0, q.x1); b.ay = limita(b.ay + v[1] * dt, q.y0, q.y1);
    }
  }

  // ---------- Laço principal ----------
  let antes = 0, sobra = 0;
  function quadro(agora) {
    requestAnimationFrame(quadro);
    const dt = Math.min(.05, (agora - antes) / 1000 || 0); antes = agora;
    if (!pausado && !(fase === 'fim' && espera <= 0)) avancar(dt);
    desenhar(agora);
  }

  function avancar(dt) {
    if (fase !== 'demo') teclado(dt);
    robos.forEach(r => r.mover(e, dt));
    // A física anda sempre em passos de 1 ms, seja a tela de 60 ou 120 Hz.
    for (sobra += dt; sobra >= PASSO; sobra -= PASSO) Fisica.passo(e);

    const d = e.disco;
    for (const ev of e.eventos.splice(0)) {
      if (ev.tipo === 'gol') { marcou(ev); continue; }
      if (ev.v < .25) continue;
      if (ondas.length < 24 && ev.v > .8) ondas.push({ x: ev.x, y: ev.y, t: 0, f: Math.min(1.6, ev.v / 4), a: Math.random(), cor: ev.tipo === 'rebatedor' ? TIME[ev.lado].base : COR.tinta });
      if (ev.v > 4) tremor = Math.max(tremor, ev.v * .0011);
      if (fase === 'demo') continue;
      Som.batida(ev.tipo, ev.v);
      if (ev.tipo === 'rebatedor' && ev.v > 1.5 && dedos.size) navigator.vibrate?.(8);
    }
    if (d.ativo) { rastro.push({ x: d.x, y: d.y, v: Math.hypot(d.vx, d.vy) }); if (rastro.length > 9) rastro.shift(); } else rastro = [];
    if (caindo) { caindo.t = Math.min(1, caindo.t + dt * 5); caindo.y += caindo.dir * dt * .12; }
    ondas = ondas.filter(o => (o.t += dt * 4.5) < 1);
    tremor *= Math.exp(-12 * dt); festa -= dt;
    if (espera > 0 && (espera -= dt) <= 0) fase === 'fim' ? terminar() : sacar();
  }

  // ---------- Painel ----------
  const form = $('painel');
  for (const k of ['modo', 'nivel', 'meta']) {
    const r = [...form.elements[k]].find(i => i.value === String(cfg[k]));
    if (r) r.checked = true;
  }
  const ler = () => {
    cfg.modo = form.elements.modo.value; cfg.nivel = form.elements.nivel.value; cfg.meta = +form.elements.meta.value;
    $('campoNivel').hidden = cfg.modo === 'dois'; ajuda();
  };
  form.addEventListener('change', () => { ler(); salvar(); });
  form.addEventListener('submit', ev => {
    ev.preventDefault(); Som.iniciar();
    pausado ? pausar(false) : comecar();
  });
  $('sair').addEventListener('click', demo);
  $('btPausa').addEventListener('click', () => pausar(!pausado));
  const som = () => { Som.ligar(cfg.som); $('btSom').setAttribute('aria-pressed', cfg.som); };
  $('btSom').addEventListener('click', () => { cfg.som = !cfg.som; som(); salvar(); $('btSom').blur(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(true); });
  addEventListener('blur', () => teclas.clear());

  addEventListener('resize', medir);
  ler(); som(); demo(); medir();
  // As medidas do placar só valem com ele visível; a fonte chega depois.
  document.fonts?.ready.then(medir);
  requestAnimationFrame(quadro);
}
