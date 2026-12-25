/** Efeitos sonoros sintetizados. Navegadores só liberam áudio depois do primeiro toque. */
let ctx: AudioContext | null = null;
addEventListener('pointerdown', () => {
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* sem áudio */ }
}, { passive: true });

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'triangle', gain = 0.16, to = freq) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur);
}
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* sem suporte */ } };

export const sfx = {
  scan: () => { tone(880, 0, 0.1, 'square', 0.08); tone(1320, 0.1, 0.16, 'square', 0.08); buzz(80); },
  timeUp: () => { [0, 0.22, 0.44].forEach((d) => tone(1000, d, 0.16, 'square', 0.12)); buzz([200, 80, 200]); },
  hit: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3)); buzz(60); },
  miss: () => { tone(300, 0, 0.6, 'sawtooth', 0.12, 80); buzz(250); },
  steal: () => { tone(200, 0, 0.35, 'sawtooth', 0.12, 900); [700, 933, 1244].forEach((f, i) => tone(f, 0.35 + i * 0.1, 0.25)); buzz([60, 40, 120]); },
  coin: () => { tone(988, 0, 0.09, 'square', 0.08); tone(1319, 0.09, 0.4, 'square', 0.08); },
  bet: () => { tone(440, 0, 0.12, 'square', 0.1); tone(660, 0.14, 0.12, 'square', 0.1); tone(440, 0.28, 0.2, 'square', 0.1); },
  win: () => { [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.32)); buzz([100, 60, 100, 60, 300]); },
};
