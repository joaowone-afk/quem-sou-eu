let ctx: AudioContext | null = null;
let enabled = true;
export const setSound = (on: boolean) => { enabled = on; };

function audio(): AudioContext | null {
  if (!enabled) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'triangle', vol = 0.12) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(at: number, dur: number, freq: number, vol = 0.15) {
  const c = audio();
  if (!c) return;
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();
  src.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(c.currentTime + at);
}

const whistle = (at: number) => [587, 740, 880].forEach((f) => tone(f, at, 0.5, 'sawtooth', 0.025));

export const sfx = {
  card: () => noise(0, 0.12, 2600, 0.3),
  /** um "tchu" por vagão e um apito no fim */
  claim: (wagons: number) => {
    for (let i = 0; i < wagons; i++) noise(i * 0.09, 0.08, 500 + i * 60, 0.5);
    whistle(wagons * 0.09 + 0.05);
  },
  ticket: () => [660, 880].forEach((f, i) => tone(f, i * 0.09, 0.2)),
  done: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.35)),
  turn: () => tone(520, 0, 0.18, 'sine', 0.12),
  error: () => { tone(180, 0, 0.16, 'square', 0.05); tone(140, 0.1, 0.2, 'square', 0.05); },
  alert: () => [880, 660, 880, 660].forEach((f, i) => tone(f, i * 0.16, 0.2, 'triangle', 0.12)),
  win: () => {
    [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.4));
    whistle(1.25);
  },
};
