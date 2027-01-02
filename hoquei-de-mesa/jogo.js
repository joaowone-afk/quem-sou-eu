{
  'use strict';
  const { W, GX0, GX1, DISCO, BATE, PASSO, limita } = Fisica;
  const $ = id => document.getElementById(id);
  const campo = $('campo'), mesa = $('mesa');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COR = { tinta: '#14323a', fundo: '#0b8f98', amarelo: '#ffc629', gelo: '#f7fcfd' };
  const TIME = [
    { base: '#1d4fd8', claro: '#6f97ff', escuro: '#12338f' },
    { base: '#e3215f', claro: '#ff7ba3', escuro: '#960f3b' },
  ];
  const MOLDURA = 0.045;

  // ---------- Estado ----------
  let e = Fisica.criar();
  let robos = [];
  // fase: demo (menu, robôs jogando) | jogo | gol (esperando o saque) | fim
  let fase = 'demo', pausado = false, gols = [0, 0], espera = 0, sacador = 0;
  let cfg = { modo: 'pc', nivel: 'medio', meta: 7, som: true };
  let caindo = null;
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('hoquei-de-mesa') || '{}')); } catch {}
  const salvar = () => { try { localStorage.setItem('hoquei-de-mesa', JSON.stringify(cfg)); } catch {} };

  // ---------- Tela ----------
  // A mesa toma a tela inteira: o comprimento dela acompanha o formato do aparelho.
  // Em pé quando a tela é alta, deitada quando é larga.
  let dpr = 1, s = 1, ox = 0, oy = 0, deitada = false;

  const praTela = (x, y) => deitada ? [ox + (Fisica.L - y) * s, oy + x * s] : [ox + x * s, oy + y * s];
  const praMesa = (sx, sy) => deitada ? [(sy - oy) / s, Fisica.L - (sx - ox) / s] : [(sx - ox) / s, (sy - oy) / s];
  // Vetor da tela (direita, baixo) para a mesa, e o contrário
  const dirMesa = (dx, dy) => deitada ? [dy, -dx] : [dx, dy];
  const dirTela = (dx, dy) => deitada ? [-dy, dx] : [dx, dy];

  function medir() {
    const q = $('seguro').getBoundingClientRect(), lar = innerWidth, alt = innerHeight;
    if (!q.width || !q.height) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    deitada = q.width > q.height;
    const curto = Math.min(q.width, q.height), longo = Math.max(q.width, q.height);
    const comp = limita(longo / (curto / (1 + 2 * MOLDURA)) - 2 * MOLDURA, 1.3, 2.4);
    s = Math.min(curto / (1 + 2 * MOLDURA), longo / (comp + 2 * MOLDURA));
    Fisica.comprimento(e, comp);
    ox = q.left + (q.width - (deitada ? comp : W) * s) / 2;
    oy = q.top + (q.height - (deitada ? W : comp) * s) / 2;
    desenharMesa(lar, alt);
    montarPecas();
    const [px, py] = praTela(deitada ? 0 : W, comp / 2);
    $('btPausa').style.left = Math.min(px, lar - 26) + 'px'; $('btPausa').style.top = Math.max(py, 26) + 'px';
    for (const t of [0, 1]) {
      const [x, y] = praTela(W / 2, comp * (t ? .32 : .68));
      // A dois, em pé, o placar de cima fica virado para quem joga lá.
      const vira = t && !deitada && cfg.modo === 'dois' ? ' rotate(180deg)' : '';
      Object.assign($('gols' + t).style, { fontSize: .34 * s + 'px', transform: `translate(${x}px,${y}px)${vira}` });
    }
    posicionar();
  }

  const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); };

  // A mesa é desenhada uma vez só (e de novo se a tela mudar de tamanho).
  function desenharMesa(lar, alt) {
    const L = Fisica.L, M = MOLDURA;
    mesa.width = Math.round(lar * dpr); mesa.height = Math.round(alt * dpr);
    const c = mesa.getContext('2d', { alpha: false });
    c.fillStyle = COR.amarelo; c.fillRect(0, 0, mesa.width, mesa.height);
    if (deitada) c.setTransform(0, s * dpr, -s * dpr, 0, (ox + L * s) * dpr, oy * dpr);
    else c.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);

    // Bocas dos gols
    for (const [y, t] of [[-1, 1], [L, 0]]) {
      c.fillStyle = TIME[t].escuro; c.fillRect(GX0 - .022, y, GX1 - GX0 + .044, 1);
      c.fillStyle = '#0c1d22'; c.fillRect(GX0, y, GX1 - GX0, 1);
    }
    // Lâmpadas
    const lampada = (x, y) => {
      c.fillStyle = '#fff3b8'; circ(c, x, y, .0155); c.fill();
      c.fillStyle = '#fffef4'; circ(c, x, y, .01); c.fill();
    };
    const nx = 10, ny = Math.round(L * 10), m = M * .58;
    for (let i = 0; i <= ny; i++) { lampada(-m, i * L / ny); lampada(W + m, i * L / ny); }
    for (let i = 1; i < nx; i++) {
      const x = i * W / nx;
      if (x < GX0 - .04 || x > GX1 + .04) { lampada(x, -m); lampada(x, L + m); }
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
      circ(c, W / 2, y, .29); c.stroke();
    }
    c.strokeStyle = COR.tinta;
    c.beginPath(); c.moveTo(0, L / 2); c.lineTo(W, L / 2); c.stroke();
    c.fillStyle = COR.gelo; circ(c, W / 2, L / 2, .15); c.fill(); c.stroke();
    c.fillStyle = COR.amarelo; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - (deitada ? Math.PI : Math.PI / 2), r = i % 2 ? .045 : .105;
      c.lineTo(W / 2 + r * Math.cos(a), L / 2 + r * Math.sin(a));
    }
    c.fill();
    // Furinhos de ar
    c.fillStyle = '#14323a38';
    for (let x = .05; x < W; x += .05) for (let y = .05; y < L - .01; y += .05) { circ(c, x, y, .0032); c.fill(); }
    // Sombra da tabela de cima
    c.fillStyle = '#14323a26';
    if (deitada) c.fillRect(0, 0, .014, L); else c.fillRect(0, 0, W, .014);
    c.restore();
    // Trilho de metal, aberto nos gols
    c.strokeStyle = '#8fa6ad'; c.lineWidth = .012; c.lineCap = 'round';
    const k = .006;
    for (const y of [-k, L + k]) for (const [a, b] of [[-k, GX0], [GX1, W + k]]) { c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke(); }
    for (const x of [-k, W + k]) { c.beginPath(); c.moveTo(x, -k); c.lineTo(x, L + k); c.stroke(); }
  }

  // ---------- Peças ----------
  // Cada peça é uma imagem pequena desenhada uma vez. Durante o jogo só muda o transform,
  // que a GPU resolve sozinha: nada é redesenhado por quadro.
  const peca = (camadas = 1) => {
    const el = document.createElement('div');
    el.className = 'peca';
    for (let i = 0; i < camadas; i++) el.append(document.createElement('canvas'));
    campo.append(el);
    return el;
  };
  const rastro = peca(0); rastro.id = 'rastro';
  const ondas = Array.from({ length: 6 }, () => { const o = peca(0); o.classList.add('onda'); return o; });
  const elDisco = peca(2), elBate = [peca(), peca()];
  const [discoSombra, discoCorpo] = elDisco.children;
  const FOLGA = 1.3;                             // espaço para a sombra em volta da peça
  let onda = 0;

  function pincel(tela, r) {                     // (0,0) no centro, unidade = raio da peça
    const lado = Math.ceil(2 * r * FOLGA * s * dpr);
    tela.width = tela.height = lado;
    const c = tela.getContext('2d');
    c.setTransform(r * s * dpr, 0, 0, r * s * dpr, lado / 2, lado / 2);
    return c;
  }

  function montarPecas() {
    for (const [el, r] of [[elDisco, DISCO.r], [elBate[0], BATE.r], [elBate[1], BATE.r], ...ondas.map(o => [o, BATE.r])]) {
      const t = 2 * r * FOLGA * s;
      Object.assign(el.style, { width: t + 'px', height: t + 'px', margin: `${-t / 2}px 0 0 ${-t / 2}px` });
    }
    const h = 2 * DISCO.r * .86 * s, w = .32 * s;
    Object.assign(rastro.style, { width: w + 'px', height: h + 'px', margin: `${-h / 2}px 0 0 ${-w}px` });

    let c = pincel(discoSombra, DISCO.r);
    c.fillStyle = '#14323a40'; circ(c, .06, .2, 1); c.fill();
    c.fillStyle = '#0d2127'; circ(c, 0, .08, 1); c.fill();
    c = pincel(discoCorpo, DISCO.r);
    c.fillStyle = '#21434d'; circ(c, 0, 0, 1); c.fill();
    c.fillStyle = COR.amarelo;                   // marcas que mostram o giro
    for (let i = 0; i < 3; i++) { c.rotate(Math.PI * 2 / 3); c.beginPath(); c.arc(0, 0, .8, -.38, .38); c.arc(0, 0, .52, .38, -.38, true); c.fill(); }
    c.fillStyle = '#0d2127'; circ(c, 0, 0, .3); c.fill();

    TIME.forEach((t, i) => {
      const c = pincel(elBate[i].firstChild, BATE.r);
      const luz = (q, a, z) => { const g = c.createLinearGradient(-q * .25, -q, q * .25, q); g.addColorStop(0, a); g.addColorStop(1, z); return g; };
      const bola = (cor, x, y, r) => { c.fillStyle = cor; circ(c, x, y, r); c.fill(); };
      bola('#14323a40', .07, .25, 1);
      bola(t.escuro, 0, .1, 1);
      bola(luz(1, t.claro, t.base), 0, 0, 1);
      bola(luz(.8, t.escuro, t.base), 0, 0, .8);
      bola('#00000038', .04, .17, .47);
      bola(t.escuro, 0, 0, .46);
      bola(luz(.46, t.claro, t.base), -.02, -.1, .43);
      bola('#ffffff90', -.14, -.27, .11);
    });
  }

  const por = (el, x, y, mais = '') => {
    const [sx, sy] = praTela(x, y);
    el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0)${mais}`;
  };
  // Só escreve no estilo quando o valor muda, para não dar trabalho à toa ao navegador.
  const opaco = (el, v) => { v = v.toFixed(2); if (el.op !== v) { el.op = v; el.style.opacity = v; } };

  function posicionar() {
    const d = e.disco, v = Math.hypot(d.vx, d.vy);
    por(elBate[0], e.bate[0].x, e.bate[0].y);
    por(elBate[1], e.bate[1].x, e.bate[1].y);
    if (caindo) por(elDisco, caindo.x, caindo.y, ` scale(${1 - .35 * caindo.t})`);
    else por(elDisco, d.x, d.y);
    opaco(elDisco, caindo ? 1 - caindo.t : d.ativo ? 1 : 0);
    discoCorpo.style.transform = `rotate(${d.ang.toFixed(2)}rad)`;
    const forca = d.ativo ? limita((v - 1.5) / 4, 0, 1) : 0;
    if (forca > 0) {
      const [vx, vy] = dirTela(d.vx, d.vy);
      por(rastro, d.x, d.y, ` rotate(${Math.atan2(vy, vx).toFixed(3)}rad) scaleX(${Math.min(1, v / 7).toFixed(2)})`);
    }
    opaco(rastro, forca);
  }

  function bateu(ev) {
    if (calmo) return;
    const o = ondas[onda = (onda + 1) % ondas.length], [x, y] = praTela(ev.x, ev.y), f = Math.min(1, ev.v / 6);
    o.style.color = ev.tipo === 'rebatedor' ? TIME[ev.lado].base : COR.tinta;
    o.animate([
      { transform: `translate(${x}px,${y}px) scale(.15)`, opacity: .8 },
      { transform: `translate(${x}px,${y}px) scale(${.4 + .8 * f})`, opacity: 0 },
    ], { duration: 260, easing: 'ease-out' });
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
    caindo = { x: ev.x, y: ev.y, dir: ev.y < 0 ? -1 : 1, t: 0 };
    sacador = 1 - ev.lado;                       // quem levou o gol saca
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
    caindo = null; aviso('');
    if (fase === 'gol') fase = 'jogo';
  }

  function comecar() {
    e = Fisica.criar(); gols = [0, 0]; placar();
    robos = cfg.modo === 'pc' ? [new Robo(1, cfg.nivel)] : [];
    // Mão de gente vai direto ao dedo; a do robô tem peso.
    e.bate[0].direto = true; e.bate[1].direto = cfg.modo === 'dois';
    sacador = cfg.modo === 'pc' ? 0 : Math.random() < .5 ? 0 : 1;
    fase = 'gol'; espera = .9; e.disco.ativo = false; caindo = null;
    dedos.clear(); teclas.clear(); mira[0] = mira[1] = null; pausado = false;
    $('menu').hidden = true; noJogo(true); medir();
    document.activeElement?.blur();
    aviso('Valendo!'); Som.ventilador(true);
  }

  const noJogo = v => { for (const id of ['btPausa', 'gols0', 'gols1']) $(id).hidden = !v; };

  function demo() {
    fase = 'demo'; pausado = false;
    e = Fisica.criar(); robos = [new Robo(0, 'medio'), new Robo(1, 'medio')];
    caindo = null;
    Fisica.sacar(e, 0);
    abrirPainel('Hóquei de mesa', '', 'Jogar', true);
    noJogo(false);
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

  const mira = [null, null];

  // Entre um toque e o desenho na tela passam alguns milissegundos. O navegador estima
  // onde o dedo já está, e usamos essa posição enquanto ele continua em movimento.
  function mirar(lado, ev) {
    const real = praMesa(ev.clientX, ev.clientY);
    let prev = null;
    if (ev.type === 'pointermove' && ev.getPredictedEvents) {
      for (const p of ev.getPredictedEvents()) if (p.timeStamp - ev.timeStamp <= 20) prev = praMesa(p.clientX, p.clientY);
    }
    mira[lado] = { real, prev, t: performance.now() };
  }
  function seguirDedos() {
    const agora = performance.now();
    for (const lado of [0, 1]) {
      const m = mira[lado];
      if (!m) continue;
      const usaPrev = m.prev && agora - m.t < 30;
      [e.bate[lado].ax, e.bate[lado].ay] = usaPrev ? m.prev : m.real;
      if (!usaPrev) mira[lado] = null;           // chegou: libera o teclado
    }
  }
  const jogando = () => fase !== 'demo' && !pausado;

  campo.addEventListener('pointerdown', ev => {
    Som.iniciar();
    if (!jogando()) return;
    ev.preventDefault();
    let lado = 0;
    if (cfg.modo === 'dois' && ev.pointerType !== 'mouse') lado = praMesa(ev.clientX, ev.clientY)[1] < Fisica.L / 2 ? 1 : 0;
    if ([...dedos.values()].includes(lado)) return;   // um dedo por rebatedor
    dedos.set(ev.pointerId, lado);
    try { campo.setPointerCapture(ev.pointerId); } catch {}
    mirar(lado, ev);
  });
  campo.addEventListener('pointermove', ev => {
    if (!jogando()) return;
    const lado = ev.pointerType === 'mouse' ? 0 : dedos.get(ev.pointerId);
    if (lado !== undefined) mirar(lado, ev);
  });
  for (const t of ['pointerup', 'pointercancel']) campo.addEventListener(t, ev => dedos.delete(ev.pointerId));
  campo.addEventListener('contextmenu', ev => ev.preventDefault());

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
    if (pausado || (fase === 'fim' && espera <= 0)) return;
    avancar(dt);
    posicionar();
  }

  function avancar(dt) {
    if (fase !== 'demo') { teclado(dt); seguirDedos(); }
    robos.forEach(r => r.mover(e, dt));
    // A física anda sempre em passos de 1 ms, seja a tela de 60 ou 120 Hz.
    sobra += dt;
    const passos = Math.floor(sobra / PASSO);
    sobra -= passos * PASSO;
    for (let n = passos; n > 0; n--) Fisica.passo(e, n);

    for (const ev of e.eventos.splice(0)) {
      if (ev.tipo === 'gol') { marcou(ev); continue; }
      if (ev.v > .8) bateu(ev);
      if (ev.v > .25 && fase !== 'demo') Som.batida(ev.tipo, ev.v);
    }
    if (caindo) { caindo.t = Math.min(1, caindo.t + dt * 5); caindo.y += caindo.dir * dt * .12; }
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
    // No celular e no tablet, tira as barras do navegador do caminho (onde ele deixar).
    if (matchMedia('(pointer: coarse)').matches && !document.fullscreenElement) {
      try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); } catch {}
    }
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
  requestAnimationFrame(quadro);
}
