// Synthesized sound: every effect is an oscillator, no audio files.
// A soft wind pad underlies the run; shards chime up a pentatonic ladder
// the more of them you carry, so collecting literally sounds like progress.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startPad();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function startPad() {
  // Two detuned triangles through a slow filter: night air in the vaults.
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 160;
  lfo.connect(lfoGain).connect(filter.frequency);
  for (const freq of [110, 164.8, 220]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(filter);
    osc.start();
  }
  filter.connect(gain).connect(master);
  lfo.start();
  padNodes = { gain };
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const LADDER = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];

export const sfx = {
  step() { tone(140 + Math.random() * 40, 0.07, 'triangle', 0.045, 90); },
  bump() { tone(90, 0.1, 'square', 0.05, 60); },
  shard(count) {
    const base = LADDER[Math.min(count, LADDER.length - 1)];
    tone(base, 0.35, 'sine', 0.22);
    tone(base * 2, 0.28, 'sine', 0.08, null, 0.04);
  },
  key() { tone(784, 0.18, 'triangle', 0.2); tone(1174.7, 0.3, 'triangle', 0.2, null, 0.1); },
  gate() { tone(196, 0.5, 'sawtooth', 0.07, 98); tone(392, 0.4, 'triangle', 0.12, null, 0.15); },
  wispHit() { tone(660, 0.45, 'sawtooth', 0.12, 180); tone(330, 0.5, 'triangle', 0.14, 110, 0.05); },
  hint() { tone(880, 0.25, 'sine', 0.12, 1320); },
  portalNear() { tone(1046.5, 0.6, 'sine', 0.06, 1568); },
  win(stars) {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.55, 'triangle', 0.22, null, i * 0.13));
    if (stars >= 3) tone(1568, 0.8, 'sine', 0.16, null, 0.55);
  },
  levelStart() { tone(392, 0.3, 'triangle', 0.16); tone(587.33, 0.4, 'triangle', 0.16, null, 0.12); },
};
