import { t, setLang, getLang, fmtNum, fmtCompact } from './i18n.js';
import { mergeSummaries } from './core/summary.js';
import { derive } from './core/derive.js';
import { pickHeroes, pickRoastTitle, HERO_BY_ID } from './core/heroes.js';
import { profileFromDerived, encodeProfile, decodeProfile, partyAwards } from './core/party.js';
import { loadClaudeCodeFiles, loadClaudeAiFile, loadSummaryJson } from './load.js';
import { buildCards, countUp, esc } from './cards.js';
import { drawShareCard, canvasBlob } from './share.js';
import { startMusic, stopMusic, sfx, petSfx, isMuted, setMuted } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const state = { sources: {}, inviter: null, result: null, friends: [] };
const PUBLIC_SITE = 'https://nevzatius.github.io/claude-wrapped/';
const SITE = /^(localhost|127\.0\.0\.1|\[::1\])$|^$/i.test(location.hostname)
  ? PUBLIC_SITE
  : location.origin + location.pathname;

// ---------- i18n on static markup ----------
function applyStatic() {
  document.documentElement.lang = getLang();
  const os = OS;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n, { year: yearValue(), paste: t(`load.code.paste.${os}`) }); });
  $('#code-path').textContent = CODE_PATH[os];
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('on', b.dataset.lang === getLang()));
  document.title = t('app.title', { year: yearValue() }) + ' · Unofficial Wrapped';
  renderLoaded();
  renderInvite();
}

const OS = /Win/i.test(navigator.platform || navigator.userAgent) ? 'win' : /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? 'mac' : 'linux';
const CODE_PATH = { win: '%USERPROFILE%\\.claude', mac: '~/.claude', linux: '~/.claude' };

// Walk a dropped folder (DataTransferItem entries) into a flat File list.
async function filesFromDrop(dt) {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.some((e) => e.isDirectory)) return [...dt.files];
  const out = [];
  const readAll = (reader) => new Promise((res) => { const acc = []; const next = () => reader.readEntries((b) => { if (!b.length) res(acc); else { acc.push(...b); next(); } }, () => res(acc)); next(); });
  async function walk(e, path) {
    if (e.isFile) {
      if (!/\.(jsonl|json|zip)$/i.test(e.name)) return;
      const f = await new Promise((res) => e.file(res, () => res(null)));
      if (f) { Object.defineProperty(f, 'webkitRelativePath', { value: path + e.name }); out.push(f); }
    } else if (e.isDirectory) {
      for (const c of await readAll(e.createReader())) await walk(c, path + e.name + '/');
    }
  }
  for (const e of entries) await walk(e, '');
  return out;
}

function yearValue() { return Number($('#year')?.value) || new Date().getFullYear(); }

// ---------- landing ----------
function renderLoaded() {
  const list = [];
  if (state.sources.code) list.push(t('load.loaded.code', { n: fmtNum(state.sources.code.conversations) }));
  if (state.sources.ai) list.push(t('load.loaded.ai', { n: fmtNum(state.sources.ai.conversations) }));
  $('#status').textContent = list.length ? t('load.ready', { list: list.join(' + ') }) : '';
  $('#go').disabled = !list.length;
}

function renderInvite() {
  const el = $('#invite');
  if (!state.inviter) { el.hidden = true; return; }
  el.hidden = false;
  el.textContent = t('invite.banner', { nick: state.inviter.nick });
}

async function guard(fn) {
  $('#error').textContent = '';
  try { await fn(); } catch (e) {
    console.error(e);
    $('#error').textContent = t('load.error', { msg: e.message || e });
  }
  renderLoaded();
}

function progress(i, n) { $('#status').textContent = t('load.reading', { n: `${i}/${n}` }); }

async function handleFiles(files) {
  const arr = [...files];
  const year = yearValue();
  const codeFiles = arr.filter((f) => f.name.endsWith('.jsonl') || /^stats-cache\.json$/i.test(f.name));
  if (codeFiles.length) state.sources.code = await loadClaudeCodeFiles(codeFiles, year, progress);
  for (const f of arr) {
    if (/^stats-cache\.json$/i.test(f.name)) continue;
    if (/\.zip$/i.test(f.name) || /conversations.*\.json$/i.test(f.name)) state.sources.ai = await loadClaudeAiFile(f, year);
    else if (/wrapped.*\.json$/i.test(f.name) || (arr.length === 1 && /\.json$/i.test(f.name))) state.sources.code = await loadSummaryJson(f, year);
  }
}

async function copyCodePath() {
  const txt = CODE_PATH[OS];
  try { await navigator.clipboard.writeText(txt); } catch {
    try { getSelection().selectAllChildren($('#code-path')); document.execCommand('copy'); } catch { /* ignore */ }
  }
  const btn = $('#copy-path');
  if (btn) {
    btn.textContent = t('load.code.copied');
    setTimeout(() => { btn.textContent = t('load.code.copy'); }, 2000);
  }
}

function makeDemoSummary(year) {
  const days = {};
  for (let i = 0; i < 19; i++) {
    const dt = new Date(year, 9, 4 + i, 23, 0, 0);
    const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    days[k] = i === 11 ? 142 : 18 + ((i * 7) % 34);
  }
  days[`${year}-01-14`] = 12;
  days[`${year}-03-22`] = 29;
  days[`${year}-07-09`] = 44;
  return {
    v: 1,
    year,
    sources: {
      code: { conversations: 248, userMessages: 2640, assistantMessages: 2790 },
      ai: { conversations: 136, userMessages: 1180, assistantMessages: 1210 },
    },
    first: Date.UTC(year, 0, 14, 21, 15),
    last: Date.UTC(year, 10, 28, 2, 40),
    conversations: 384,
    shortConversations: 47,
    longestConversation: 186,
    userMessages: 3820,
    assistantMessages: 4000,
    userChars: 495000,
    days,
    hours: [290, 340, 260, 145, 70, 25, 18, 32, 65, 110, 155, 180, 160, 195, 215, 230, 210, 185, 165, 190, 215, 240, 265, 280],
    weekdays: [520, 490, 540, 560, 530, 590, 590],
    months: [180, 240, 310, 260, 290, 210, 140, 190, 380, 620, 540, 460],
    activeMinutes: 14640,
    sittings: 412,
    models: {
      'Claude Sonnet 4.5': 2140,
      'Claude Opus 4.5': 1120,
      'Claude Haiku 4.5': 520,
      'Claude Sonnet 4': 220,
    },
    tokens: { input: 18400000, output: 6200000, cacheRead: 94500000, cacheWrite: 12100000, estimated: 2800000 },
    projects: {
      'claude-wrapped': { messages: 640, first: Date.UTC(year, 9, 1), last: Date.UTC(year, 10, 28) },
      'video-studio': { messages: 510, first: Date.UTC(year, 2, 10), last: Date.UTC(year, 10, 20) },
      'ikinci-beyin': { messages: 420, first: Date.UTC(year, 1, 5), last: Date.UTC(year, 10, 27) },
      'portfolio-v3': { messages: 260, first: Date.UTC(year, 4, 2), last: Date.UTC(year, 7, 18) },
      'api-lab': { messages: 190, first: Date.UTC(year, 6, 12), last: Date.UTC(year, 8, 30) },
    },
    tools: { Read: 1420, Edit: 980, Bash: 740, Grep: 510, Write: 390, WebSearch: 260 },
    delegates: { Codex: 6, Antigravity: 4, 'Gemini CLI': 2 },
    subagents: 34,
    roast: {
      prayer: 19, fix: 64, fixChain: 7, insult: 4, bribe: 3, ultrathink: 28, polite: 412,
      shout: 22, absolutelyRight: 185,
    },
  };
}

function launchStory(merged) {
  if (!merged || !merged.userMessages) { $('#error').textContent = t('load.empty', { year: yearValue() }); return; }
  const d = derive(merged);
  const picks = pickHeroes(d);
  const roastTitle = pickRoastTitle(d);
  const nick = $('#nick').value.trim() || 'Anon';
  const profile = profileFromDerived(d, picks, roastTitle, nick);
  state.result = { d, picks, roastTitle, roast: $('#roast').checked, profile };
  if (state.inviter && !state.friends.some((f) => f.nick === state.inviter.nick)) state.friends.push(state.inviter);
  startMusic();
  startStory(0);
}

function bindLanding() {
  $('#pick-code').onclick = () => { copyCodePath(); $('#in-code').click(); };
  $('#pick-ai').onclick = () => $('#in-ai').click();
  $('#pick-json').onclick = () => $('#in-json').click();
  $('#in-code').onchange = (e) => guard(async () => {
    state.sources.code = await loadClaudeCodeFiles(e.target.files, yearValue(), progress);
  });
  $('#in-ai').onchange = (e) => guard(async () => { state.sources.ai = await loadClaudeAiFile(e.target.files[0], yearValue()); });
  $('#in-json').onchange = (e) => guard(async () => { state.sources.code = await loadSummaryJson(e.target.files[0], yearValue()); });
  $('#year').onchange = () => { state.sources = {}; applyStatic(); };

  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); guard(async () => handleFiles(await filesFromDrop(e.dataTransfer))); });
  $('#copy-path').onclick = () => copyCodePath();

  document.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => { setLang(b.dataset.lang); applyStatic(); if (state.result) startStory(state.story?.index || 0); }; });
  $('#go').onclick = () => launchStory(mergeSummaries([state.sources.code, state.sources.ai]));
  $('#demo').onclick = () => launchStory(makeDemoSummary(yearValue()));
  document.addEventListener('click', (e) => { if (e.target.closest('.btn, .langs button')) sfx('click'); }, true);
}

// ---------- story ----------
const PET_SVG = `<svg class="pet-svg" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
  <g class="pet-body">
    <ellipse cx="32" cy="57" rx="16" ry="3.5" fill="rgba(0,0,0,.32)" class="pet-shadow"/>
    <!-- optional crown for models/party -->
    <path class="pet-crown" d="M22 14l4-8 6 5 6-5 4 8z" fill="#ffd23f" stroke="#14110e" stroke-width="1.5" stroke-linejoin="round"/>
    <!-- body -->
    <rect x="14" y="14" width="36" height="28" rx="6" fill="currentColor"/>
    <rect x="8" y="22" width="7" height="12" rx="3" fill="currentColor" class="pet-arm-l"/>
    <rect x="49" y="22" width="7" height="12" rx="3" fill="currentColor" class="pet-arm-r"/>
    <rect x="18" y="17" width="28" height="4" rx="2" fill="rgba(255,255,255,.32)"/>
    <!-- legs -->
    <rect x="18" y="40" width="5" height="11" rx="2.5" fill="currentColor" class="pet-leg l1"/>
    <rect x="26" y="40" width="5" height="11" rx="2.5" fill="currentColor" class="pet-leg l2"/>
    <rect x="33" y="40" width="5" height="11" rx="2.5" fill="currentColor" class="pet-leg l3"/>
    <rect x="41" y="40" width="5" height="11" rx="2.5" fill="currentColor" class="pet-leg l4"/>
    <!-- blush cheeks -->
    <g class="pet-blush">
      <ellipse cx="19" cy="33" rx="3.4" ry="2" fill="rgba(255,255,255,.38)"/>
      <ellipse cx="45" cy="33" rx="3.4" ry="2" fill="rgba(255,255,255,.38)"/>
    </g>
    <!-- eyes variants -->
    <g class="pet-eyes eyes-normal">
      <rect x="22" y="23.5" width="5" height="7" rx="2" fill="#14110e"/>
      <rect x="37" y="23.5" width="5" height="7" rx="2" fill="#14110e"/>
      <circle cx="23.5" cy="25.4" r="1.2" fill="#fff"/>
      <circle cx="38.5" cy="25.4" r="1.2" fill="#fff"/>
    </g>
    <g class="pet-eyes eyes-happy">
      <path d="M21 28q3.5-5 7 0M36 28q3.5-5 7 0" fill="none" stroke="#14110e" stroke-width="2.6" stroke-linecap="round"/>
    </g>
    <g class="pet-eyes eyes-sleepy">
      <path d="M21 27.5q3.5 3.5 7 0M36 27.5q3.5 3.5 7 0" fill="none" stroke="#14110e" stroke-width="2.5" stroke-linecap="round"/>
    </g>
    <g class="pet-eyes eyes-star">
      <path d="M24.5 22.5l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z" fill="#14110e"/>
      <path d="M39.5 22.5l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z" fill="#14110e"/>
    </g>
    <g class="pet-eyes eyes-fire">
      <path d="M20 22l8 3M44 22l-8 3" stroke="#14110e" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="22.5" y="25" width="4.5" height="5.5" rx="1.8" fill="#14110e"/>
      <rect x="37" y="25" width="4.5" height="5.5" rx="1.8" fill="#14110e"/>
    </g>
    <g class="pet-eyes eyes-blush">
      <path d="M21 25l6 2.5-6 2.5M43 25l-6 2.5 6 2.5" fill="none" stroke="#14110e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <!-- mouths -->
    <path class="pet-mouth mouth-smile" d="M29 33.5q3 3 6 0" fill="none" stroke="#14110e" stroke-width="2" stroke-linecap="round"/>
    <circle class="pet-mouth mouth-o" cx="32" cy="34.5" r="2.2" fill="#14110e"/>
    <path class="pet-mouth mouth-wavy" d="M27.5 34.5q2.2-2 4.5 0t4.5 0" fill="none" stroke="#14110e" stroke-width="1.9" stroke-linecap="round"/>
    <!-- sweat drop -->
    <path class="pet-drop" d="M46 15c2.5 3.2 3.2 5 3.2 6.4a3.2 3.2 0 1 1-6.4 0c0-1.4.7-3.2 3.2-6.4z" fill="#68d8ff"/>
  </g>
</svg>`;

const SPARKS_HTML = Array.from({ length: 10 }, (_, i) => `<i style="--i:${i}"></i>`).join('');

// Per-card roaming position (%), rotation, tint color and mood
const PET_STOPS = {
  intro:    { x: 78, y: 14, r: -6,  color: '#ff9a6c', mood: 'wave',    auraA: '#6c5ce7', auraB: '#ff6b4a', auraC: '#2fd39b' },
  totals:   { x: 80, y: 13, r: 8,   color: '#14110e', mood: 'happy',   auraA: '#ff6b4a', auraB: '#ffd23f', auraC: '#ff3d7f' },
  split:    { x: 16, y: 14, r: -10, color: '#14110e', mood: 'curious', auraA: '#2fd39b', auraB: '#5ef0bb', auraC: '#6c5ce7' },
  quiz:     { x: 80, y: 15, r: 12,  color: '#ffd23f', mood: 'curious', auraA: '#6c5ce7', auraB: '#a29bfe', auraC: '#ff6b4a' },
  models:   { x: 80, y: 84, r: -8,  color: '#14110e', mood: 'crown',   auraA: '#ffd23f', auraB: '#ff9f43', auraC: '#ff6b4a' },
  tokens:   { x: 78, y: 16, r: 6,   color: '#5ef0bb', mood: 'float',   auraA: '#2fd39b', auraB: '#6c5ce7', auraC: '#ffd23f' },
  projects: { x: 80, y: 84, r: -6,  color: '#14110e', mood: 'happy',   auraA: '#2fd39b', auraB: '#00d2d3', auraC: '#ffd23f' },
  clock:    { x: 78, y: 14, r: -12, color: '#a29bfe', mood: 'sleepy',  auraA: '#4834d4', auraB: '#6c5ce7', auraC: '#ff9ff3' },
  streak:   { x: 80, y: 16, r: 10,  color: '#ffd23f', mood: 'fire',    auraA: '#ff6b4a', auraB: '#ff9f43', auraC: '#ff3d7f' },
  months:   { x: 16, y: 85, r: 8,   color: '#14110e', mood: 'happy',   auraA: '#ffd23f', auraB: '#2fd39b', auraC: '#ff6b4a' },
  tools:    { x: 80, y: 15, r: -8,  color: '#ff6b4a', mood: 'wave',    auraA: '#ff6b4a', auraB: '#6c5ce7', auraC: '#2fd39b' },
  roast:    { x: 81, y: 13, r: 14,  color: '#ffd23f', mood: 'blush',   auraA: '#ff3d7f', auraB: '#ff6b4a', auraC: '#8a1647' },
  hero:     { x: 80, y: 15, r: -6,  color: null,      mood: 'party',   auraA: null,      auraB: '#ffd23f', auraC: '#6c5ce7' },
  final:    { x: 82, y: 86, r: 8,   color: null,      mood: 'party',   auraA: null,      auraB: '#2fd39b', auraC: '#ff6b4a' },
};

const BOOP_EMOTES = [
  { mood: 'love',  icon: '❤️', sfx: 'love' },
  { mood: 'blush', icon: '😳', sfx: 'blush' },
  { mood: 'happy', icon: '✨', sfx: 'happy' },
  { mood: 'party', icon: '🎉', sfx: 'party' },
  { mood: 'fire',  icon: '🔥', sfx: 'fire' },
];

function popEmote(pet, icon) {
  const s = document.createElement('span');
  s.className = 'emote-pop';
  s.textContent = icon;
  pet.appendChild(s);
  setTimeout(() => s.remove(), 950);
}

function startStory(index) {
  const { d, picks, roastTitle, roast } = state.result;
  const cards = buildCards(d, picks, roastTitle, { roast });
  const root = $('#story');
  $('#landing').hidden = true;
  $('#party').hidden = true;
  root.hidden = false;
  root.innerHTML = `<div class="progress">${cards.map(() => '<i><b></b></i>').join('')}</div>
    <button class="close-story" id="close-story" type="button" aria-label="${t('nav.close')}" title="${t('nav.close')}">✕</button>
    <div class="deck">
      <div class="story-aura" aria-hidden="true"><b class="blob b1"></b><b class="blob b2"></b><b class="blob b3"></b><b class="blob b4"></b></div>
      <div class="spark-layer" aria-hidden="true">${SPARKS_HTML}</div>
      ${cards.map((c) => `<section class="card theme-${c.theme}" ${c.color ? `style="--hero:${c.color}"` : ''} data-id="${c.id}">${c.art || ''}<div class="inner">${c.html}</div></section>`).join('')}
      <div class="wipe" aria-hidden="true"></div>
      <div class="ripple-ring" aria-hidden="true"></div>
      <button class="pet" id="pet" type="button" aria-label="Wrapped Buddy">${PET_SVG}<span class="pet-tag" aria-hidden="true"></span></button>
    </div>
    <div class="story-foot"><span>${t('nav.hint')}</span><button class="link" id="restart">${t('nav.restart')}</button><button class="link" id="mute" aria-pressed="${isMuted()}">${isMuted() ? '🔇' : '🔊'}</button></div>`;
  state.story = { cards, index: -1, leaveTimer: null, walkTimer: null, moodTimer: null, petX: 78, boopIdx: 0 };
  const closeStory = () => {
    state.story?.cleanupCard?.();
    stopMusic();
    root.hidden = true;
    $('#landing').hidden = false;
  };
  $('#close-story').onclick = (e) => { e.stopPropagation(); closeStory(); };
  $('#restart').onclick = (e) => { e.stopPropagation(); show(0); };
  $('#mute').onclick = (e) => {
    e.stopPropagation();
    setMuted(!isMuted());
    e.target.textContent = isMuted() ? '🔇' : '🔊';
    e.target.setAttribute('aria-pressed', isMuted());
  };
  $('#pet').onclick = (e) => {
    e.stopPropagation();
    const p = e.currentTarget;
    const em = BOOP_EMOTES[state.story.boopIdx++ % BOOP_EMOTES.length];
    const prevMood = p.dataset.baseMood || p.dataset.mood || 'wave';
    p.dataset.mood = em.mood;
    p.classList.remove('boop');
    void p.offsetWidth;
    p.classList.add('boop');
    popEmote(p, em.icon);
    petSfx(em.sfx);
    clearTimeout(state.story.moodTimer);
    state.story.moodTimer = setTimeout(() => { p.dataset.mood = prevMood; }, 1600);
  };
  let tx = 0;
  let ty = 0;
  let swiped = false;
  root.ontouchstart = (e) => {
    if (e.touches.length !== 1) return;
    tx = e.touches[0].clientX;
    ty = e.touches[0].clientY;
    swiped = false;
  };
  root.ontouchend = (e) => {
    if (!e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
      swiped = true;
      show(state.story.index + (dx < 0 ? 1 : -1));
    }
  };
  root.onclick = (e) => {
    if (swiped) { swiped = false; return; }
    if (e.target.closest('button, a, canvas.share-preview')) return;
    const x = e.clientX / window.innerWidth;
    show(state.story.index + (x < 0.33 ? -1 : 1));
  };
  state.story.close = closeStory;
  show(Math.min(index, cards.length - 1));
}

function updatePetAndAura(card, animateWalk = false) {
  const stop = PET_STOPS[card.id] || PET_STOPS.intro;
  const pet = $('#pet');
  const deck = $('#story .deck');
  if (!pet || !deck) return;
  const color = stop.color || card.color || '#ff9a6c';
  const prevX = state.story.petX ?? stop.x;
  const movingLeft = stop.x < prevX - 2;
  state.story.petX = stop.x;

  pet.style.setProperty('--px', `${stop.x}%`);
  pet.style.setProperty('--py', `${stop.y}%`);
  pet.style.setProperty('--pr', `${stop.r}deg`);
  pet.style.setProperty('--pet-color', color);
  pet.dataset.baseMood = stop.mood;
  pet.dataset.mood = stop.mood;
  const tag = pet.querySelector('.pet-tag');
  if (tag) {
    tag.textContent = { sleepy: 'zZ', fire: '🔥', blush: '💧', crown: '★', party: '✦', curious: '?', wave: '👋', float: '✦' }[stop.mood] || '';
  }

  if (animateWalk) {
    clearTimeout(state.story.walkTimer);
    clearTimeout(state.story.moodTimer);
    pet.classList.remove('walking', 'walk-left', 'walk-right');
    void pet.offsetWidth;
    pet.classList.add('walking', movingLeft ? 'walk-left' : 'walk-right');
    petSfx('walk');
    state.story.walkTimer = setTimeout(() => {
      pet.classList.remove('walking', 'walk-left', 'walk-right');
      petSfx(stop.mood);
    }, 680);
  }

  deck.style.setProperty('--aura-a', stop.auraA || card.color || '#6c5ce7');
  deck.style.setProperty('--aura-b', stop.auraB || '#ff6b4a');
  deck.style.setProperty('--aura-c', stop.auraC || '#2fd39b');
}

function show(i) {
  const { cards } = state.story;
  if (i < 0 || i >= cards.length) return;
  const prev = state.story.index;
  if (i === prev) return;
  const dir = prev >= 0 && i < prev ? 'dir-prev' : 'dir-next';
  if (prev >= 0) sfx(cards[i].id === 'hero' ? 'reveal' : 'next');
  state.story.index = i;

  const secs = document.querySelectorAll('#story .card');
  const prevEl = prev >= 0 ? secs[prev] : null;
  const el = secs[i];

  clearTimeout(state.story.leaveTimer);
  secs.forEach((s, n) => {
    if (n !== i && n !== prev) s.classList.remove('active', 'leaving', 'enter', 'dir-next', 'dir-prev');
  });

  if (prevEl) {
    prevEl.classList.remove('active', 'enter', 'dir-next', 'dir-prev');
    prevEl.classList.add('leaving', dir);
    state.story.leaveTimer = setTimeout(() => prevEl.classList.remove('leaving', 'dir-next', 'dir-prev'), 640);

    // Liquid thermal light sweep + center ripple ring
    const wipe = $('#story .wipe');
    if (wipe) {
      wipe.classList.remove('run', 'dir-next', 'dir-prev');
      void wipe.offsetWidth;
      wipe.classList.add('run', dir);
    }
    const ring = $('#story .ripple-ring');
    if (ring) {
      ring.classList.remove('run');
      void ring.offsetWidth;
      ring.classList.add('run');
    }
  }

  document.querySelectorAll('#story .progress i').forEach((b, n) => b.classList.toggle('done', n <= i));
  el.classList.remove('leaving', 'enter', 'dir-next', 'dir-prev');
  el.classList.add('active');
  void el.offsetWidth;
  el.classList.add('enter', dir);

  updatePetAndAura(cards[i], prev >= 0);
  countUp(el);
  state.story.cleanupCard?.();
  state.story.cleanupCard = cards[i].onShow?.(el) || null;
  if (cards[i].id === 'final') setupFinal(el);
}

async function setupFinal(el) {
  const { d, picks, roastTitle, roast } = state.result;
  const canvas = el.querySelector('canvas');
  await drawShareCard(canvas, d, picks, roastTitle, { roast, url: SITE.replace(/^https?:\/\//, '') });
  el.querySelector('[data-act=download]').onclick = async (e) => {
    e.stopPropagation();
    const blob = await canvasBlob(canvas);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `claude-wrapped-${d.year}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const shareBtn = el.querySelector('[data-act=share]');
  if (navigator.canShare) {
    const blob = await canvasBlob(canvas);
    const file = new File([blob], `claude-wrapped-${d.year}.png`, { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      shareBtn.hidden = false;
      shareBtn.onclick = (e) => {
        e.stopPropagation();
        navigator.share({ files: [file], text: t(`hero.${picks.hero}.name`) + ' · ' + SITE }).catch(() => {});
      };
    }
  }
  const copyBtn = el.querySelector('[data-act=copy-text]');
  if (copyBtn) {
    copyBtn.onclick = async (e) => {
      e.stopPropagation();
      const parts = [
        `${t('app.title', { year: d.year })} · ${t(`hero.${picks.hero}.name`)}`,
        `${fmtNum(d.userMessages)} ${t('c.totals.messages')} · ${fmtNum(Math.round(d.hours))} ${t('c.totals.hours')}`,
        d.tokens.total ? `${fmtCompact(d.tokens.total)} tokens` : null,
        roast ? t(`roast.${roastTitle}.name`) : null,
        SITE,
      ].filter(Boolean);
      await navigator.clipboard.writeText(parts.join(' · ')).catch(() => {});
      copyBtn.textContent = t('c.final.copiedText');
      setTimeout(() => { copyBtn.textContent = t('c.final.copyText'); }, 2000);
    };
  }
  el.querySelector('[data-act=party]').onclick = (e) => { e.stopPropagation(); openParty(); };
}

document.addEventListener('keydown', (e) => {
  if ($('#story').hidden || !state.story) return;
  if (e.key === 'ArrowRight' || e.key === ' ') show(state.story.index + 1);
  if (e.key === 'ArrowLeft') show(state.story.index - 1);
  if (e.key === 'Escape') state.story.close?.();
});

// ---------- party ----------
function inviteLink() { return `${SITE}#p=${encodeProfile(state.result.profile)}`; }

function openParty() {
  $('#story').hidden = true;
  const p = $('#party');
  p.hidden = false;
  renderParty();
}

function heroName(id) { return t(`hero.${id}.name`); }

function renderParty() {
  const me = state.result.profile;
  const people = [me, ...state.friends];
  const awards = partyAwards(people);
  const duo = state.friends.length === 1
    ? `${t(`hero.${me.hero}.adj`)} ${t(`hero.${state.friends[0].hero}.noun`)}` : null;
  $('#party').innerHTML = `
    <div class="party-wrap">
      <h1 class="display sm">${t('party.title')}</h1>
      <p class="lead">${t('party.desc')}</p>
      <label class="field"><span>${t('party.yourCode')}</span>
        <div class="row"><input id="my-link" readonly value="${esc(inviteLink())}"><button class="btn" id="copy">${t('party.copy')}</button></div></label>
      <label class="field"><span>${t('party.paste')}</span>
        <div class="row"><input id="friend-code" placeholder="https://…#p=cw1…"><button class="btn primary" id="add">${t('party.add')}</button></div></label>
      <p class="error" id="party-error"></p>
      ${duo ? `<p class="duo">${t('party.duo', { title: `<b>${esc(duo)}</b>` })}</p>` : ''}
      ${people.length > 1 ? `
        <h2>${t('party.awards')}</h2>
        <ul class="awards">${awards.map((a, i) => `<li style="--c:${HERO_BY_ID[a.winner.hero].color}; --i:${i}"><span>${t(`award.${a.award}`)}</span><b>${esc(a.winner.nick)}</b><em>${fmtNum(a.value)}</em></li>`).join('')}</ul>
        <h2>${t('party.table')}</h2>
        <table class="board"><thead><tr><th>${t('col.nick')}</th><th>${t('col.hero')}</th><th>${t('col.messages')}</th><th>${t('col.hours')}</th><th>${t('col.tokens')}</th></tr></thead>
        <tbody>${[...people].sort((a, b) => b.userMessages - a.userMessages).map((x, i) => `<tr style="--i:${i}"${x === me ? ' class="me"' : ''}><td>${esc(x.nick)}</td><td>${heroName(x.hero)}</td><td>${fmtNum(x.userMessages)}</td><td>${fmtNum(x.hours)}</td><td>${fmtNum(x.tokensM)}</td></tr>`).join('')}</tbody></table>
        <p class="note">${t('party.note')}</p>` : ''}
      <button class="btn" id="back">${t('party.back')}</button>
    </div>`;
  $('#copy').onclick = async () => {
    await navigator.clipboard.writeText(inviteLink()).catch(() => $('#my-link').select());
    $('#copy').textContent = t('party.copied');
  };
  $('#add').onclick = () => {
    const err = $('#party-error');
    try {
      if (people.length >= 10) throw new Error(t('party.full'));
      const f = decodeProfile($('#friend-code').value);
      state.friends = state.friends.filter((x) => encodeProfile(x) !== encodeProfile(f));
      state.friends.push(f);
      renderParty();
    } catch (e) {
      err.textContent = e.message === 'bad-code' ? t('party.bad') : e.message;
    }
  };
  $('#back').onclick = () => { $('#party').hidden = true; $('#story').hidden = false; };
  void stopMusic;
}

// ---------- boot ----------
const m = location.hash.match(/p=([A-Za-z0-9._-]+)/);
if (m) {
  try { state.inviter = decodeProfile(m[1]); } catch { state.inviter = null; }
}
const y = new Date().getFullYear();
const sel = $('#year');
for (let v = y; v >= 2023; v--) sel.insertAdjacentHTML('beforeend', `<option value="${v}">${v}</option>`);
// Wrapped season: in early January people still want last year's recap
if (new Date().getMonth() === 0) sel.value = String(y - 1);
bindLanding();
applyStatic();
