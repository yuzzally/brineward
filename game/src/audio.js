// Every sound is synthesised in WebAudio: bells for the wardens, rust and
// brine for the Choir. No audio files, no network.
let ctx = null;
let muted = false;

export function setMuted(v) { muted = v; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.08, delay = 0, low = 900) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(); src.buffer = buf;
  const filter = a.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = low;
  const g = a.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  select() { tone(660, 0.09, 'triangle', 0.07); tone(990, 0.12, 'sine', 0.05, null, 0.05); },
  step() { noise(0.07, 0.035, 0, 700); },
  splash() { noise(0.22, 0.07, 0, 1400); tone(320, 0.18, 'sine', 0.04, 180); },
  sword() { noise(0.14, 0.1, 0, 3200); tone(880, 0.1, 'square', 0.03, 440); },
  bow() { tone(1400, 0.16, 'triangle', 0.06, 500); noise(0.1, 0.05, 0.02, 2400); },
  storm() { noise(0.4, 0.13, 0, 2600); tone(120, 0.45, 'sawtooth', 0.07, 55); tone(1560, 0.2, 'sine', 0.05, 700); },
  heal() { tone(523, 0.25, 'sine', 0.07); tone(784, 0.3, 'sine', 0.07, null, 0.1); tone(1046, 0.4, 'sine', 0.06, null, 0.2); },
  bell() { tone(1174, 0.7, 'sine', 0.09); tone(1760, 0.5, 'sine', 0.04); },
  hurt() { tone(220, 0.16, 'square', 0.06, 140); noise(0.1, 0.06, 0, 900); },
  miss() { noise(0.12, 0.05, 0, 2000); tone(500, 0.12, 'triangle', 0.04, 900); },
  fall() { tone(330, 0.5, 'triangle', 0.09, 82); noise(0.35, 0.08, 0.05, 600); },
  enemy() { tone(196, 0.3, 'sawtooth', 0.05); tone(185, 0.35, 'sawtooth', 0.05, null, 0.14); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.09, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.09, null, i * 0.18)); },
};
