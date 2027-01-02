// Efeitos sonoros sintetizados com Web Audio (sem arquivos externos).
let ctx; let out;
let volume = 0.6;

export function setVolume(v) { volume = v; if (out) out.gain.value = v; }
/** Precisa ser chamado dentro de um gesto do usuário. */
export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createGain();
      out.gain.value = volume;
      const limiter = ctx.createDynamicsCompressor();
      out.connect(limiter).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { /* sem áudio neste aparelho */ }
}

function tone(freq, at, length, { type = 'triangle', gain = 0.25, to } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + length + 0.02);
}
function noise(at, length, { gain = 0.3, freq = 1800, q = 1 } = {}) {
  const t = ctx.currentTime + at;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(out);
  src.start(t);
}
const tune = (notes, step, options) => notes.forEach((n, i) => n && tone(n, i * step, step * 2.2, options));

const SOUNDS = {
  click: () => tone(620, 0, 0.06, { gain: 0.12, type: 'square' }),
  dice: () => { for (let i = 0; i < 9; i++) noise(i * 0.085 + Math.random() * 0.04, 0.06, { gain: 0.7 - i * 0.06, freq: 1500 + Math.random() * 1600, q: 3 }); },
  step: () => tone(430 + Math.random() * 90, 0, 0.07, { gain: 0.14 }),
  gain: () => { tune([988, 1319], 0.07, { gain: 0.22, type: 'square' }); noise(0.02, 0.12, { freq: 6500, gain: 0.25 }); },
  pay: () => tone(360, 0, 0.22, { to: 170, gain: 0.25 }),
  buy: () => { noise(0, 0.09, { freq: 3000, gain: 0.5 }); tune([523, 659, 784, 1047], 0.075, { gain: 0.22 }); },
  build: () => { for (const i of [0, 1, 2]) { noise(i * 0.13, 0.05, { freq: 900, gain: 0.8, q: 4 }); tone(190, i * 0.13, 0.06, { gain: 0.3 }); } tone(880, 0.42, 0.3); },
  card: () => { noise(0, 0.16, { freq: 2600, gain: 0.35 }); tone(740, 0.12, 0.25, { gain: 0.16 }); },
  auction: () => { noise(0, 0.06, { freq: 700, gain: 1, q: 3 }); noise(0.2, 0.06, { freq: 700, gain: 1, q: 3 }); },
  bid: () => tone(700, 0, 0.1, { gain: 0.18, to: 900 }),
  jail: () => { noise(0, 0.3, { freq: 420, gain: 1, q: 5 }); tune([220, 196, 147], 0.16, { type: 'sawtooth', gain: 0.14 }); },
  trade: () => tune([659, 784, 988], 0.09),
  error: () => tone(170, 0, 0.16, { type: 'square', gain: 0.12 }),
  turn: () => tune([587, 880], 0.1, { gain: 0.16 }),
  bankrupt: () => tune([392, 370, 349, 330, 262, 0, 131], 0.17, { type: 'sawtooth', gain: 0.16 }),
  win: () => { tune([523, 523, 523, 659, 784, 0, 659, 784, 1047, 0, 1047], 0.13, { type: 'square', gain: 0.16 }); tune([262, 0, 262, 330, 392, 0, 330, 392, 523], 0.13, { gain: 0.25 }); },
};
export function play(name) {
  if (!ctx || !volume || ctx.state !== 'running') return;
  try { SOUNDS[name]?.(); } catch { /* som é opcional */ }
}
