{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEY = 'mimica-acao-v1';
const SIZES = [[40, 'casas', 'Rápida'], [80, 'casas', 'Clássica'], [120, 'casas', 'Longa']];
const TIMES = [[30, 'segundos'], [60, 'segundos'], [90, 'segundos']];
const plural = n => `${n} ${n === 1 ? 'casa' : 'casas'}`;

/* ---------- Estado e gravação ---------- */
const newTeam = look => ({ look, name: LOOKS[look].name, players: '' });
let S = { screen: 'home', setup: { teams: [newTeam(0), newTeam(1)], size: 80, time: 60 }, game: null, seen: [], sound: true };
let revealed = false, anim = false, mover = 0, lastTick = null, peekTimer = 0, lockUntil = 0, ask = null;

function pack() {
  const g = S.game;
  if (g && g.phase === 'round' && g.round.running) g.round.rem = Engine.remaining(g, Date.now());
  return S;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch (e) { /* segue só em memória */ } }

/* ---------- Som (sintetizado; só depois de um toque) ---------- */
let ac = null;
function tone(f, at = 0, dur = .12, type = 'triangle', vol = .2) {
  if (!S.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.value = f;
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur);
  } catch (e) { /* sem áudio */ }
}
const SFX = {
  tap: () => tone(420, 0, .06), flip: () => { tone(300, 0, .08); tone(520, .08, .1); },
  tick: n => tone(n <= 3 ? 1150 : 820, 0, .09, 'square', .1),
  hit: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .22)),
  miss: () => { tone(260, 0, .2, 'sawtooth', .1); tone(190, .18, .35, 'sawtooth', .1); },
  end: () => [0, .22, .44].forEach(t => tone(150, t, .2, 'square', .18)),
  step: i => tone(440 + i * 45, 0, .09),
  special: () => [660, 880, 660, 990].forEach((f, i) => tone(f, i * .08, .13)),
  win: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * .15, .3))
};

/* ---------- Telas ---------- */
function render() {
  for (const s of ['home', 'setup', 'game', 'win']) $(s).hidden = S.screen !== s;
  const g = S.game;
  $('stage').hidden = !(S.screen === 'game' && !anim && ['card', 'round', 'result', 'special'].includes(g.phase));
  $('game').inert = !$('stage').hidden;
  if (S.screen === 'home') $('btnContinue').hidden = !g || g.phase === 'win';
  if (S.screen === 'setup') renderSetup();
  if (S.screen === 'game') { renderTable(); if (!$('stage').hidden) renderStage(); }
  if (S.screen === 'win') renderWin();
  loop();
}
function go(screen) { S.screen = screen; save(); render(); scrollTo(0, 0); }

function renderSetup() {
  const { teams, size, time } = S.setup, n = teams.length;
  $('teamCount').textContent = n;
  $('lessTeams').disabled = n <= 2; $('moreTeams').disabled = n >= 6; $('addTeam').hidden = n >= 6;
  $('teamList').innerHTML = teams.map((t, i) => `<div class="team">
    <button class="pick" data-a="look" data-i="${i}" aria-label="Trocar cor e ícone da equipe ${i + 1}">${badge(t.look, 56)}</button>
    <input class="name" id="name${i}" data-i="${i}" data-f="name" maxlength="18" autocomplete="off" aria-label="Nome da equipe ${i + 1}" placeholder="${LOOKS[t.look].name}" value="${esc(t.name)}">
    <button class="x" data-a="dropTeam" data-i="${i}" ${n <= 2 ? 'disabled' : ''} aria-label="Remover a equipe ${i + 1}">×</button>
    <input class="players" id="players${i}" data-i="${i}" data-f="players" maxlength="200" autocomplete="off" aria-label="Jogadores da equipe ${i + 1}, separados por vírgula" placeholder="Jogadores: Ana, Beto, Caio" value="${esc(t.players)}"></div>`).join('');
  const opts = (list, act, cur) => list.map(([v, unit, tag]) => `<button data-a="${act}" data-v="${v}" aria-pressed="${v === cur}"><b>${v}</b>${unit}${tag ? `<br>${tag}` : ''}</button>`).join('');
  $('sizeOpts').innerHTML = opts(SIZES, 'size', size); $('timeOpts').innerHTML = opts(TIMES, 'time', time);
}

const catTag = c => `<span class="tag" style="--c:${CAT[c].c};--on:${CAT[c].on}">${iconSvg(CAT[c].art)}${CAT[c].name}</span>`;
function renderTable() {
  const g = S.game, t = g.teams[g.cur], r = g.round;
  $('btnSound').innerHTML = soundIcon(); $('btnSound').setAttribute('aria-label', S.sound ? 'Desligar o som' : 'Ligar o som');
  drawBoard(); placePawns(); renderScores();
  // Fora da vez o painel fica como estava, só sem o botão: assim o tabuleiro não muda de tamanho.
  $('panel').classList.toggle('off', anim || g.phase !== 'turn');
  if (anim || g.phase !== 'turn') return;
  $('panel').innerHTML = `<div class="now">${badge(t.look, 52)}<div><h2>Vez de ${esc(t.name)}</h2><p>${t.pos ? 'Casa ' + t.pos : 'Largada'}${r.player ? `. Mímica: <b>${esc(r.player)}</b>` : ''}</p></div></div>
    <div>${catTag(r.cat)}${r.wild ? ' sorteada na largada' : ''}</div>
    ${r.sp === 'desafio' ? '<p class="note">Casa Desafio: a carta será difícil e vale 6 casas.</p>' : r.sp === 'turbo' ? '<p class="note">Casa Turbo: se acertar, avance mais 2 casas.</p>' : ''}
    <button class="btn red big" data-a="draw">Sortear carta</button>`;
}
function renderScores() {
  const g = S.game, on = anim ? mover : g.cur;
  $('scores').innerHTML = g.teams.map((t, i) => `<div class="score ${i === on ? 'on' : ''}" ${i === on ? 'aria-current="true"' : ''}>${badge(t.look, 26)}<span>${esc(t.name)}</span><b aria-label="casa">${shown[i]}</b></div>`).join('');
}
const soundIcon = () => `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 8.500h4.500L13 3v18l-6.500-5.500H2z"/><path d="${S.sound ? 'M16.500 8a5.500 5.500 0 0 1 0 8M19 4.500a10 10 0 0 1 0 15' : 'm17 9 5.500 6m0-6L17 15'}" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg>`;

/* ---------- Tabuleiro ---------- */
let geo = null, shown = [];
function layout() {
  const el = $('board'), W = el.clientWidth - 20, H = el.clientHeight - 30, n = S.game.size + 2; // a largada ocupa 2 células
  let best = { t: 0 };
  for (let c = 5; c <= 22; c++) {
    const rows = Math.ceil(n / c), t = Math.min(W / c, H / (rows * 1.24), 84);
    if (t > best.t) best = { t, c };
  }
  if (best.t < 43) { const c = Math.max(5, Math.floor(W / 43)); best = { c, t: Math.min(W / c, 84) }; }
  const { c, t } = best, rows = Math.ceil(n / c), pitch = t * 1.24;
  const cell = k => { const r = Math.floor(k / c), q = k % c; return { x: (r % 2 ? c - 1 - q : q) * t + t / 2, y: r * pitch + t * .62, r }; };
  const at = i => { const p = cell(i + 1); return i ? p : { ...p, x: p.x - t / 2 }; };
  return { t, c, w: c * t, h: rows * pitch, at, n, key: [S.game.id, c, Math.round(t * 10)].join() };
}
function drawBoard() {
  if (!$('board').clientWidth) return;
  const L = layout(), g = S.game;
  if (geo && geo.key === L.key) return;
  geo = L;
  const { t, at } = L, s = t * .9, h = s / 2, f = v => v.toFixed(1);
  let d = `M${f(at(0).x - t / 2)} ${f(at(0).y)}`;
  for (let i = 1; i <= g.size; i++) {
    const a = at(i - 1), b = at(i);
    d += a.r === b.r ? `L${f(b.x)} ${f(b.y)}` : `C${f(a.x)} ${f(a.y + t * .5)} ${f(b.x)} ${f(b.y - t * .5)} ${f(b.x)} ${f(b.y)}`;
  }
  let o = `<path d="${d}" fill="none" stroke="#0a3f48" stroke-width="${f(t * 1.1)}" stroke-linejoin="round" stroke-linecap="round" transform="translate(0 4)"/><path d="${d}" fill="none" stroke="#fffdf6" stroke-width="${f(t * 1.04)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  g.tiles.forEach((k, i) => {
    const { x, y } = at(i), rx = t * .2;
    if (i === 0) {
      o += `<rect x="${f(x - h - t / 2)}" y="${f(y - h)}" width="${f(s + t)}" height="${f(s)}" rx="${f(rx)}" fill="#17141f"/>` + Engine.CATS.map((c, j) => `<rect x="${f(x - h - t / 2 + t * .16 + j * (s + t * .68) / 5)}" y="${f(y + h - t * .2)}" width="${f((s + t * .68) / 5 - 2)}" height="${f(t * .11)}" fill="${CAT[c].c}"/>`).join('') + `<text x="${f(x)}" y="${f(y + t * .06)}" text-anchor="middle" font-size="${f(t * .38)}" fill="#fff">Largada</text>`;
    } else if (i === g.size) {
      const q = s / 5; let ch = '';
      for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if ((a + b) % 2 === 0) ch += `<rect x="${f(x - h + a * q)}" y="${f(y - h + b * q)}" width="${f(q)}" height="${f(q)}" fill="#17141f"/>`;
      o += `<g><rect x="${f(x - h)}" y="${f(y - h)}" width="${f(s)}" height="${f(s)}" fill="#fff"/>${ch}<rect x="${f(x - t * .56)}" y="${f(y - t * .17)}" width="${f(t * 1.12)}" height="${f(t * .34)}" rx="4" fill="#df2f2a"/><text x="${f(x)}" y="${f(y + t * .095)}" text-anchor="middle" font-size="${f(t * .27)}" fill="#fff">Chegada</text></g>`;
    } else if (k.sp) {
      const a = SPART[k.sp];
      o += `<g><title>${Engine.SPECIALS[k.sp].name}: ${Engine.SPECIALS[k.sp].text}</title><rect x="${f(x - h)}" y="${f(y - h)}" width="${f(s)}" height="${f(s)}" rx="${f(rx)}" fill="${CAT[k.cat].c}"/><rect x="${f(x - h + 3)}" y="${f(y - h + 3)}" width="${f(s - 6)}" height="${f(s * .76)}" rx="${f(rx * .8)}" fill="#17141f"/>${glyph(a.art, f(x - t * .13), f(y - t * .2), f(t * .4), a.c)}<text x="${f(x - h + t * .1)}" y="${f(y - h + t * .27)}" font-size="${f(t * .2)}" fill="#fff">${i}</text></g>`;
    } else {
      const C = CAT[k.cat];
      o += `<g><title>Casa ${i}: ${C.name}</title><rect x="${f(x - h)}" y="${f(y - h)}" width="${f(s)}" height="${f(s)}" rx="${f(rx)}" fill="${C.s}"/><rect x="${f(x - h)}" y="${f(y - h)}" width="${f(s)}" height="${f(s * .92)}" rx="${f(rx)}" fill="${C.c}"/><g opacity=".5">${glyph(C.art, f(x - t * .02), f(y - t * .04), f(t * .38), C.on)}</g><text x="${f(x - h + t * .1)}" y="${f(y - h + t * .37)}" font-size="${f(t * .34)}" fill="${C.on}">${i}</text></g>`;
    }
  });
  o += `<rect id="here" class="here" width="${f(t)}" height="${f(t)}" rx="${f(t * .24)}" fill="none" stroke="#fff" stroke-width="${f(t * .1)}"/>`;
  o += `<g id="pawns">${g.teams.map((p, i) => `<g class="pawn" id="pawn${i}"><g class="hop">${pawnArt(p.look)}</g><title>${esc(p.name)}</title></g>`).join('')}</g>`;
  $('board').innerHTML = `<svg width="${f(L.w)}" height="${f(L.h)}" viewBox="0 0 ${f(L.w)} ${f(L.h)}" role="img" aria-label="Percurso de ${g.size} casas">${o}</svg>`;
  requestAnimationFrame(() => follow(g.cur, true));
}
// Peões na mesma casa se espalham em leque, com escala menor, para todos continuarem visíveis.
function placePawns(moving = -1) {
  const g = S.game; if (!geo) return;
  if (shown.length !== g.teams.length) shown = g.teams.map(t => t.pos);
  if (!anim) shown = g.teams.map(t => t.pos);
  const groups = {}; shown.forEach((p, i) => (groups[p] = groups[p] || []).push(i));
  for (const p in groups) {
    const ids = groups[p], n = ids.length, { x, y } = geo.at(+p), t = geo.t, cols = +p === 0 ? Math.min(n, 3) : n < 2 ? 1 : n < 5 ? 2 : 3, rows = Math.ceil(n / cols);
    const wide = +p === 0 ? t * .56 : t * (cols === 3 ? .34 : .44), k = t / 46 * (n === 1 ? .92 : rows === 1 ? .7 : +p === 0 ? .66 : .56);
    ids.forEach((id, j) => {
      const r = Math.floor(j / cols), inRow = Math.min(cols, n - r * cols), dx = (j % cols - (inRow - 1) / 2) * wide, dy = rows === 1 ? t * .34 : (r ? t * .42 : -t * .02);
      const el = $('pawn' + id);
      el.style.transform = `translate(${x + dx}px,${y + dy}px) scale(${k})`;
      el.classList.toggle('on', id === g.cur && !anim); el.classList.toggle('go', id === moving);
    });
  }
  const { x, y } = geo.at(shown[g.cur]), here = $('here');
  here.style.display = anim || !shown[g.cur] ? 'none' : ''; here.setAttribute('x', x - geo.t / 2); here.setAttribute('y', y - geo.t / 2);
}
function follow(i, jump) {
  const b = $('board'), y = geo.at(shown[i]).y;
  b.scrollTo({ top: y - b.clientHeight / 2, behavior: jump || calm ? 'auto' : 'smooth' });
}
async function walk(moves) {
  const id = S.game.id;
  for (const m of moves) {
    follow(m.team); await wait(calm ? 0 : 260);
    const dir = Math.sign(m.to - m.from);
    for (let p = m.from + dir, n = 0; ; p += dir, n++) {
      if (S.screen !== 'game' || S.game.id !== id) return;
      shown[m.team] = p; placePawns(m.team); renderScores(); follow(m.team); SFX.step(dir > 0 ? n : -n);
      await wait(calm ? 60 : 290);
      if (p === m.to) break;
    }
    placePawns();
  }
  await wait(320);
}
// O motor já gravou a posição final; aqui só a mostramos casa por casa.
async function playMoves(moves) {
  const id = S.game.id;
  anim = true; save(); render();
  if (moves.length) await walk(moves);
  if (!S.game || S.game.id !== id) return;
  anim = false;
  if (S.screen !== 'game') return;
  if (S.game.phase === 'win') { SFX.win(); return go('win'); }
  if (S.game.phase === 'special') SFX.special();
  render(); if (S.game.phase === 'turn') follow(S.game.cur);
}

/* ---------- Palco ---------- */
let stageKey = '';
function renderStage() {
  const g = S.game, r = g.round, t = g.teams[g.cur], st = $('stage'), card = r.card != null && CARDS[r.card], C = CAT[r.cat];
  const key = [g.id, g.rounds, g.phase].join(), fresh = key !== stageKey; stageKey = key;
  const tint = { card: [C.c, C.on], round: ['', ''], result: r.outcome === 'hit' ? ['#17803d', '#fff'] : r.outcome === 'timeout' ? ['#c81e1e', '#fff'] : ['#3b3548', '#fff'], special: ['#17141f', '#fff'] }[g.phase];
  st.style.setProperty('--c', tint[0] || 'var(--felt)'); st.style.setProperty('--on', tint[1] || '#fff');
  st.classList.remove('last'); st.classList.toggle('boom', g.phase === 'result' && r.outcome === 'timeout');
  const who = r.player || 'Mímica';
  const top = `<div class="top">${badge(t.look, 40)}<div class="who">${esc(t.name)}</div><button class="icon" data-a="sound" aria-label="${S.sound ? 'Desligar o som' : 'Ligar o som'}">${soundIcon()}</button><button class="btn plain small" data-a="menu">Menu</button></div>`;
  let b = '';
  if (g.phase === 'card') {
    const lv = Object.keys(Engine.LEVELS).indexOf(card.level) + 1;
    b = `<h2 tabindex="-1">${revealed ? 'Só você pode ver' : r.player ? `Passe o aparelho para ${esc(r.player)}` : 'Passe o aparelho para quem fará a mímica'}</h2>
      <div class="deck"><div class="flip ${revealed ? 'open' : ''}" id="flip"><div class="face back">${cardBack}</div>
      <div class="face front" ${revealed ? '' : 'aria-hidden="true"'}>${revealed ? cardFront(card, lv, C) : ''}</div></div></div>
      ${revealed ? '<p class="ban">Sem falar, sem sons, sem escrever, sem objetos.</p>' : '<p>Ninguém mais pode olhar a tela agora.</p>'}
      <div class="acts">${revealed ? `<button class="btn go big" data-a="start">Começar</button><div class="two"><button class="btn plain" data-a="hide">Esconder</button><button class="btn plain" data-a="swap" ${r.swaps ? '' : 'disabled'}>${r.swaps ? 'Trocar carta' : 'Troca usada'}</button></div>` : '<button class="btn ink big" data-a="show">Revelar carta</button>'}</div>`;
  }
  if (g.phase === 'round') {
    b = `<h2 tabindex="-1" style="font-size:26px">${esc(who)} em ação</h2>
      <div class="ring" role="timer"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" fill="none" stroke="#0003" stroke-width="20"/><circle id="arc" cx="100" cy="100" r="88" fill="none" stroke="#ffc72c" stroke-width="20" stroke-linecap="round" pathLength="1000" stroke-dasharray="1000"/></svg><b id="secs"></b></div>
      <div class="peek" id="peek"><button class="link" data-a="peek" style="font:800 16px Nunito,sans-serif">Espiar a carta por 3 segundos</button></div>
      <div class="acts"><button class="btn go big" data-a="hit" id="btnHit">Acertou</button><button class="btn plain" data-a="miss" id="btnMiss">Não acertou</button><button class="btn ink" data-a="pause" id="btnPause"></button></div>`;
  }
  if (g.phase === 'result') {
    const tot = r.parts.reduce((a, p) => a + p.steps, 0), left = g.size - t.pos;
    b = `<h2 tabindex="-1">${{ hit: 'Acertou!', miss: 'Não foi desta vez', timeout: 'Tempo esgotado!' }[r.outcome]}</h2>
      <p>A carta era <b style="font:400 24px var(--disp);display:block">${esc(card.word)}</b></p>
      ${r.outcome === 'hit' ? `<div class="sum">${r.parts.map(p => `<div><span>${p.label}</span><b>+${p.steps}</b></div>`).join('')}<div class="tot"><span>${tot > left ? 'Até a chegada' : 'Avanço'}</span><b>${plural(Math.min(tot, left))}</b></div></div>` : `<p>${esc(t.name)} continua ${t.pos ? 'na casa ' + t.pos : 'na largada'}.</p>`}
      <div class="acts"><button class="btn ink big" data-a="apply">${r.outcome === 'hit' ? 'Mover o peão' : 'Passar a vez'}</button>${r.outcome === 'timeout' ? '' : `<button class="link" data-a="flipResult">Toque errado? Mudar para “${r.outcome === 'hit' ? 'não acertou' : 'acertou'}”</button>`}</div>`;
  }
  if (g.phase === 'special') {
    const { type, effect } = g.special, sp = Engine.SPECIALS[type];
    b = `<div class="medal">${spTile(type).replace('<svg', '<svg width="100%" height="100%"')}</div><h2 tabindex="-1">${sp.name}</h2><p>${effect ? `<b style="font:400 24px/1.2 var(--disp)">${Engine.SURPRISES[effect]}</b>` : sp.text}</p>` +
      (type === 'troca' ? `<div class="targets">${g.teams.map((x, i) => i === g.cur ? '' : `<button class="btn plain" data-a="target" data-i="${i}">${badge(x.look, 36)}<span>${esc(x.name)}</span>${x.pos ? 'casa ' + x.pos : 'largada'}</button>`).join('')}</div>`
        : type === 'surpresa' && !effect ? '<button class="btn red big" data-a="reveal">Sortear efeito</button>'
          : `<button class="btn red big" data-a="resolve">${{ bonus: 'Avançar 2 casas', retorno: 'Voltar 2 casas', surpresa: 'Aplicar efeito' }[type] || 'Continuar'}</button>`);
  }
  st.innerHTML = top + `<div class="body ${g.phase === 'card' || g.phase === 'round' ? 'wide' : ''}">${b}</div>`;
  st.style.animation = fresh ? '' : 'none';
  if (fresh) { st.scrollTop = 0; st.querySelector('h2')?.focus({ preventScroll: true }); }
}
const cardFront = (card, lv, C) => `<header>${iconSvg(C.art)}${C.name}</header><div class="word ${card.word.length > 18 ? 'long' : ''}" id="word">${esc(card.word)}</div><footer><span class="dots">${[1, 2, 3].map(i => `<i class="${i <= lv ? 'f' : ''}"></i>`).join('')}</span>${Engine.LEVELS[card.level].name}, vale ${plural(Engine.LEVELS[card.level].steps)}</footer>`;
function turnCard(open) { // vira a carta com animação, sem redesenhar antes da hora
  revealed = open; SFX.flip(); renderStage();
  const f = $('flip'); if (calm || !f) return;
  f.style.transition = 'none'; f.classList.toggle('open', !open); f.getBoundingClientRect(); f.style.transition = ''; f.classList.toggle('open', open);
}

/* ---------- Cronômetro ---------- */
let timer = 0;
function loop() {
  clearInterval(timer); timer = 0; clearTimeout(peekTimer); lastTick = null;
  const g = S.game;
  if (S.screen !== 'game' || !g || g.phase !== 'round') return;
  paint(); if (g.round.running) timer = setInterval(paint, 100);
}
function paint() {
  const g = S.game, r = g.round, ms = Engine.remaining(g, Date.now()), sec = Math.ceil(ms / 1000);
  $('secs').textContent = sec;
  $('arc').setAttribute('stroke-dashoffset', 1000 * (1 - ms / (g.time * 1000)));
  $('arc').style.visibility = ms > 0 ? '' : 'hidden';
  $('stage').classList.toggle('last', sec <= 10);
  $('btnPause').textContent = r.running ? 'Pausar' : 'Retomar'; $('btnHit').disabled = $('btnMiss').disabled = !r.running;
  if (r.running && sec !== lastTick) { if (lastTick !== null && sec <= 10 && sec > 0) SFX.tick(sec); lastTick = sec; save(); }
  if (ms <= 0) close(true);
}
function close(hit) {
  if (!Engine.finish(S.game, CARDS, hit, Date.now())) return;
  ({ hit: SFX.hit, miss: SFX.miss, timeout: SFX.end })[S.game.round.outcome]();
  commit();
}
function commit() { lockUntil = Date.now() + 400; save(); render(); }
const freeze = () => { if (S.screen === 'game' && S.game && Engine.pause(S.game, Date.now())) { save(); loop(); } };

/* ---------- Vitória ---------- */
function renderWin() {
  const g = S.game, w = g.teams[g.winner], L = LOOKS[w.look], cs = Object.values(CAT).map(c => c.c).concat('#fff');
  $('win').style.setProperty('--c', L.color); $('win').style.setProperty('--on', L.on === '#df2f2a' ? '#17141f' : L.on);
  $('win').innerHTML = Array.from({ length: 60 }, (_, i) => `<i class="conf" style="left:${(i * 37) % 100}%;background:${cs[i % 6]};--dx:${(i * 53) % 120 - 60}px;animation-duration:${3 + i % 7 * .5}s;animation-delay:-${(i * 29) % 60 / 10}s"></i>`).join('') +
    `<svg class="hero" viewBox="-40 -76 80 84" aria-hidden="true"><path d="M-14-49l-3-20 9 8 8-13 8 13 9-8-3 20z" fill="#ffc72c" stroke="#17141f" stroke-width="3" stroke-linejoin="round"/>${pawnArt(w.look)}</svg>
    <h1 tabindex="-1">${esc(w.name)}</h1><h2>venceu a partida em ${g.rounds} rodadas!</h2>
    <ol>${Engine.ranking(g).map((t, i) => `<li><b>${i + 1}</b>${badge(t.look, 36)}<div><b style="display:block">${esc(t.name)}</b>${t.hits} ${t.hits === 1 ? 'acerto' : 'acertos'} em ${t.turns} ${t.turns === 1 ? 'vez' : 'vezes'}</div><b>${t.pos === g.size ? 'Chegada' : t.pos ? 'Casa ' + t.pos : 'Largada'}</b></li>`).join('')}</ol>
    <div class="acts"><button class="btn red big" data-a="again">Jogar novamente</button><button class="btn plain" data-a="home">Menu inicial</button></div>`;
  $('win').querySelector('h1').focus({ preventScroll: true });
}

/* ---------- Ações ---------- */
function startGame(cfg) {
  if (S.game) remember();
  S.game = Engine.newGame(cfg, CARDS, S.seen); $('panel').innerHTML = ''; geo = null; shown = []; anim = false; revealed = false; go('game');
}
function remember() { // cartas já vistas vão para o fim do próximo baralho
  const left = new Set(Object.values(S.game.decks).flat()), used = CARDS.filter(c => !left.has(c.id)).map(c => c.id);
  S.seen = [...new Set([...S.seen, ...used])]; if (S.seen.length > CARDS.length * .8) S.seen = used;
}
const replay = () => { const g = S.game; startGame({ size: g.size, time: g.time, teams: g.teams.map(t => ({ name: t.name, look: t.look, players: t.players })) }); };
function confirmBox(title, text, yes, fn) { $('askTitle').textContent = title; $('askText').textContent = text; $('askYes').textContent = yes; ask = fn; shut(); $('dlgAsk').showModal(); }
const shut = () => document.querySelectorAll('dialog[open]').forEach(d => d.close());
const freeLook = () => LOOKS.findIndex((_, i) => !S.setup.teams.some(t => t.look === i));
const setup = fn => { fn(S.setup); save(); renderSetup(); };

const UI = {
  new: () => go('setup'),
  home: () => { freeze(); shut(); revealed = false; anim = false; go('home'); },
  continue: () => { $('panel').innerHTML = ''; geo = null; shown = []; revealed = false; go('game'); },
  rules: () => { freeze(); shut(); $('dlgRules').showModal(); $('dlgRules').scrollTop = 0; },
  menu: () => { freeze(); $('dlgMenu').showModal(); },
  close: shut,
  askYes: () => { shut(); const f = ask; ask = null; f && f(); },
  restart: () => confirmBox('Reiniciar a partida?', 'As equipes continuam as mesmas e todos os peões voltam para a largada.', 'Reiniciar', replay),
  sound: () => { S.sound = !S.sound; save(); document.querySelectorAll('[data-a=sound]').forEach(b => { b.innerHTML = soundIcon(); b.setAttribute('aria-label', S.sound ? 'Desligar o som' : 'Ligar o som'); }); SFX.tap(); },
  moreTeams: () => setup(s => s.teams.length < 6 && s.teams.push(newTeam(freeLook()))),
  lessTeams: () => setup(s => s.teams.length > 2 && s.teams.pop()),
  dropTeam: b => setup(s => s.teams.length > 2 && s.teams.splice(+b.dataset.i, 1)),
  look: b => {
    setup(s => { const t = s.teams[+b.dataset.i], auto = !t.name.trim() || t.name === LOOKS[t.look].name; do t.look = (t.look + 1) % LOOKS.length; while (s.teams.some(o => o !== t && o.look === t.look)); if (auto) t.name = LOOKS[t.look].name; });
    document.querySelector(`.pick[data-i="${b.dataset.i}"]`).focus();
  },
  size: b => { setup(s => s.size = +b.dataset.v); document.querySelector('#sizeOpts [aria-pressed=true]').focus(); },
  time: b => { setup(s => s.time = +b.dataset.v); document.querySelector('#timeOpts [aria-pressed=true]').focus(); },
  begin: () => {
    const names = {}, teams = S.setup.teams.map(t => {
      let name = t.name.trim() || LOOKS[t.look].name; const k = name.toLowerCase(); names[k] = (names[k] || 0) + 1;
      if (names[k] > 1) name += ' ' + names[k];
      return { name, look: t.look, players: t.players.split(',').map(p => p.trim().slice(0, 24)).filter(Boolean) };
    });
    const run = () => startGame({ teams, size: S.setup.size, time: S.setup.time });
    if (S.game && S.game.phase !== 'win' && S.game.rounds) confirmBox('Começar outra partida?', 'Há uma partida em andamento neste aparelho. Ela será substituída.', 'Começar nova', run); else run();
  },
  again: replay
};
// Ações que mexem na partida: ignoradas durante animações e logo após mudar de fase.
const PLAY = {
  draw: () => { if (Engine.draw(S.game, CARDS)) { revealed = false; SFX.tap(); commit(); } },
  show: () => turnCard(true), hide: () => turnCard(false),
  swap: () => { if (Engine.swap(S.game, CARDS)) { save(); turnCard(true); } },
  start: () => { if (revealed && Engine.start(S.game, Date.now())) { revealed = false; SFX.hit(); commit(); } },
  pause: () => { const now = Date.now(); Engine.pause(S.game, now) || Engine.resume(S.game, now); SFX.tap(); save(); loop(); },
  peek: () => { const p = $('peek'), old = p.innerHTML; p.textContent = CARDS[S.game.round.card].word; clearTimeout(peekTimer); peekTimer = setTimeout(() => { if (p.isConnected) p.innerHTML = old; }, 3000); },
  hit: () => S.game.round.running && close(true), miss: () => S.game.round.running && close(false),
  flipResult: () => { if (Engine.flip(S.game, CARDS)) { SFX.tap(); commit(); } },
  apply: () => { mover = S.game.cur; const m = Engine.apply(S.game); if (m) playMoves(m); },
  reveal: () => { if (Engine.reveal(S.game)) { SFX.special(); commit(); } },
  resolve: () => { mover = S.game.cur; const m = Engine.resolve(S.game); if (m) playMoves(m); },
  target: b => { mover = S.game.cur; const m = Engine.resolve(S.game, +b.dataset.i); if (m) playMoves(m); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const a = b.dataset.a;
  if (UI[a]) return UI[a](b);
  if (!PLAY[a] || anim || Date.now() < lockUntil || S.screen !== 'game') return;
  PLAY[a](b);
});
document.addEventListener('input', e => { const { i, f } = e.target.dataset; if (f) { S.setup.teams[+i][f] = e.target.value; save(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else if (timer) paint(); });
const ro = new ResizeObserver(() => { if (S.screen === 'game' && S.game) { drawBoard(); placePawns(); } });
ro.observe($('board'));

/* ---------- Início ---------- */
function boot(d) {
  let old = d && d.setup ? d : null;
  if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* começa do zero */ }
  if (old && old.setup) S = { ...S, ...old };
  if (S.game && S.game.phase === 'round') S.game.round.running = false; // volta pausado
  if (!S.game && (S.screen === 'game' || S.screen === 'win')) S.screen = 'home';
  $('homeArt').innerHTML = mimeArt;
  $('rulesCats').innerHTML = Engine.CATS.map(c => `<li>${catTile(c)}<span>${CAT[c].name}</span></li>`).join('');
  $('rulesSp').innerHTML = Object.entries(Engine.SPECIALS).map(([k, s]) => `<li>${spTile(k)}<span><b>${s.name}.</b> ${s.text}</span></li>`).join('');
  render();
}
window.claude?.hot?.snapshot(() => pack());
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
}
