{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEY = 'resposta-sem-pergunta-v1', MAX = 8;
const SIZES = [[20, 'Rápida'], [40, 'Clássica'], [60, 'Longa']];
// [cor do peão, cor do texto sobre ela]
const LOOKS = [['#ff5a4f', '#0d1440'], ['#2fcf7f', '#0d1440'], ['#ff9ad5', '#0d1440'], ['#ffa126', '#0d1440'], ['#54dcff', '#0d1440'], ['#6b3fd1', '#fff'], ['#ffffff', '#0d1440'], ['#1d2333', '#fff']];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---------- Estado e gravação ---------- */
// sel: posição escolhida; final: caixa aberta na resposta final; text: o que está digitado.
const blank = () => ({ sel: null, final: false, text: '' });
let S = { screen: 'home', setup: { players: [{ look: 0, name: '' }, { look: 1, name: '' }], size: 40 }, game: null, ui: blank(), seen: [], sound: true };
let moving = false, lockUntil = 0, ask = null, turnKey = '', popped = '';
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* segue só em memória */ } }

/* ---------- Som ---------- */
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
  tap: () => tone(420, 0, .06), step: i => tone(400 + i * 40, 0, .09),
  hit: () => [523, 659, 784].forEach((f, i) => tone(f, i * .09, .2)),
  miss: () => { tone(250, 0, .2, 'sawtooth', .1); tone(180, .17, .3, 'sawtooth', .1); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * .12, .28))
};

/* ---------- Desenhos ---------- */
const pawnShape = c => `<path d="M-13 14c0-9 7-10 7-19a10 10 0 1 1 12 0c0 9 7 10 7 19z" fill="${c}" stroke="#0d1440" stroke-width="2.500" stroke-linejoin="round"/><path d="M-5-14a6 6 0 0 1 4-4" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".8"/>`;
const pawn = (look, cls = '') => `<svg class="${cls}" viewBox="-16 -25 32 42" aria-hidden="true">${pawnShape(LOOKS[look][0])}</svg>`;
const soundIcon = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.500h4.500L13 3v18l-6.500-5.500H2z" fill="currentColor"/><path d="${S.sound ? 'M16.500 8a5.500 5.500 0 0 1 0 8M19 4.500a10 10 0 0 1 0 15' : 'm17 9 5.500 6m0-6L17 15'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
// Capa: um ponto de interrogação feito de casas de tabuleiro.
function homeArt() {
  const d = 'M118 172C118 84 188 52 252 62C330 74 356 150 312 208C280 250 232 262 232 336';
  return `<svg viewBox="50 -8 340 490" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <g fill="none" stroke-linecap="butt"><path d="${d}" stroke="#c99a00" stroke-width="78" transform="translate(7 9)"/><path d="${d}" stroke="#0d1440" stroke-width="78"/><path d="${d}" stroke="#fff" stroke-width="64" stroke-dasharray="42 5" pathLength="567"/><path d="${d}" stroke="#ff5a4f" stroke-width="64" stroke-dasharray="42 146" stroke-dashoffset="-94" pathLength="567"/></g>
    <circle cx="239" cy="427" r="40" fill="#c99a00"/><circle cx="232" cy="418" r="40" fill="#0d1440"/><circle cx="232" cy="418" r="31" fill="#fff"/>
    <g transform="translate(118 146) scale(1.700)">${pawnShape('#54dcff')}</g><g transform="translate(262 52) scale(1.700)">${pawnShape('#2fcf7f')}</g><g transform="translate(232 404) scale(1.700)">${pawnShape('#ff9ad5')}</g></svg>`;
}

/* ---------- Telas ---------- */
function render() {
  for (const s of ['home', 'setup', 'game', 'win']) $(s).hidden = S.screen !== s;
  const g = S.game;
  $('stage').hidden = !(S.screen === 'game' && g.phase === 'result' && !moving);
  $('game').inert = !$('stage').hidden;
  if (S.screen === 'home') $('btnContinue').hidden = !g || g.phase === 'win';
  if (S.screen === 'setup') renderSetup();
  if (S.screen === 'game') { renderGame(); if (!$('stage').hidden) renderStage(); }
  if (S.screen === 'win') renderWin();
}
function go(screen) { S.screen = screen; save(); render(); scrollTo(0, 0); }

function renderSetup() {
  const { players, size } = S.setup, n = players.length;
  $('list').innerHTML = players.map((p, i) => `<div class="pl"><button data-a="look" data-i="${i}" aria-label="Trocar a cor do jogador ${i + 1}">${pawn(p.look)}</button>
    <input id="name${i}" data-i="${i}" maxlength="16" autocomplete="off" aria-label="Nome do jogador ${i + 1}" placeholder="Jogador ${i + 1}" value="${esc(p.name)}">
    <button data-a="drop" data-i="${i}" ${n <= 2 ? 'disabled' : ''} aria-label="Remover o jogador ${i + 1}">×</button></div>`).join('');
  $('btnAdd').hidden = n >= MAX;
  $('sizeOpts').innerHTML = SIZES.map(([v, tag]) => `<button data-a="size" data-v="${v}" aria-pressed="${v === size}"><b>${v}</b>casas<br>${tag}</button>`).join('');
}

function renderGame() {
  const g = S.game;
  $('btnSound').innerHTML = soundIcon(); $('btnSound').setAttribute('aria-label', S.sound ? 'Desligar o som' : 'Ligar o som');
  $('game').classList.toggle('moving', moving);
  $('total').textContent = plural(g.round.slots.length, 'palavra', 'palavras') + ' na frase';
  $('worth').innerHTML = `Valendo <b>${plural(Engine.worth(g), 'casa', 'casas')}</b>`;
  renderTiles(); renderScores(); drawBoard(); renderDock();
}
function renderTiles() {
  const g = S.game, l = g.last, now = l && l.i != null ? [g.id, g.rounds, l.i].join() : '';
  $('tiles').innerHTML = g.round.slots.map((s, i) => {
    if (s) return `<div class="tile ${s.ok ? 'ok' : 'no'} ${now && now !== popped && l.i === i ? 'pop' : ''}" style="--fs:${s.text.length > 9 ? 15 : s.text.length > 7 ? 17 : 21}px" aria-label="Palavra ${i + 1}: ${esc(s.text)}, ${s.ok ? 'certa' : 'errada, posição bloqueada'}"><i>${i + 1}</i><b>${esc(s.text)}</b></div>`;
    const sel = S.ui.sel === i && g.phase === 'word' && !S.ui.final;
    return `<button class="tile ${sel ? 'sel' : ''}" data-a="tile" data-i="${i}" aria-pressed="${sel}" aria-label="Palavra ${i + 1}" ${g.phase === 'word' ? '' : 'disabled'}><b>${i + 1}</b></button>`;
  }).join('');
  popped = now;
}
function message(g) {
  const l = g.last, me = esc(g.players[g.cur].name);
  if (!l) return ['', ''];
  const who = esc(g.players[l.by].name), t = esc(l.text || '');
  return {
    hit: ['good', `Acertou! A palavra ${l.i + 1} é “${t}”. Arrisque a resposta final ou passe a vez.`],
    miss: ['bad', `${who} errou: a palavra ${l.i + 1} não é “${t}”. Agora é ${me}.`],
    wrong: ['bad', `${who} errou: a resposta final não é “${t}”. Agora é ${me}.`],
    pass: ['', `${who} passou a vez. Agora é ${me}.`]
  }[l.type];
}
function renderDock() {
  const g = S.game, u = S.ui, p = g.players[g.cur], bonus = g.phase === 'bonus', out = g.phase === 'word' && !Engine.worth(g), dock = $('dock');
  const [c, on] = LOOKS[p.look]; dock.style.setProperty('--pc', c); dock.style.setProperty('--pon', on);
  $('whoPawn').innerHTML = pawn(p.look); $('whoName').textContent = p.name;
  const [cls, html] = message(g); $('msg').className = cls; if ($('msg').innerHTML !== html) $('msg').innerHTML = html;
  const key = [g.id, g.rounds, g.cur, Engine.used(g)].join();
  if (key !== turnKey && !bonus) { dock.classList.remove('turn'); void dock.offsetWidth; dock.classList.add('turn'); }
  turnKey = key;
  const free = Engine.free(g), locked = u.final || bonus || out;
  $('pick').hidden = u.final;
  $('pick').querySelectorAll('button').forEach(b => b.disabled = locked || !free.length);
  $('pickOut').textContent = bonus ? `Palavra ${g.last.i + 1} certa` : out ? 'Sem palavras livres' : u.sel == null ? 'Escolha a posição' : `Palavra ${u.sel + 1}`;
  $('lblText').textContent = u.final ? 'Qual é a resposta da pergunta? Você tem uma tentativa.' : bonus ? 'Você já usou sua palavra neste turno.' : out ? 'Só resta arriscar a resposta final.' : u.sel == null ? 'Toque em um número da frase ou use as setas.' : `Que palavra está na posição ${u.sel + 1}?`;
  const t = $('text'); t.disabled = !u.final && (bonus || out);
  t.placeholder = u.final ? 'Digite a resposta final' : out ? '' : 'Digite a palavra';
  const v = bonus && !u.final ? g.last.text : u.text; if (t.value !== v) t.value = v;
  $('acts').innerHTML = u.final
    ? '<button class="btn main" data-a="sendFinal" id="btnSend">CONFIRMAR RESPOSTA</button><button class="btn line" data-a="closeFinal">Voltar</button>'
    : (bonus || out ? '<button class="btn" style="background:#dfe5fb" data-a="pass">PASSAR A VEZ</button>' : '<button class="btn main" data-a="sendWord" id="btnSend">CONFIRMAR PALAVRA</button>')
      + `<button class="btn ${bonus || out ? 'main' : 'line'}" data-a="openFinal">TENTAR RESPOSTA FINAL</button>`
      + (out ? '<button class="wide" data-a="giveUp">Ninguém sabe? Revelar e trocar de frase</button>' : '');
  check();
}
// O botão de confirmar só liga com posição escolhida e texto de verdade na caixa.
const ready = () => Engine.norm(S.ui.text) !== '' && (S.ui.final || S.ui.sel != null);
function check() { const b = $('btnSend'); if (b) b.disabled = !ready(); }
function renderScores() {
  const g = S.game;
  $('scores').innerHTML = g.players.map((p, i) => `<div class="${i === g.cur && !moving ? 'on' : ''}">${pawn(p.look)}<span>${esc(p.name)}</span><b aria-label="casa ${shown[i] ?? p.pos}">${shown[i] ?? p.pos}</b></div>`).join('');
}

/* ---------- Tabuleiro ---------- */
let geo = null, shown = [];
function drawBoard() {
  const g = S.game, W = $('board').clientWidth; if (!W) return;
  const cols = W < 300 ? 6 : W < 520 ? 8 : 10, key = [g.id, cols].join();
  if (!moving) shown = g.players.map(p => p.pos);
  if (!geo || geo.key !== key) {
    const T = 40, rows = Math.ceil((g.size + 1) / cols);
    const at = k => { const r = Math.floor(k / cols), q = k % cols; return { x: (r % 2 ? cols - 1 - q : q) * T + T / 2, y: r * 50 + 28 }; };
    geo = { key, at };
    let o = `<polyline points="${Array.from({ length: g.size + 1 }, (_, i) => { const p = at(i); return `${p.x},${p.y}`; }).join(' ')}" fill="none" stroke="#0c1a5c" stroke-width="14"/>`;
    for (let i = 0; i <= g.size; i++) {
      const { x, y } = at(i), end = i === g.size, big = i % 5 === 0;
      o += `<rect x="${x - 18}" y="${y - 18}" width="36" height="36" rx="8" fill="${end ? '#ffd21f' : i === 0 ? '#0c1a5c' : big ? '#fff' : '#8ea3f5'}"/>`;
      if (end) o += `<path d="M${x - 7} ${y + 11}v-22l16 6-16 6" fill="#0d1440" stroke="#0d1440" stroke-width="2.500" stroke-linejoin="round"/>`;
      else if (i === 0) o += `<path d="M${x - 5} ${y - 7}l9 7-9 7z" fill="#fff"/>`;
      else o += `<text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#0d1440">${i}</text>`;
    }
    o += g.players.map((p, i) => `<g class="pawn" id="pawn${i}">${pawnShape(LOOKS[p.look][0])}<title>${esc(p.name)}</title></g>`).join('');
    $('board').innerHTML = `<svg viewBox="0 0 ${cols * T} ${rows * 50 + 4}" role="img" aria-label="Tabuleiro de ${g.size} casas" font-family="Rubik,sans-serif">${o}</svg>`;
  }
  placePawns();
}
function placePawns() {
  const same = {}; shown.forEach((p, i) => (same[p] = same[p] || []).push(i));
  for (const p in same) same[p].forEach((id, j) => {
    const n = same[p].length, { x, y } = geo.at(+p), cols = Math.min(4, n), dx = n === 1 ? 0 : (j % 4 - (Math.min(cols, n - Math.floor(j / 4) * 4) - 1) / 2) * (cols > 2 ? 10 : 15), dy = n > 4 ? (j < 4 ? -10 : 8) : 0;
    $('pawn' + id).style.transform = `translate(${x + dx}px,${y - 3 + dy}px) scale(${n === 1 ? .9 : n < 3 ? .72 : .52})`;
  });
}
async function finishRound() {
  const g = S.game, m = Engine.advance(g, CARDS); if (!m) return;
  S.ui = blank(); save();
  if (m.by != null && m.to > m.from) {
    moving = true; shown = g.players.map((p, i) => i === m.by ? m.from : p.pos);
    $('stage').hidden = true; $('game').inert = false; $('game').classList.add('moving');
    renderScores(); drawBoard(); $('pawn' + m.by).parentNode.append($('pawn' + m.by));
    const see = () => $('pawn' + m.by).scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    see(); await wait(500);
    for (let p = m.from + 1; p <= m.to; p++) {
      if (S.game !== g || S.screen !== 'game') { moving = false; return; }
      shown[m.by] = p; placePawns(); renderScores(); SFX.step(p - m.from); if (p % 4 === 0) see(); await wait(calm ? 60 : 270);
    }
    await wait(700); moving = false;
    if (S.game !== g || S.screen !== 'game') return;
  }
  lockUntil = Date.now() + 400;
  if (g.phase === 'win') { SFX.win(); return go('win'); }
  render(); $('mid').scrollTop = 0;
}

/* ---------- Fim da rodada e da partida ---------- */
function renderStage() {
  const g = S.game, r = g.round.result, card = CARDS[g.round.card], p = g.players[r.by];
  $('stage').innerHTML = `<div>${p ? pawn(p.look, 'p') : ''}<h1 tabindex="-1">${p ? esc(p.name) + ' acertou!' : 'Ninguém acertou'}</h1>
    <div class="q" aria-label="${esc(card.q)}">${card.q.split(/\s+/).map((w, i) => `<span class="${g.round.slots[i]?.ok ? 'k' : ''}">${esc(w)}</span>`).join('')}</div>
    <p class="a"><small>Resposta</small>${esc(card.a[0])}</p>
    ${p ? `<div class="math"><span><b>${r.total}</b>${r.total === 1 ? 'palavra' : 'palavras'}</span><b>−</b><span><b>${r.used}</b>${r.used === 1 ? 'usada' : 'usadas'}</span><b>=</b><span><b>${r.steps}</b>${r.steps === 1 ? 'casa' : 'casas'}</span></div>` : ''}
    <button class="btn" data-a="advance">${p && r.steps ? 'Avançar no tabuleiro' : 'Próxima frase'}</button></div>`;
  $('stage').querySelector('h1').focus({ preventScroll: true });
}
function renderWin() {
  const g = S.game, w = g.players[g.winner], [c, on] = LOOKS[w.look];
  $('win').style.setProperty('--pc', c); $('win').style.setProperty('--pon', on);
  $('win').innerHTML = `${pawn(w.look)}<h1 tabindex="-1">${esc(w.name)} venceu!</h1><p>${plural(g.rounds, 'frase jogada', 'frases jogadas')}</p>
    <ol>${Engine.ranking(g).map((p, i) => `<li><b>${i + 1}</b>${pawn(p.look)}<div><b>${esc(p.name)}</b><small>${plural(p.wins, 'resposta', 'respostas')}, ${plural(p.words, 'palavra certa', 'palavras certas')}</small></div><b>casa ${p.pos}</b></li>`).join('')}</ol>
    <button class="btn main" data-a="again">Jogar novamente</button><button class="btn" data-a="home">Início</button>`;
  $('win').querySelector('h1').focus({ preventScroll: true });
}

/* ---------- Ações ---------- */
function startGame(cfg) {
  if (S.game) { // frases já vistas vão para o fim do próximo baralho
    const left = new Set(S.game.deck), usedNow = CARDS.map(c => c.id).filter(i => !left.has(i));
    S.seen = [...new Set([...S.seen, ...usedNow])]; if (S.seen.length > CARDS.length * .8) S.seen = usedNow;
  }
  S.game = Engine.newGame(cfg, CARDS, S.seen); S.ui = blank(); geo = null; moving = false; go('game'); $('mid').scrollTop = 0;
}
const replay = () => { const g = S.game; startGame({ size: g.size, players: g.players }); };
const shut = () => document.querySelectorAll('dialog[open]').forEach(d => d.close());
function confirmBox(title, text, yes, fn) { shut(); $('askTitle').textContent = title; $('askText').textContent = text; $('askYes').textContent = yes; ask = fn; $('dlgAsk').showModal(); }
const setup = fn => { fn(S.setup); save(); renderSetup(); };
const freeLook = () => LOOKS.findIndex((_, i) => !S.setup.players.some(p => p.look === i));

const UI = {
  new: () => go('setup'), home: () => { shut(); go('home'); },
  continue: () => { geo = null; go('game'); },
  rules: () => { shut(); $('dlgRules').showModal(); $('dlgRules').scrollTop = 0; },
  menu: () => $('dlgMenu').showModal(), close: shut,
  askYes: () => { shut(); const f = ask; ask = null; if (f) f(); },
  restart: () => confirmBox('Reiniciar a partida?', 'Os jogadores continuam e todos os peões voltam para a largada.', 'Reiniciar', replay),
  sound: () => { S.sound = !S.sound; save(); $('btnSound').innerHTML = soundIcon(); $('btnSound').setAttribute('aria-label', S.sound ? 'Desligar o som' : 'Ligar o som'); SFX.tap(); },
  add: () => { setup(s => s.players.length < MAX && s.players.push({ look: freeLook(), name: '' })); $('name' + (S.setup.players.length - 1)).focus(); },
  drop: b => setup(s => s.players.length > 2 && s.players.splice(+b.dataset.i, 1)),
  look: b => { setup(s => { const p = s.players[+b.dataset.i], taken = s.players.filter(o => o !== p).map(o => o.look); if (taken.length >= LOOKS.length - 1) return; do p.look = (p.look + 1) % LOOKS.length; while (taken.includes(p.look)); }); document.querySelector(`[data-a=look][data-i="${b.dataset.i}"]`).focus(); },
  size: b => { setup(s => s.size = +b.dataset.v); document.querySelector('#sizeOpts [aria-pressed=true]').focus(); },
  begin: () => {
    const taken = new Set(), players = S.setup.players.map((p, i) => {
      const base = p.name.trim() || `Jogador ${i + 1}`; let name = base;
      for (let k = 2; taken.has(name.toLowerCase()); k++) name = `${base} ${k}`;
      taken.add(name.toLowerCase()); return { name, look: p.look };
    });
    const run = () => startGame({ players, size: S.setup.size });
    if (S.game && S.game.phase !== 'win') confirmBox('Começar outra partida?', 'A partida guardada neste aparelho será substituída.', 'Começar nova', run); else run();
  },
  again: replay
};
function choose(i, focus) { S.ui.sel = i; S.ui.final = false; SFX.tap(); save(); renderTiles(); renderDock(); if (focus) $('text').focus({ preventScroll: true }); }
function shift(d) {
  const f = Engine.free(S.game), k = f.indexOf(S.ui.sel); if (!f.length) return;
  choose(f[k < 0 ? (d > 0 ? 0 : f.length - 1) : (k + d + f.length) % f.length]);
}
function played(ok) { // fecha uma jogada: limpa a caixa, toca o som e protege contra toque duplo
  if (!ok) return;
  S.ui = blank(); lockUntil = Date.now() + 500; $('text').blur();
  const g = S.game, l = g.last; if (g.phase === 'result') SFX.win(); else if (l && l.type === 'hit') SFX.hit(); else if (l && l.type !== 'pass') SFX.miss(); else SFX.tap();
  save(); render(); if (innerWidth < 760) $('mid').scrollTop = 0;
}
const PLAY = {
  tile: b => { if (S.game.phase !== 'word') return; const change = S.ui.final; if (change) S.ui.text = ''; choose(+b.dataset.i, true); },
  prev: () => shift(-1), next: () => shift(1),
  sendWord: () => ready() && played(Engine.guess(S.game, CARDS, S.ui.sel, S.ui.text)),
  openFinal: () => { S.ui.final = true; S.ui.text = ''; SFX.tap(); save(); renderTiles(); renderDock(); $('text').focus({ preventScroll: true }); },
  closeFinal: () => { S.ui.final = false; S.ui.text = ''; save(); renderTiles(); renderDock(); },
  sendFinal: () => ready() && played(Engine.answer(S.game, CARDS, S.ui.text)),
  pass: () => played(Engine.pass(S.game)),
  giveUp: () => confirmBox('Trocar de frase?', 'A frase e a resposta serão reveladas e ninguém avança.', 'Revelar', () => played(Engine.giveUp(S.game))),
  advance: finishRound
};
function act(a, b) {
  if (UI[a]) return UI[a](b);
  if (!PLAY[a] || moving || S.screen !== 'game' || Date.now() < lockUntil) return;
  PLAY[a](b);
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a, b); });
document.addEventListener('input', e => {
  if (e.target.id === 'text') { S.ui.text = e.target.value; check(); save(); }
  else if (e.target.dataset.i) { S.setup.players[+e.target.dataset.i].name = e.target.value; save(); }
});
$('text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && !e.repeat) { e.preventDefault(); act(S.ui.final ? 'sendFinal' : 'sendWord'); } });
const ro = new ResizeObserver(() => { if (S.screen === 'game' && S.game && S.game.phase !== 'win') drawBoard(); });
ro.observe($('board'));

/* ---------- Início ---------- */
function boot(d) {
  let old = d && d.setup ? d : null;
  if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* começa do zero */ }
  if (old && old.setup) S = { ...S, ...old };
  if (!S.game && (S.screen === 'game' || S.screen === 'win')) S.screen = 'home';
  if (S.game && S.game.phase === 'win' && S.screen === 'game') S.screen = 'win';
  $('homeArt').innerHTML = homeArt();
  render();
}
window.claude?.hot?.snapshot(() => S);
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
}
