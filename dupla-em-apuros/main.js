/* Menu, maratona e relógio. */
let run = null;
const LAP = 6;
const deckFor = side => shuffle(range(GAMES.length).filter(i => GAMES[i].side === side));
const level = () => run.solo !== null ? 0 : Math.min(3, Math.floor(run.played / LAP));
function hud() {
  $('#lives').textContent = run.solo !== null ? 'treino' : '❤'.repeat(run.lives);
  $('#score').textContent = `★ ${run.score}`;
}

/* Pular um jogo que não está funcionando bem: não tira vida nem conta ponto. Pede um segundo toque. */
let sureTimer = 0;
function unsure() { clearTimeout(sureTimer); $('#skip').classList.remove('sure'); $('#skip').textContent = '⏭ Pular'; }
function skip() {
  if (!run) return;
  if (!$('#skip').classList.contains('sure')) {
    $('#skip').classList.add('sure'); $('#skip').textContent = 'Pular mesmo?';
    sureTimer = setTimeout(unsure, 2500);
    return;
  }
  if (run.solo !== null) { run.solo = (run.solo + 1) % GAMES.length; run.queue = [run.solo]; }
  else run.queue.shift();
  intro('Jogo pulado, sem perder vida.');
}

/* A fase só começa quando os dois confirmam. */
function intro(note = '') {
  clearAll(); hud(); unsure();
  if (!run.queue.length) run.queue = deckFor(run.side);
  const g = GAMES[run.queue[0]], ready = [false, false], L = level();
  $('#game').classList.toggle('side', g.side);
  both((z, p) => {
    if (note) say(z, note);
    el(z, 'h2', '', `${g.icon} ${g.name}`);
    say(z, g.how);
    if (L) say(z, `Nível ${L + 1}: mais difícil!`);
    btn(z, 'ESTOU PRONTO', b => {
      ready[p] = true; b.disabled = true; b.textContent = 'Esperando a dupla…'; good(p);
      if (ready[0] && ready[1]) later(() => play(g, L), 400);
    });
  });
}

function play(g, L) {
  clearAll();
  const id = round, total = g.time * Math.pow(g.side ? .95 : .9, L);
  let left = total, over = false;
  const done = ok => {
    if (id !== round || over) return;
    over = true;
    later(() => {
      clearAll();
      if (ok) { run.score++; [523, 659, 784].forEach((f, i) => later(() => beep(f, .18), i * 100)); }
      else { if (run.solo === null) run.lives--; beep(150, .5, 'sawtooth'); navigator.vibrate?.(200); }
      run.played++; run.queue.shift(); hud();
      const title = ok ? 'Conseguiram! 🙌' : 'Quase! 💔';
      both(z => el(z, 'h2', '', title));
      later(() => {
        if (run.solo !== null) { run.queue = [run.solo]; intro(title); }
        else if (run.lives <= 0) finish();
        else intro(title);
      }, 1400);
    }, 450);
  };
  g.run(done, L);
  let last = performance.now();
  const clock = t => {
    if (id !== round || over) return;
    left -= clamp((t - last) / 1000, 0, .1); last = t;
    $('#timer i').style.transform = `scaleX(${Math.max(0, left / total)})`;
    if (left <= 0) done(false); else requestAnimationFrame(clock);
  };
  requestAnimationFrame(clock);
}

const bestKey = side => side ? 'apuros-desafios' : 'apuros-best';
const readBest = side => { try { return +localStorage.getItem(bestKey(side)) || 0; } catch { return 0; } };
function finish() {
  const best = readBest(run.side);
  lastSide = run.side;
  try { if (run.score > best) localStorage.setItem(bestKey(run.side), run.score); } catch {}
  clearAll();
  $('#endTitle').textContent = best && run.score > best ? 'Novo recorde! 🏆' : 'Fim da maratona';
  $('#endText').textContent = `Vocês venceram ${run.score} ${run.score === 1 ? 'minigame' : 'minigames'} juntos.`;
  run = null;
  $('#end').hidden = false;
}
let lastSide = true;
function start(solo = null, side = false) {
  run = { v: 2, side, lives: 3, score: 0, played: 0, queue: solo === null ? [] : [solo], solo };
  $('#menu').hidden = $('#end').hidden = true;
  navigator.wakeLock?.request('screen').catch(() => {});
  intro();
}
function toMenu() {
  clearAll(); run = null;
  $('#game').classList.remove('side');
  for (const [id, side] of [['#best', false], ['#bestSide', true]]) { const b = readBest(side); $(id).textContent = b ? ` Recorde: ${b}.` : ''; }
  $('#end').hidden = true; $('#menu').hidden = false;
}
function fit() {
  const d = devicePixelRatio || 1;
  canvas.width = innerWidth * d; canvas.height = innerHeight * d;
  canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

$('#count').textContent = `${GAMES.length} minigames cooperativos`;
for (const [id, title] of Object.entries(CATS)) {
  el($('#list'), 'h2', '', title);
  const box = el($('#list'), 'div');
  GAMES.forEach((g, i) => { if (g.cat === id) el(box, 'button', '', `${g.icon} ${g.name}`).onclick = () => start(i); });
}
$('#skip').addEventListener('pointerdown', e => { e.preventDefault(); skip(); });
$('#start').onclick = () => start(null, false);
$('#startSide').onclick = () => start(null, true);
$('#again').onclick = () => start(null, lastSide);
$('#back').onclick = $('#quit').onclick = toMenu;
addEventListener('resize', fit);
addEventListener('contextmenu', e => e.preventDefault());
for (const type of ['keydown', 'keyup']) addEventListener(type, e => { if (!e.repeat) onKey?.(e.key.toLowerCase(), type === 'keydown'); });

function boot(saved) {
  fit(); toMenu();
  if (saved?.run?.v === 2) { run = saved.run; $('#menu').hidden = true; intro('Continuando de onde pararam.'); }
}
window.claude?.hot?.snapshot?.(() => ({ run }));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
