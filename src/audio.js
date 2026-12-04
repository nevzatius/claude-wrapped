// Background music + UI sound effects (AI-generated, see assets/audio/CREDITS.md).
// Audio starts only after a user gesture; the mute choice is remembered.
const BASE = 'assets/audio/';
const SFX = { next: 'swoosh.mp3', click: 'click.mp3', right: 'right.mp3', wrong: 'wrong.mp3', reveal: 'reveal.mp3' };
const KEY = 'cw-muted';

let muted = localStorage.getItem(KEY) === '1';
let music = null;
const cache = {};

export function isMuted() { return muted; }

export function startMusic() {
  if (!music) {
    music = new Audio(BASE + 'music.mp3');
    music.loop = true;
    music.volume = 0.35;
  }
  if (!muted) music.play().catch(() => {});
}

export function stopMusic() { music?.pause(); }

export function setMuted(v) {
  muted = v;
  localStorage.setItem(KEY, v ? '1' : '0');
  if (v) music?.pause();
  else if (music) music.play().catch(() => {});
}

export function sfx(name) {
  if (muted || !SFX[name]) return;
  const a = (cache[name] ||= new Audio(BASE + SFX[name]));
  const n = a.cloneNode();
  n.volume = name === 'reveal' ? 0.8 : 0.55;
  n.play().catch(() => {});
}

// Cute procedural Web Audio SFX for the roaming pet (zero external files, respects mute).
let actx = null;
function ctx() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) actx = new AC();
  }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}

function tone(c, { freq = 520, to = null, dur = 0.09, delay = 0, type = 'sine', gain = 0.08 }) {
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to != null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.015);
}

export function petSfx(kind) {
  if (muted) return;
  const c = ctx();
  if (!c) return;
  switch (kind) {
    case 'walk':
      [0, 0.11, 0.22, 0.33].forEach((d, i) =>
        tone(c, { freq: i % 2 ? 260 : 320, to: 180, dur: 0.055, delay: d, type: 'triangle', gain: 0.045 }));
      break;
    case 'wave':
      tone(c, { freq: 520, to: 740, dur: 0.09, delay: 0, type: 'sine', gain: 0.07 });
      tone(c, { freq: 680, to: 920, dur: 0.11, delay: 0.09, type: 'sine', gain: 0.07 });
      break;
    case 'happy':
    case 'crown':
      [523, 659, 784].forEach((f, i) =>
        tone(c, { freq: f, to: f * 1.06, dur: 0.08, delay: i * 0.065, type: 'triangle', gain: 0.065 }));
      break;
    case 'party':
      [523, 659, 784, 1046].forEach((f, i) =>
        tone(c, { freq: f, dur: 0.09, delay: i * 0.055, type: 'triangle', gain: 0.07 }));
      break;
    case 'curious':
      tone(c, { freq: 390, to: 690, dur: 0.17, delay: 0, type: 'sine', gain: 0.065 });
      break;
    case 'sleepy':
      tone(c, { freq: 420, to: 220, dur: 0.26, delay: 0, type: 'sine', gain: 0.055 });
      break;
    case 'fire':
      tone(c, { freq: 300, to: 880, dur: 0.12, delay: 0, type: 'sawtooth', gain: 0.045 });
      tone(c, { freq: 520, to: 1120, dur: 0.11, delay: 0.08, type: 'triangle', gain: 0.055 });
      break;
    case 'sweat':
    case 'blush':
      tone(c, { freq: 640, to: 480, dur: 0.09, delay: 0, type: 'sine', gain: 0.06 });
      tone(c, { freq: 560, to: 760, dur: 0.1, delay: 0.1, type: 'sine', gain: 0.06 });
      break;
    case 'love':
      tone(c, { freq: 660, to: 880, dur: 0.09, delay: 0, type: 'sine', gain: 0.07 });
      tone(c, { freq: 880, to: 1180, dur: 0.13, delay: 0.08, type: 'sine', gain: 0.075 });
      break;
    default:
      tone(c, { freq: 580, to: 820, dur: 0.08, delay: 0, type: 'triangle', gain: 0.065 });
  }
}
