/* Sincronia: agir juntos, muitas vezes sem combinar. */
{
const game = category('sincronia', '🤝 Sincronia');

/* Dois botões grandes; chama fn(jogador). No computador: A e L. */
function pair(text, fn) {
  const b = both((z, p) => btn(z, text, () => fn(p), 'big huge'));
  onKey = (k, down) => { if (down && (k === 'a' || k === 'l')) fn(k === 'a' ? 0 : 1); };
  return b;
}

game('🎯', 'Mesmo instante', 'Contem juntos e toquem no MESMO instante. Acertem 3 vezes.', 30, (done, L) => {
  const win = Math.max(110, 250 - L * 40), ok = score(3, done, 'Acertos');
  let taps = [null, null];
  const info = both(z => el(z, 'h2', '', '3, 2, 1…'));
  const b = pair('JÁ!', p => {
    if (taps[p] !== null) return;
    taps[p] = performance.now(); b[p].disabled = true; beep(400 + p * 120, .08);
    if (taps[1 - p] === null) return;
    const gap = Math.round(Math.abs(taps[0] - taps[1]));
    info.forEach(h => h.textContent = gap <= win ? `Boa! ${gap} ms` : `${gap} ms (máx. ${win})`);
    if (gap <= win) { good(9); ok(); } else bad();
    later(() => { taps = [null, null]; b.forEach(x => x.disabled = false); }, 600);
  });
});

game('🪚', 'Serrote', 'Revezem: um toca, depois o outro. Fora de vez, o serrote emperra.', 14, (done, L) => {
  const ok = score(36 + L * 8, done, 'Tronco');
  let turn = rand(2), b;
  const paint = () => b.forEach((x, p) => { x.textContent = p === turn ? 'PUXA! 🪚' : 'espera…'; x.style.opacity = p === turn ? 1 : .45; });
  b = pair('', p => {
    if (p !== turn) { bad(); return ok(-3); }
    turn = 1 - turn; beep(220 + p * 60, .05, 'square'); paint(); ok();
  });
  paint();
});

game('✋', 'Solta junto', 'Segurem os botões. Quando ficar VERDE, soltem ao mesmo tempo.', 35, (done) => {
  const ok = score(3, done, 'Acertos');
  const held = [false, false], off = [0, 0];
  let state = 'wait', timer = 0;
  const info = both(z => el(z, 'h2', '', 'Segurem os dois'));
  const show = (t, c) => info.forEach(h => { h.textContent = t; h.style.color = c || ''; });
  const reset = t => { state = 'wait'; clearTimeout(timer); off[0] = off[1] = 0; if (t) show(t); };
  both((z, p) => {
    const b = el(z, 'button', 'big huge', 'SEGURE');
    b.onpointerdown = e => {
      e.preventDefault(); held[p] = true; b.textContent = '✊';
      if (held[0] && held[1] && state === 'wait') {
        state = 'armed'; show('Calma…');
        timer = setTimeout(() => { state = 'go'; show('SOLTEM!', '#5dff9a'); beep(880, .2); }, between(900, 3000));
        timers.push(timer);
      }
    };
    b.onpointerup = b.onpointercancel = b.onpointerleave = () => {
      if (!held[p]) return;
      held[p] = false; b.textContent = 'SEGURE';
      if (state === 'armed') { bad(); reset('Cedo demais!'); }
      else if (state === 'go') {
        off[p] = performance.now();
        if (off[1 - p]) {
          const gap = Math.round(Math.abs(off[0] - off[1]));
          if (gap <= 220) { good(9); ok(); reset(`Juntos! ${gap} ms`); } else { bad(); reset(`${gap} ms de diferença`); }
        }
      }
    };
  });
});

game('⏱️', 'Relógio interno', 'Um toca após uns 3 s; o outro, mais 3 s depois. Sem contar alto!', 35, (done) => {
  const ok = score(2, done, 'Acertos');
  let first = 0, t0 = 0, turn = 0;
  const info = both(z => el(z, 'h2'));
  const begin = () => { turn = 0; t0 = performance.now(); info.forEach((h, p) => h.textContent = p === first ? 'Toque aos 3 segundos' : 'Espere a sua vez'); beep(700); };
  pair('AGORA', p => {
    if (!t0) return;
    if (p !== (turn ? 1 - first : first)) return;
    if (!turn) { turn = 1; info[p].textContent = 'Agora é com a dupla'; info[1 - p].textContent = 'Toque 3 s depois!'; return good(); }
    const t = (performance.now() - t0) / 1000;
    t0 = 0;
    const text = `Total: ${t.toFixed(1).replace('.', ',')} s (meta 6)`;
    if (Math.abs(t - 6) <= .8) { good(9); ok(); } else bad();
    info.forEach(h => h.textContent = text);
    first = 1 - first; later(begin, 1200);
  });
  later(begin, 800);
});

game('🚶', 'Marcha', 'Toquem alternados num ritmo constante, como quem marcha. 14 passos.', 30, (done, L) => {
  const ok = score(14 + L * 2, done, 'Passos');
  let turn = 0, last = 0, beat = 0;
  pair('👟', p => {
    const now = performance.now(), gap = now - last;
    if (p !== turn) return;
    turn = 1 - turn; last = now;
    if (beat && Math.abs(gap - beat) > beat * .3) { bad(); beat = 0; return ok(-99); }
    if (gap < 1500) beat = beat ? beat * .7 + gap * .3 : gap;
    beep(turn ? 300 : 360, .07); ok();
  });
});

game('🤫', 'Silêncio total', 'Sem falar nem sinalizar: joguem todos os números em ordem crescente.', 45, (done, L) => {
  const size = 3 + Math.min(L, 2), ok = score(2, done, 'Rodadas'), miss = strikes(3, done);
  const deal = () => {
    wipe();
    const all = sample(range(100, 1), size * 2), hands = [all.slice(0, size), all.slice(size)].map(h => h.sort((a, b) => a - b));
    const views = both(z => ({ pile: code(z, '—'), hand: null }));
    const paint = () => both((z, p) => views[p].hand.textContent = hands[p].length ? `Jogar ${hands[p][0]}  (${hands[p].length} na mão)` : 'Sem cartas');
    both((z, p) => views[p].hand = btn(z, '', () => {
      if (!hands[p].length) return;
      const card = hands[p].shift();
      views.forEach(v => v.pile.textContent = card);
      if (hands[1 - p].some(c => c < card)) { freeze(); miss(); return later(deal, 800); }
      good(card / 10); paint();
      if (!hands[0].length && !hands[1].length && ok() < 2) later(deal, 700);
    }, 'big huge'));
    ok(0); paint();
  };
  deal();
});

game('💞', 'Telepatia', 'Sem falar: escolham a MESMA resposta. Acertem 3.', 40, (done) => {
  const Q = [['🏖️ Praia', '⛰️ Serra', '🏙️ Cidade', '🏕️ Mato'], ['🍕 Pizza', '🍣 Sushi', '🍔 Lanche', '🍝 Massa'], ['🐶 Cão', '🐱 Gato', '🐦 Ave', '🐠 Peixe'],
    ['🔴 Vermelho', '🔵 Azul', '🟢 Verde', '🟡 Amarelo'], ['☀️ Verão', '❄️ Inverno', '🌸 Primavera', '🍂 Outono'], ['1', '2', '3', '4'],
    ['🎬 Filme', '📚 Livro', '🎮 Jogo', '🎵 Música'], ['☕ Café', '🧃 Suco', '🥤 Refri', '💧 Água'], ['⬆️', '⬇️', '⬅️', '➡️']];
  const ok = score(3, done, 'Sintonias'), deck = shuffle(Q);
  let at = 0, choice = [null, null];
  const ask = () => {
    wipe(); choice = [null, null];
    const q = deck[at++ % deck.length];
    const info = both((z, p) => {
      const h = el(z, 'h2', '', 'Pensem igual…');
      const cells = grid(z, 2, q, i => {
        if (choice[p] !== null) return;
        choice[p] = i; cells.forEach(c => c.disabled = true); h.textContent = 'Escolhido! 🤫'; beep(500, .05);
        if (choice[1 - p] === null) return;
        const same = choice[0] === choice[1];
        info.forEach((x, n) => x.textContent = same ? 'Sintonia! 💞' : `A dupla escolheu ${q[choice[1 - n]]}`);
        if (same) { good(9); if (ok() < 3) later(ask, 800); } else { bad(); later(ask, 1300); }
      }, { w: 140 });
      return h;
    });
    ok(0);
  };
  ask();
});

game('🖐️', 'Dedos da sorte', 'Sem falar: escolham números que somados dêem a meta. Acertem 3.', 45, (done) => {
  const ok = score(3, done, 'Acertos');
  let choice = [null, null];
  const ask = () => {
    wipe(); choice = [null, null];
    const goal = 2 + rand(7);
    const info = both((z, p) => {
      el(z, 'h2', '', `Soma: ${goal}`);
      const h = say(z, 'Escolha de 0 a 5');
      const cells = grid(z, 3, range(6), i => {
        if (choice[p] !== null) return;
        choice[p] = i; cells.forEach(c => c.disabled = true); beep(500, .05);
        if (choice[1 - p] === null) return;
        const sum = choice[0] + choice[1];
        info.forEach(x => x.textContent = `${choice[0]} + ${choice[1]} = ${sum}`);
        if (sum === goal) { good(9); if (ok() < 3) later(ask, 800); } else { bad(); later(ask, 1100); }
      });
      return h;
    });
    ok(0);
  };
  ask();
});

game('🎼', 'Chuva de notas', 'Toque quando a sua nota chegar na linha. A dupla pode errar 4 vezes.', 40, (done, L) => {
  const A = arena({ onDown: p => hit(p) }), total = 20 + L * 4, ok = score(total, done, 'Notas'), miss = strikes(5, done);
  const speed = (A.H / 2) * (.55 + L * .08), lineY = [46, A.H - 46];
  const notes = range(total + 4).map(i => ({ p: rand(2), t: 1.4 + i * (1.05 - Math.min(L, 3) * .1), gone: false }));
  let time = 0;
  function hit(p) {
    const n = notes.find(n => !n.gone && n.p === p && Math.abs(n.t - time) < .2);
    if (n) { n.gone = true; beep(p ? 523 : 659, .12); ok(); } else miss();
  }
  onKey = (k, down) => { if (down && (k === 'a' || k === 'l')) hit(k === 'a' ? 0 : 1); };
  loop(dt => {
    time += dt; cls();
    lineY.forEach(y => line({ x: 20, y }, { x: A.W - 20, y }, '#ffffff99', 6));
    for (const n of notes) {
      if (n.gone) continue;
      if (time - n.t > .2) { n.gone = true; miss(); continue; }
      const d = (n.t - time) * speed, y = n.p ? lineY[1] - d : lineY[0] + d;
      if (n.p ? y > A.bottom : y < A.top) emoji('🎵', A.W / 2, y, 34);
    }
  });
});
}
