// All sound is synthesised with WebAudio: short oscillator tones and filtered noise, no
// audio files and no network. The context is created lazily on the first player gesture,
// so a page opened only to take a screenshot stays silent and never throws.

import { MUTE_KEY } from './config.js';

let context = null;
let muted = false;
try {
  muted = window.localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* Storage unavailable: the toggle still works for this visit. */
  }
  return muted;
}

/** Create (or resume) the audio context. Call from a user gesture only. */
export function unlockAudio() {
  try {
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
    }
    if (context.state === 'suspended') void context.resume();
  } catch {
    context = null;
  }
}

function tone(freq, duration, type, gain, slideTo) {
  if (!context || muted || context.state !== 'running') return;
  try {
    const now = context.currentTime;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp).connect(context.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    /* A sound must never break the game. */
  }
}

function noise(duration, gain, filterFreq) {
  if (!context || muted || context.state !== 'running') return;
  try {
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(amp).connect(context.destination);
    source.start(now);
  } catch {
    /* A sound must never break the game. */
  }
}

function arpeggio(notes, step, type, gain) {
  notes.forEach((freq, index) => {
    window.setTimeout(() => tone(freq, 0.16, type, gain), index * step * 1000);
  });
}

export const sfx = {
  click() {
    tone(720, 0.06, 'triangle', 0.12);
  },
  fire() {
    tone(880, 0.09, 'square', 0.07, 220);
  },
  attach() {
    tone(660, 0.07, 'triangle', 0.14);
    window.setTimeout(() => tone(990, 0.08, 'triangle', 0.12), 60);
  },
  load() {
    tone(520, 0.08, 'triangle', 0.14);
    window.setTimeout(() => tone(780, 0.1, 'triangle', 0.14), 70);
  },
  deliver() {
    arpeggio([523, 659, 784, 1047], 0.07, 'triangle', 0.16);
  },
  hit() {
    noise(0.22, 0.3, 900);
    tone(110, 0.25, 'sine', 0.3, 45);
  },
  flareWarn() {
    tone(233, 0.35, 'sawtooth', 0.05, 233);
  },
  flareBurst() {
    noise(0.3, 0.2, 1600);
  },
  lowFuel() {
    tone(440, 0.09, 'square', 0.06);
    window.setTimeout(() => tone(440, 0.09, 'square', 0.06), 140);
  },
  upgrade() {
    arpeggio([392, 523, 659, 880], 0.08, 'triangle', 0.15);
  },
  win() {
    arpeggio([523, 659, 784, 1047, 1319], 0.11, 'triangle', 0.17);
  },
  lose() {
    arpeggio([392, 330, 262, 196], 0.16, 'sine', 0.18);
  },
};
