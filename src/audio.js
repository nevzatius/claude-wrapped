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
