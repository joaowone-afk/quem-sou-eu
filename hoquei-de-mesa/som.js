// Sons sintetizados na hora (Web Audio), sem arquivos. O volume e o timbre seguem a força da batida.
(function (raiz) {
  'use strict';
  let ctx, saida, ruido, ar, ligado = true;

  function iniciar() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const AC = raiz.AudioContext || raiz.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    saida = ctx.createGain(); saida.gain.value = ligado ? 0.8 : 0; saida.connect(ctx.destination);
    ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const a = ruido.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    // Ventilador da mesa
    const f = ctx.createBufferSource(); f.buffer = ruido; f.loop = true;
    const p = ctx.createBiquadFilter(); p.type = 'bandpass'; p.frequency.value = 420; p.Q.value = 0.5;
    ar = ctx.createGain(); ar.gain.value = 0;
    f.connect(p).connect(ar).connect(saida); f.start();
  }

  function envelope(vol, dur, atraso = 0) {
    const g = ctx.createGain(), t = ctx.currentTime + atraso;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(saida);
    return [g, t];
  }
  function tom(freq, vol, dur, tipo = 'sine', atraso = 0) {
    const [g, t] = envelope(vol, dur, atraso), o = ctx.createOscillator();
    o.type = tipo; o.frequency.value = freq; o.connect(g); o.start(t); o.stop(t + dur);
  }
  function estalo(freq, vol, dur) {
    const [g, t] = envelope(vol, dur), s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = ruido; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    s.connect(f).connect(g); s.start(t, Math.random()); s.stop(t + dur);
  }

  raiz.Som = {
    iniciar,
    ligar(v) { ligado = v; if (saida) saida.gain.value = v ? 0.8 : 0; },
    ventilador(v) { if (ar) ar.gain.setTargetAtTime(v ? 0.05 : 0, ctx.currentTime, 0.3); },
    batida(tipo, v) {
      if (!ctx || !ligado) return;
      const k = Math.min(1, v / 7), vol = 0.05 + 0.55 * k;
      const f = tipo === 'rebatedor' ? 1500 : 760;
      estalo(f * 2, vol, 0.03 + 0.02 * k);
      tom(f * (0.95 + Math.random() * 0.1), vol * 0.55, 0.07);
      tom(f * 2.63, vol * 0.2, 0.035);
      if (tipo !== 'rebatedor') tom(150, vol * 0.5, 0.09);
    },
    gol(feliz) {
      if (!ctx || !ligado) return;
      estalo(300, 0.7, 0.25); tom(95, 0.7, 0.3);
      (feliz ? [523, 659, 784, 1047] : [392, 330, 262]).forEach((f, i) => tom(f, 0.16, 0.28, 'triangle', 0.18 + i * 0.1));
    },
    fim(feliz) {
      if (!ctx || !ligado) return;
      (feliz ? [523, 523, 659, 784, 659, 784, 1047] : [392, 370, 330, 262]).forEach((f, i) => tom(f, 0.18, 0.35, 'triangle', 0.5 + i * 0.13));
    },
  };
})(globalThis);
