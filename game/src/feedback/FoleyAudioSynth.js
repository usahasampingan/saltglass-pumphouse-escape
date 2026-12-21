// FoleyAudioSynth — every sound in the pumphouse is synthesised live with
// WebAudio: brass clicks, telegraph pulses, the surge of a mistake. No
// audio files, nothing to download, and silence is fine if the browser
// refuses a context (headless screenshots included).

let ctx = null;

function audio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.06, when = 0, lowpass = 900) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
}

const SOUNDS = {
  click: () => tone(1400, 0.05, 'square', 0.03),
  thunk: () => { tone(120, 0.12, 'sine', 0.1); noise(0.08, 0.04, 0, 400); },
  take: () => { tone(660, 0.07, 'triangle', 0.06); tone(990, 0.09, 'triangle', 0.05, 0.06); },
  paper: () => noise(0.25, 0.05, 0, 2400),
  dial: () => { tone(900, 0.04, 'square', 0.035); tone(700, 0.05, 'square', 0.03, 0.05); },
  beep: () => tone(1180, 0.07, 'sine', 0.05),
  tone: () => tone(880, 0.35, 'sine', 0.05),
  morse: () => { [0, 0.14, 0.34, 0.48, 0.68, 0.82].forEach((w, i) => tone(1040, i % 2 ? 0.16 : 0.07, 'sine', 0.06, w)); },
  unlock: () => { tone(520, 0.09, 'triangle', 0.07); tone(780, 0.1, 'triangle', 0.07, 0.09); tone(1040, 0.16, 'triangle', 0.06, 0.18); },
  power: () => { tone(90, 0.7, 'sawtooth', 0.05, 0, 180); tone(440, 0.4, 'triangle', 0.05, 0.25); },
  fizz: () => noise(0.6, 0.05, 0, 5000),
  uv: () => tone(1560, 0.5, 'sine', 0.035, 0, 2090),
  surge: () => { noise(0.9, 0.11, 0, 700); tone(70, 0.8, 'sine', 0.09, 0, 45); },
  step: () => noise(0.07, 0.03, 0, 500),
  win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.07, i * 0.14)); noise(1.2, 0.04, 0, 1200); },
};

export function playSound(name) {
  const fn = SOUNDS[name];
  if (fn) { try { fn(); } catch { /* audio is decoration, never a crash */ } }
}
