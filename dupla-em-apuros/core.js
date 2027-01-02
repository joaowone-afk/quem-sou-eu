/* Motor comum: telas, relógio, botões, desenho e ajudas para os minigames. */
const $ = s => document.querySelector(s);
const zones = [$('#z0'), $('#z1')];
const canvas = $('#c'), ctx = canvas.getContext('2d');
const GAMES = [], CATS = {};
const rand = n => Math.floor(Math.random() * n);
const between = (a, b) => a + Math.random() * (b - a);
const pick = a => a[rand(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = (a, n) => shuffle(a).slice(0, n);
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => i + from);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let timers = [], raf = 0, onKey = null, round = 0, audio = null;
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function loop(fn) {
  let last = performance.now();
  const id = round;
  const f = t => {
    if (id !== round) return;
    raf = requestAnimationFrame(f);
    const dt = clamp((t - last) / 1000, 0, .033); last = t; fn(dt);
  };
  raf = requestAnimationFrame(f);
}
function wipe() { zones.forEach(z => { z.innerHTML = ''; z.onpointerdown = z.onpointermove = z.onpointerup = z.onpointercancel = null; z.style.justifyContent = ''; }); }
function clearAll() {
  round++; timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); onKey = null;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  wipe();
  $('#timer i').style.transform = '';
}
function beep(freq, dur = .12, type = 'triangle') {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(.12, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch {}
}
/* Trava os botões entre uma rodada e outra, para um toque repetido não pontuar de novo. */
const freeze = () => zones.forEach(z => z.querySelectorAll('button').forEach(b => b.disabled = true));
const good = (n = 0) => beep(520 + n * 45, .09);
const bad = () => beep(140, .25, 'sawtooth');

function el(parent, tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
}
/* pointerdown permite que os dois toquem ao mesmo tempo. */
const press = (e, fn) => e.addEventListener('pointerdown', ev => { ev.preventDefault(); if (!e.disabled) fn(e); });
const btn = (z, text, fn, cls = 'big') => { const b = el(z, 'button', cls, text); press(b, fn); return b; };
const say = (z, text, cls = '') => el(z, 'p', cls, text);
const code = (z, text) => el(z, 'div', 'code', text);
const row = z => el(z, 'div', 'row');
const both = fn => zones.map(fn);
const msg = text => both(z => say(z, text));
/* Grade de botões. Devolve a lista de botões. */
function grid(z, cols, items, fn, { w = 74, h, cls = '' } = {}) {
  const g = el(z, 'div', 'grid');
  cols = Math.min(cols, items.length);
  g.style.gridTemplateColumns = `repeat(${cols}, minmax(0, ${w}px))`;
  if (h) g.style.setProperty('--h', h);
  return items.map((item, i) => btn(g, item, b => fn?.(i, b), 'tile ' + cls));
}
function progress(text) {
  const views = both(z => { const label = say(z, text), bar = el(el(z, 'div', 'bar'), 'i'); return { label, bar }; });
  return (k, t) => views.forEach(v => { v.bar.style.width = clamp(k, 0, 1) * 100 + '%'; if (t) v.label.textContent = t; });
}
/* Contador de acertos: ao chegar no total, vence. */
function score(total, done, text = 'Progresso') {
  const set = progress(`${text}: 0/${total}`);
  let n = 0;
  return (d = 1) => {
    n = clamp(n + d, 0, total); set(n / total, `${text}: ${n}/${total}`);
    if (n >= total) done(true);
    return n;
  };
}
/* Vidas internas de um minigame. */
function strikes(max, done) {
  let n = 0;
  return () => { bad(); navigator.vibrate?.(60); if (++n >= max) done(false); return max - n; };
}

/* Área de ação na tela inteira: cada dedo fica na sua metade. */
function arena({ onDown, onUp } = {}) {
  const W = innerWidth, H = innerHeight;
  const mid = $('#mid').getBoundingClientRect();
  const f = [{ x: W / 2, y: H * .18, down: false }, { x: W / 2, y: H * .82, down: false }];
  /* Os textos ficam junto da barra do meio, longe dos dedos. */
  zones.forEach(z => z.style.justifyContent = 'flex-start');
  zones.forEach((z, p) => {
    const move = e => {
      e.preventDefault();
      f[p].x = clamp(e.clientX, 8, W - 8);
      f[p].y = p ? clamp(e.clientY, mid.bottom + 10, H - 12) : clamp(e.clientY, 12, mid.top - 10);
    };
    z.onpointerdown = e => { move(e); f[p].down = true; onDown?.(p, f[p]); };
    z.onpointermove = move;
    z.onpointerup = z.onpointercancel = () => { f[p].down = false; onUp?.(p, f[p]); };
  });
  return { W, H, f, top: mid.top, bottom: mid.bottom, cy: (mid.top + mid.bottom) / 2 };
}
const cls = () => ctx.clearRect(0, 0, innerWidth, innerHeight);
function dot(x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = color; ctx.fill(); }
function ring(x, y, r, color, w = 4) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); }
function line(a, b, color = '#fff', w = 5) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); }
function emoji(ch, x, y, size = 32) { ctx.font = size + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(ch, x, y); }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/* Registro. side = jogado lado a lado, com a tela dividida em esquerda e direita.
    game(categoria, ícone, nome, instrução, segundos, função(done, L)). */
function category(id, title, side = false) { CATS[id] = title; return (icon, name, how, time, run) => GAMES.push({ side, cat: id, icon, name, how, time, run }); }
