// audio.js — tiny WebAudio synth: splashes, plinks, reel clicks, a catch
// fanfare. No assets, no network; created lazily on the first user gesture
// so the browser never blocks it, and every sound is a few oscillators.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, lowpass = 900) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  cast() { noise(0.35, 0.06, 0, 2400); tone(700, 0.3, 'sine', 0.03, 240); },
  plip() { tone(520, 0.16, 'sine', 0.1, 180); noise(0.12, 0.05, 0, 1200); },
  nibble() { tone(880, 0.07, 'triangle', 0.06); },
  bite() { tone(1180, 0.12, 'square', 0.05); tone(1180, 0.12, 'square', 0.05, null, 0.16); noise(0.25, 0.1, 0, 1600); },
  hook() { tone(330, 0.18, 'triangle', 0.12, 660); noise(0.3, 0.12, 0, 1000); },
  reel() { tone(1500 + Math.random() * 500, 0.03, 'square', 0.015); },
  surge() { noise(0.4, 0.12, 0, 700); tone(180, 0.35, 'sawtooth', 0.04, 110); },
  snap() { tone(1400, 0.1, 'square', 0.08, 300); noise(0.2, 0.1, 0.05, 3000); },
  caught() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, null, i * 0.11)); },
  rare() { [784, 988, 1175, 1568, 2093].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, null, i * 0.1)); },
  coin() { tone(1568, 0.09, 'square', 0.05); tone(2093, 0.16, 'square', 0.05, null, 0.07); },
  buy() { tone(659, 0.1, 'triangle', 0.1); tone(988, 0.18, 'triangle', 0.1, null, 0.09); },
  deny() { tone(196, 0.18, 'square', 0.06, 147); },
  dayEnd() { [392, 523, 659, 523].forEach((f, i) => tone(f, 0.4, 'sine', 0.09, null, i * 0.22)); },
};
