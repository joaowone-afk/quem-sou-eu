// Efeitos sintetizados na hora (Web Audio): nenhum arquivo de som para baixar.
let ctx: AudioContext | null = null, on = true;
export const setSound = (v: boolean) => { on = v; };

function tone(freq: number, at: number, len: number, gain = 0.1, type: OscillatorType = 'sine', to = freq) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + len + 0.02);
}
function paper(at: number, len: number, gain = 0.16) {
  const n = Math.floor(ctx!.sampleRate * len), b = ctx!.createBuffer(1, n, ctx!.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / n) * Math.PI) ** 2;
  const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.7; g.gain.value = gain;
  s.connect(f).connect(g).connect(ctx!.destination); s.start(ctx!.currentTime + at);
}
const SOUNDS = {
  tap: () => tone(520, 0, 0.07, 0.05, 'triangle', 420),
  page: () => paper(0, 0.28),
  confirm: () => { tone(523, 0, 0.16, 0.08, 'triangle'); tone(784, 0.09, 0.26, 0.08, 'triangle'); },
  deal: () => [0, 1, 2, 3].forEach((i) => paper(i * 0.09, 0.1, 0.12)),
  hop: () => tone(430, 0, 0.1, 0.07, 'triangle', 680),
  reveal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.5, 0.06)),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.55, 0.08, 'triangle')),
};
export function play(name: keyof typeof SOUNDS) {
  if (!on) return;
  try { ctx ??= new AudioContext(); void ctx.resume(); SOUNDS[name](); } catch { /* sem áudio */ }
}
