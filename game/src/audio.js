// Emberwild — sound. One clear job: tiny synthesized effects with the Web Audio API, no
// audio files. Everything is guarded: no audio context, no crash, and M silences it all.
let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function initAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch {
    // Sound is garnish; a failure here must never stop the game.
  }
}

function noiseBurst(dur, gain, low) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start();
  } catch {
    // As above.
  }
}

export const sfx = {
  chop() {
    noiseBurst(0.08, 0.25, 900);
    tone(140, 0.08, 'triangle', 0.2, 90);
  },
  pickup() {
    tone(660, 0.09, 'sine', 0.18, 990);
  },
  craft() {
    tone(392, 0.1, 'triangle', 0.2);
    setTimeout(() => tone(523, 0.12, 'triangle', 0.2), 90);
  },
  hurt() {
    tone(180, 0.25, 'sawtooth', 0.2, 70);
  },
  eat() {
    tone(520, 0.08, 'sine', 0.16, 700);
  },
  howl() {
    tone(300, 0.9, 'sine', 0.07, 520);
  },
  dawn() {
    tone(262, 0.3, 'triangle', 0.14);
    setTimeout(() => tone(392, 0.3, 'triangle', 0.14), 140);
    setTimeout(() => tone(523, 0.4, 'triangle', 0.14), 280);
  },
};
