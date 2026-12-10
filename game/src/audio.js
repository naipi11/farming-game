// Golden Acre — procedural sound effects. No audio files: every
// sound is a short WebAudio oscillator envelope, created lazily on
// the first user gesture so the page never needs autoplay permission
// before the player interacts.

let ctx = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function setMuted(m) {
  muted = m;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  dig() { tone(140, 0.12, 'triangle', 0.16, 70); },
  plant() { tone(520, 0.1, 'sine', 0.12, 760); },
  water() { tone(900, 0.18, 'sine', 0.07, 420); },
  harvest() { tone(660, 0.09, 'square', 0.08); setTimeout(() => tone(880, 0.12, 'square', 0.08), 80); },
  coin() { tone(990, 0.08, 'sine', 0.12); setTimeout(() => tone(1320, 0.14, 'sine', 0.12), 70); },
  error() { tone(160, 0.16, 'sawtooth', 0.08, 110); },
  day() { tone(523, 0.12, 'sine', 0.1); setTimeout(() => tone(659, 0.12, 'sine', 0.1), 110); setTimeout(() => tone(784, 0.18, 'sine', 0.1), 220); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.12), i * 130)); },
};
