// audio.js — tiny WebAudio bleeps. No audio files, no network: every
// sound is a short oscillator blip. Muted until the first user gesture
// (browsers require it), and a mute toggle lives on the title screen.

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function blip(freq, dur, type = 'sine', vol = 0.08, slideTo = null) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Audio is decoration; never break the game for it.
  }
}

export const sfx = {
  click() { blip(660, 0.06, 'sine', 0.05); },
  play() { blip(520, 0.09, 'triangle', 0.08, 780); },
  hit() { blip(180, 0.12, 'sawtooth', 0.07, 90); },
  block() { blip(300, 0.08, 'square', 0.04, 240); },
  heal() { blip(440, 0.18, 'sine', 0.06, 880); },
  coin() { blip(990, 0.08, 'sine', 0.06, 1320); },
  victory() { blip(523, 0.16, 'triangle', 0.08, 784); setTimeout(() => blip(784, 0.22, 'triangle', 0.08, 1046), 140); },
  defeat() { blip(330, 0.3, 'sawtooth', 0.06, 110); },
};
