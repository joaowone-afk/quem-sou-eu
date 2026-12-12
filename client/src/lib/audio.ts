/**
 * Efeitos sonoros gerados com Web Audio API (sem arquivos externos).
 * Navegadores móveis só liberam áudio após um toque do usuário: `unlockAudio` é
 * chamado no primeiro toque em qualquer lugar da página.
 */
let ctx: AudioContext | null = null;
let enabled = localStorage.getItem('qse:sound') !== 'off';

type Listener = (on: boolean) => void;
const listeners = new Set<Listener>();

export const isSoundOn = () => enabled;
export function setSound(on: boolean) {
  enabled = on;
  localStorage.setItem('qse:sound', on ? 'on' : 'off');
  listeners.forEach((l) => l(on));
  if (on) beep(880, 0.08);
}
export function onSoundChange(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function getCtx(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

export function unlockAudio() {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  // toca um buffer silencioso — necessário no iOS Safari
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
}

function tone(freq: number, start: number, length: number, type: OscillatorType = 'sine', gain = 0.25) {
  const c = getCtx();
  if (!c || !enabled) return;
  if (c.state === 'suspended') void c.resume();
  const t = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export function beep(freq = 880, length = 0.12) {
  tone(freq, 0, length, 'square', 0.12);
}

export const sfx = {
  /** contagem regressiva de 5 s (preparação / coloque na testa) */
  countdown: () => beep(880, 0.12),
  /** contagem de 10 s da apresentação geral */
  showcaseTick: () => beep(660, 0.08),
  /** bip durante a revelação de 5 s */
  revealTick: () => beep(1320, 0.1),
  go: () => {
    tone(1046, 0, 0.12, 'square', 0.12);
    tone(1568, 0.1, 0.25, 'square', 0.12);
  },
  /** jogador acertou */
  success: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.3)),
  /** passagem de turno */
  transition: () => {
    tone(392, 0, 0.14, 'triangle', 0.25);
    tone(587, 0.12, 0.2, 'triangle', 0.25);
  },
  /** pergunta feita */
  question: () => {
    tone(740, 0, 0.1, 'sine', 0.3);
    tone(988, 0.09, 0.16, 'sine', 0.3);
  },
  answer: () => tone(1200, 0, 0.06, 'sine', 0.2),
  /** sininho: acabou a contagem, pode tirar o celular da testa */
  bell: () => {
    [1568, 2093].forEach((f, i) => {
      tone(f, i * 0.16, 1.1, 'sine', 0.35);
      tone(f * 2.76, i * 0.16, 0.5, 'sine', 0.06); // harmônico metálico
    });
  },
  /** fim de jogo */
  victory: () => {
    const notes = [523, 659, 784, 1046, 784, 1046, 1318];
    notes.forEach((f, i) => tone(f, i * 0.13, i === notes.length - 1 ? 0.6 : 0.18, 'square', 0.12));
    notes.forEach((f, i) => tone(f / 2, i * 0.13, 0.18, 'triangle', 0.2));
  },
};
