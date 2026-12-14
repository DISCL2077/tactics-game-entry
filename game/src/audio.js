// Ashen Banner — small synthesized sounds, no audio files. Everything is
// a WebAudio oscillator envelope; the game stays silent until the first
// click or keypress, as browsers require.

let ctx = null;
let muted = false;

export function wakeAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.05); },
  move() { tone(300, 0.12, 'sine', 0.04, 420); },
  hit() { tone(160, 0.16, 'square', 0.07, 70); tone(90, 0.2, 'sine', 0.1, 50); },
  crit() { tone(880, 0.2, 'sawtooth', 0.06, 220); tone(120, 0.25, 'square', 0.08, 60, 0.03); },
  miss() { tone(900, 0.14, 'sine', 0.04, 1400); },
  heal() { tone(520, 0.25, 'sine', 0.06, 780); tone(780, 0.3, 'sine', 0.05, 1040, 0.12); },
  level() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, null, i * 0.09)); },
  phase() { tone(392, 0.18, 'triangle', 0.06); tone(523, 0.24, 'triangle', 0.06, null, 0.12); },
  enemyPhase() { tone(220, 0.22, 'triangle', 0.07); tone(175, 0.3, 'triangle', 0.07, null, 0.14); },
  victory() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.08, null, i * 0.14)); },
  defeat() { [330, 262, 196, 147].forEach((f, i) => tone(f, 0.45, 'sine', 0.08, null, i * 0.18)); },
};
