{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEY = 'resposta-sem-pergunta-v1', MAX = 8;
const SIZES = [[40, 'Rápida'], [80, 'Clássica'], [120, 'Longa']];
// [cor do peão, cor do texto sobre ela]
const LOOKS = [['#ff5a4f', '#0d1440'], ['#2fcf7f', '#0d1440'], ['#ff9ad5', '#0d1440'], ['#ffa126', '#0d1440'], ['#54dcff', '#0d1440'], ['#6b3fd1', '#fff'], ['#ffffff', '#0d1440'], ['#1d2333', '#fff']];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---------- Estado e gravação ---------- */
const blank = () => ({ text: '' }); // o que está digitado
let S = { screen: 'home', setup: { players: [{ look: 0, name: '' }, { look: 1, name: '' }], size: 80 }, game: null, ui: blank(), seen: [], pack: 2, sound: true };
let moving = false, map = false, lockUntil = 0, ask = null, turnKey = '', popped = '';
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
  $('game').classList.toggle('moving', moving); $('game').classList.toggle('map', map);
  $('btnMap').textContent = map ? 'Voltar à frase' : 'Ver tabuleiro';
  $('total').textContent = plural(g.round.slots.length, 'palavra', 'palavras') + ' na frase';
  $('worth').innerHTML = `<b>${Engine.worth(g)}</b> ${Engine.worth(g) === 1 ? 'escondida' : 'escondidas'}`;
  renderTiles(); drawBoard(); renderScores(); renderDock();
}
function renderTiles() {
  const g = S.game, l = g.last, now = l && l.type === 'reveal' ? [g.id, g.rounds, l.i].join() : '', w = Engine.words(CARDS[g.round.card]);
  $('tiles').innerHTML = g.round.slots.map((s, i) => s
    ? `<div class="tile ok ${now && now !== popped && l.i === i ? 'pop' : ''}"><b>${esc(w[i])}</b></div>`
    : `<button class="tile" data-a="tile" data-i="${i}" aria-label="Carta ${i + 1}, palavra escondida" ${g.phase === 'pick' ? '' : 'disabled'}><b aria-hidden="true">?</b></button>`).join('');
  popped = now;
}
function message(g) {
  const l = g.last, me = esc(g.players[g.cur].name);
  if (!l) return ['', ''];
  const who = esc(g.players[l.by].name);
  return {
    reveal: ['good', `Apareceu “${esc(Engine.words(CARDS[g.round.card])[l.i])}”. Qual é a resposta, ${me}?`],
    wrong: ['bad', `${who} errou: a resposta não é “${esc(l.text)}”. Agora é ${me}.`],
    pass: ['', `${who} passou a vez. Agora é ${me}.`]
  }[l.type];
}
function renderDock() {
  const g = S.game, p = g.players[g.cur], pick = g.phase === 'pick', out = !Engine.worth(g), dock = $('dock');
  const [c, on] = LOOKS[p.look]; dock.style.setProperty('--pc', c); dock.style.setProperty('--pon', on);
  $('whoPawn').innerHTML = pawn(p.look); $('whoName').textContent = p.name;
  const [cls, html] = message(g); $('msg').className = cls; if ($('msg').innerHTML !== html) $('msg').innerHTML = html;
  const key = [g.id, g.rounds, g.cur].join();
  if (key !== turnKey) { dock.classList.remove('turn'); void dock.offsetWidth; dock.classList.add('turn'); }
  turnKey = key;
  $('lblText').textContent = pick ? 'Toque em uma carta para revelar uma palavra.' : out ? 'A frase está toda à mostra. Qual é a resposta?' : 'Qual é a resposta da pergunta? Você tem um palpite.';
  const t = $('text'); t.disabled = pick; t.placeholder = pick ? 'Primeiro, revele uma palavra' : 'Digite a resposta';
  if (t.value !== S.ui.text) t.value = S.ui.text;
  $('acts').innerHTML = `<button class="btn main" data-a="send" id="btnSend">CONFIRMAR RESPOSTA</button><button class="btn line" data-a="pass" ${pick ? 'disabled' : ''}>PASSAR A VEZ</button>`
    + (out ? '<button class="wide" data-a="giveUp">Ninguém sabe? Ver a resposta e trocar de frase</button>' : '');
  check();
}
const ready = () => S.game.phase === 'answer' && Engine.norm(S.ui.text) !== '';
function check() { const b = $('btnSend'); if (b) b.disabled = !ready(); }
function renderScores() {
  const g = S.game;
  $('scores').innerHTML = g.players.map((p, i) => `<div class="${i === g.cur && !moving ? 'on' : ''}">${pawn(p.look)}<span>${esc(p.name)}</span><b aria-label="casa ${shown[i] ?? p.pos}">${shown[i] ?? p.pos}</b></div>`).join('');
}

/* ---------- Tabuleiro ---------- */
let geo = null, shown = [];
function drawBoard() {
  const g = S.game, W = $('board').clientWidth;
  const cols = W < 300 ? 6 : W < 520 ? 8 : 10, key = [g.id, cols].join();
  if (!moving) shown = g.players.map(p => p.pos);
  if (!W) return; // no celular o tabuleiro fica fechado durante a rodada
  if (!geo || geo.key !== key) {
    const T = 40, rows = Math.ceil((g.size + 1) / cols);
    const at = k => { const r = Math.floor(k / cols), q = k % cols; return { x: (r % 2 ? cols - 1 - q : q) * T + T / 2, y: r * 50 + 28 }; };
    geo = { key, at };
    let o = `<polyline points="${Array.from({ length: g.size + 1 }, (_, i) => { const p = at(i); return `${p.x},${p.y}`; }).join(' ')}" fill="none" stroke="#17596a" stroke-width="6"/>`;
    for (let i = 0; i <= g.size; i++) {
      const { x, y } = at(i), end = i === g.size, big = i % 5 === 0;
      o += `<circle cx="${x}" cy="${y}" r="${end || i === 0 ? 18 : 15}" fill="${end ? '#ffd21f' : i === 0 ? '#fff' : big ? '#2f9e8f' : '#17596a'}"/>`;
      if (end) o += `<path d="M${x - 7} ${y + 11}v-22l16 6-16 6" fill="#0d1440" stroke="#0d1440" stroke-width="2.500" stroke-linejoin="round"/>`;
      else if (i === 0) o += `<path d="M${x - 5} ${y - 7}l9 7-9 7z" fill="#0d1440"/>`;
      else o += `<text x="${x}" y="${y + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${i}</text>`;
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
  S.ui = blank(); map = false; save();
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
    <div class="q" aria-label="${esc(card.q)}">${card.q.split(/\s+/).map((w, i) => `<span class="${g.round.slots[i] ? 'k' : ''}">${esc(w)}</span>`).join('')}</div>
    <p class="a"><small>Resposta</small>${esc(card.a[0])}</p>
    ${p ? `<div class="math"><span><b>${r.total}</b>${r.total === 1 ? 'palavra' : 'palavras'}</span><b>−</b><span><b>${r.used}</b>${r.used === 1 ? 'revelada' : 'reveladas'}</span><b>=</b><span><b>${r.steps}</b>${r.steps === 1 ? 'casa' : 'casas'}</span></div>` : ''}
    <button class="btn" data-a="advance">${p && r.steps ? 'Avançar no tabuleiro' : 'Próxima frase'}</button></div>`;
  $('stage').querySelector('h1').focus({ preventScroll: true });
}
function renderWin() {
  const g = S.game, w = g.players[g.winner], [c, on] = LOOKS[w.look];
  $('win').style.setProperty('--pc', c); $('win').style.setProperty('--pon', on);
  $('win').innerHTML = `${pawn(w.look)}<h1 tabindex="-1">${esc(w.name)} venceu!</h1><p>${plural(g.rounds, 'frase jogada', 'frases jogadas')}</p>
    <ol>${Engine.ranking(g).map((p, i) => `<li><b>${i + 1}</b>${pawn(p.look)}<div><b>${esc(p.name)}</b><small>${plural(p.wins, 'resposta', 'respostas')}</small></div><b>casa ${p.pos}</b></li>`).join('')}</ol>
    <button class="btn main" data-a="again">Jogar novamente</button><button class="btn" data-a="home">Início</button>`;
  $('win').querySelector('h1').focus({ preventScroll: true });
}

/* ---------- Ações ---------- */
function startGame(cfg) {
  if (S.game) { // frases já vistas vão para o fim do próximo baralho
    const left = new Set(S.game.deck), usedNow = CARDS.map(c => c.id).filter(i => !left.has(i));
    S.seen = [...new Set([...S.seen, ...usedNow])]; if (S.seen.length > CARDS.length * .8) S.seen = usedNow;
  }
  S.game = Engine.newGame(cfg, CARDS, S.seen); S.ui = blank(); geo = null; moving = map = false; go('game'); $('mid').scrollTop = 0;
}
const replay = () => { const g = S.game; startGame({ size: g.size, players: g.players }); };
const shut = () => document.querySelectorAll('dialog[open]').forEach(d => d.close());
function confirmBox(title, text, yes, fn) { shut(); $('askTitle').textContent = title; $('askText').textContent = text; $('askYes').textContent = yes; ask = fn; $('dlgAsk').showModal(); }
const setup = fn => { fn(S.setup); save(); renderSetup(); };
const freeLook = () => LOOKS.findIndex((_, i) => !S.setup.players.some(p => p.look === i));

const UI = {
  new: () => go('setup'), home: () => { shut(); go('home'); },
  continue: () => { geo = null; map = false; go('game'); },
  rules: () => { shut(); $('dlgRules').showModal(); $('dlgRules').scrollTop = 0; },
  map: () => { map = !map; SFX.tap(); renderGame(); $('mid').scrollTop = 0; if (map) $('pawn' + S.game.cur)?.scrollIntoView({ block: 'center' }); },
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
function played(ok) { // fecha uma jogada: limpa a caixa, toca o som e protege contra toque duplo
  if (!ok) return;
  S.ui = blank(); lockUntil = Date.now() + 500; $('text').blur();
  const g = S.game, l = g.last; if (g.phase === 'result') SFX.win(); else if (l && l.type === 'reveal') SFX.hit(); else if (l && l.type !== 'pass') SFX.miss(); else SFX.tap();
  save(); render(); if (innerWidth < 760 && (!l || l.type !== 'reveal')) $('mid').scrollTop = 0;
}
const PLAY = {
  tile: b => {
    played(Engine.reveal(S.game, +b.dataset.i));
    if (matchMedia('(pointer:fine)').matches) $('text').focus({ preventScroll: true }); // no celular o teclado cobriria a palavra
  },
  send: () => ready() && played(Engine.answer(S.game, CARDS, S.ui.text)),
  pass: () => played(Engine.pass(S.game)),
  giveUp: () => confirmBox('Trocar de frase?', 'A resposta será revelada e ninguém avança.', 'Ver a resposta', () => played(Engine.giveUp(S.game))),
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
$('text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && !e.repeat) { e.preventDefault(); act('send'); } });
const ro = new ResizeObserver(() => { if (S.screen === 'game' && S.game && S.game.phase !== 'win') drawBoard(); });
ro.observe($('board'));

/* ---------- Início ---------- */
function boot(d) {
  let old = d && d.setup ? d : null;
  if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* começa do zero */ }
  if (old && old.setup) S = { ...S, ...old, ui: { text: old.ui?.text || '' } };
  if (old && old.setup && old.pack !== 2) { S.pack = 2; S.seen = []; S.game = null; } // gravado com as frases antigas
  if (!SIZES.some(([v]) => v === S.setup.size)) S.setup.size = 80;
  if (!S.game && (S.screen === 'game' || S.screen === 'win')) S.screen = 'home';
  if (S.game && S.game.phase === 'win' && S.screen === 'game') S.screen = 'win';
  $('homeArt').innerHTML = homeArt();
  render();
}
window.claude?.hot?.snapshot(() => S);
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
}
