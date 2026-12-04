import { t, setLang, getLang, fmtNum } from './i18n.js';
import { mergeSummaries } from './core/summary.js';
import { derive } from './core/derive.js';
import { pickHeroes, pickRoastTitle, HERO_BY_ID } from './core/heroes.js';
import { profileFromDerived, encodeProfile, decodeProfile, partyAwards } from './core/party.js';
import { loadClaudeCodeFiles, loadClaudeAiFile, loadSummaryJson } from './load.js';
import { buildCards, countUp, esc } from './cards.js';
import { drawShareCard, canvasBlob } from './share.js';
import { startMusic, stopMusic, sfx, isMuted, setMuted } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const state = { sources: {}, inviter: null, result: null, friends: [] };
const SITE = location.origin + location.pathname;

// ---------- i18n on static markup ----------
function applyStatic() {
  document.documentElement.lang = getLang();
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n, { year: yearValue() }); });
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('on', b.dataset.lang === getLang()));
  document.title = t('app.title', { year: yearValue() }) + ' · Unofficial Wrapped';
  renderLoaded();
  renderInvite();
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
  const jsonl = arr.filter((f) => f.name.endsWith('.jsonl'));
  if (jsonl.length) state.sources.code = await loadClaudeCodeFiles(jsonl, year, progress);
  for (const f of arr) {
    if (/\.zip$/i.test(f.name) || /conversations.*\.json$/i.test(f.name)) state.sources.ai = await loadClaudeAiFile(f, year);
    else if (/\.json$/i.test(f.name)) state.sources.code = await loadSummaryJson(f, year);
  }
}

function bindLanding() {
  $('#pick-code').onclick = () => $('#in-code').click();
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
  drop.addEventListener('drop', (e) => { e.preventDefault(); guard(() => handleFiles(e.dataTransfer.files)); });

  document.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => { setLang(b.dataset.lang); applyStatic(); if (state.result) startStory(state.story?.index || 0); }; });
  $('#go').onclick = () => {
    const merged = mergeSummaries([state.sources.code, state.sources.ai]);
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
  };
  document.addEventListener('click', (e) => { if (e.target.closest('.btn, .langs button')) sfx('click'); }, true);
}

// ---------- story ----------
function startStory(index) {
  const { d, picks, roastTitle, roast } = state.result;
  const cards = buildCards(d, picks, roastTitle, { roast });
  const root = $('#story');
  $('#landing').hidden = true;
  $('#party').hidden = true;
  root.hidden = false;
  root.innerHTML = `<div class="progress">${cards.map(() => '<i><b></b></i>').join('')}</div>
    <div class="deck">${cards.map((c) => `<section class="card theme-${c.theme}" ${c.color ? `style="--hero:${c.color}"` : ''} data-id="${c.id}"><div class="inner">${c.html}</div></section>`).join('')}</div>
    <div class="story-foot"><span>${t('nav.hint')}</span><button class="link" id="restart">${t('nav.restart')}</button><button class="link" id="mute" aria-pressed="${isMuted()}">${isMuted() ? '🔇' : '🔊'}</button></div>`;
  state.story = { cards, index: 0 };
  $('#restart').onclick = (e) => { e.stopPropagation(); show(0); };
  $('#mute').onclick = (e) => {
    e.stopPropagation();
    setMuted(!isMuted());
    e.target.textContent = isMuted() ? '🔇' : '🔊';
    e.target.setAttribute('aria-pressed', isMuted());
  };
  root.onclick = (e) => {
    if (e.target.closest('button, a, canvas')) return;
    const x = e.clientX / window.innerWidth;
    show(state.story.index + (x < 0.33 ? -1 : 1));
  };
  show(Math.min(index, cards.length - 1));
}

function show(i) {
  const { cards } = state.story;
  if (i < 0 || i >= cards.length) return;
  if (i !== state.story.index) sfx(cards[i].id === 'hero' ? 'reveal' : 'next');
  state.story.index = i;
  const secs = document.querySelectorAll('#story .card');
  secs.forEach((s, n) => s.classList.toggle('active', n === i));
  document.querySelectorAll('#story .progress i').forEach((b, n) => b.classList.toggle('done', n <= i));
  const el = secs[i];
  el.classList.remove('enter');
  void el.offsetWidth;
  el.classList.add('enter');
  countUp(el);
  cards[i].onShow?.(el);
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
  el.querySelector('[data-act=party]').onclick = (e) => { e.stopPropagation(); openParty(); };
}

document.addEventListener('keydown', (e) => {
  if ($('#story').hidden || !state.story) return;
  if (e.key === 'ArrowRight' || e.key === ' ') show(state.story.index + 1);
  if (e.key === 'ArrowLeft') show(state.story.index - 1);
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
        <ul class="awards">${awards.map((a) => `<li style="--c:${HERO_BY_ID[a.winner.hero].color}"><span>${t(`award.${a.award}`)}</span><b>${esc(a.winner.nick)}</b><em>${fmtNum(a.value)}</em></li>`).join('')}</ul>
        <h2>${t('party.table')}</h2>
        <table class="board"><thead><tr><th>${t('col.nick')}</th><th>${t('col.hero')}</th><th>${t('col.messages')}</th><th>${t('col.hours')}</th><th>${t('col.tokens')}</th></tr></thead>
        <tbody>${[...people].sort((a, b) => b.userMessages - a.userMessages).map((x) => `<tr${x === me ? ' class="me"' : ''}><td>${esc(x.nick)}</td><td>${heroName(x.hero)}</td><td>${fmtNum(x.userMessages)}</td><td>${fmtNum(x.hours)}</td><td>${fmtNum(x.tokensM)}</td></tr>`).join('')}</tbody></table>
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
