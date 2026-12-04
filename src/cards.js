// Story cards. Each card: { id, theme, html, onShow(el) }.
import { t, fmtNum, fmtCompact, fmtDate, fmtHour } from './i18n.js';
import { HERO_BY_ID } from './core/heroes.js';
import { heroBadge } from './badges.js';
import { sfx } from './audio.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const big = (n, cls = '') => `<div class="big ${cls}" data-count="${n}">0</div>`;

function bars(values, labels, { highlight = -1, cls = '' } = {}) {
  const max = Math.max(1, ...values);
  return `<div class="bars ${cls}">${values.map((v, i) => `
    <div class="bar ${i === highlight ? 'hi' : ''}" title="${esc(labels[i])}: ${v}">
      <span style="--h:${(v / max) * 100}%"></span><em>${esc(labels[i])}</em>
    </div>`).join('')}</div>`;
}

export function buildCards(d, picks, roastTitle, { roast = true } = {}) {
  const cards = [];
  const months = t('months');

  cards.push({
    id: 'intro', theme: 'ink',
    html: `<p class="kicker">${t('c.intro.kicker', { year: d.year })}</p>
      <h1 class="display">${t('c.intro.title')}</h1>
      <p class="lead">${t('c.intro.first', { date: fmtDate(d.firstDay) })}</p>
      ${d.hasCode && !d.hasAi ? `<p class="note">${t('c.intro.codeNote', { date: fmtDate(d.firstDay) })}</p>` : ''}`,
  });

  cards.push({
    id: 'totals', theme: 'coral',
    html: `<p class="kicker">${t('c.totals.kicker')}</p>
      <div class="stack">
        <div>${big(d.conversations)}<p class="label">${t('c.totals.conversations')}</p></div>
        <div>${big(d.userMessages)}<p class="label">${t('c.totals.messages')}</p></div>
        <div>${big(Math.round(d.hours))}<p class="label">${t('c.totals.hours')}</p></div>
      </div>
      <p class="note">${t('c.totals.joke', { movies: fmtNum(Math.max(1, Math.round(d.hours / 2))) })}</p>`,
  });

  if (d.hasAi && d.hasCode) {
    const pc = Math.round(d.codeShare * 100);
    const verdict = pc >= 65 ? 'c.split.verdictCode' : pc <= 35 ? 'c.split.verdictAi' : 'c.split.verdictMix';
    cards.push({
      id: 'split', theme: 'mint',
      html: `<p class="kicker">${t('c.split.kicker')}</p>
        <div class="split"><div style="--w:${100 - pc}%"><b>${100 - pc}%</b>${t('c.split.ai')}</div>
        <div style="--w:${pc}%"><b>${pc}%</b>${t('c.split.code')}</div></div>
        <h2 class="display sm">${t(verdict)}</h2>`,
    });
  }

  if (d.models.length >= 2) {
    const opts = d.models.slice(0, 4).map((m) => m.name).sort(() => Math.random() - 0.5);
    cards.push({
      id: 'quiz', theme: 'violet', interactive: true,
      html: `<p class="kicker">${t('c.quiz.kicker')}</p>
        <h2 class="display sm">${t('c.quiz.title')}</h2>
        <div class="quiz">${opts.map((o) => `<button data-opt="${esc(o)}">${esc(o)}</button>`).join('')}</div>
        <p class="quiz-out lead"></p>`,
      onShow(el) {
        el.querySelectorAll('.quiz button').forEach((b) => {
          b.onclick = (e) => {
            e.stopPropagation();
            const ok = b.dataset.opt === d.topModel;
            el.querySelectorAll('.quiz button').forEach((x) => {
              x.disabled = true;
              if (x.dataset.opt === d.topModel) x.classList.add('right');
            });
            if (!ok) b.classList.add('wrong');
            sfx(ok ? 'right' : 'wrong');
            el.querySelector('.quiz-out').textContent = ok ? t('c.quiz.right') : t('c.quiz.wrong', { model: d.topModel });
          };
        });
      },
    });
  }

  if (d.models.length) {
    const top = d.models.slice(0, 5);
    const max = top[0].n;
    cards.push({
      id: 'models', theme: 'sun',
      html: `<p class="kicker">${t('c.models.kicker')}</p>
        <h2 class="display sm">${t('c.models.title', { model: esc(d.topModel) })}</h2>
        <ol class="race">${top.map((m, i) => `<li style="--w:${(m.n / max) * 100}%; --i:${i}">
          <span class="race-name">${esc(m.name)}</span><span class="race-bar"></span>
          <span class="race-n">${t('c.models.msgs', { n: fmtNum(m.n) })}</span></li>`).join('')}</ol>`,
    });
  }

  if (d.tokens.total > 0) {
    cards.push({
      id: 'tokens', theme: 'ink',
      html: `<p class="kicker">${t('c.tokens.kicker')}</p>
        <h2 class="display">${t('c.tokens.title', { n: fmtCompact(d.tokens.total) })}</h2>
        <p class="lead">${t('c.tokens.hp', { n: fmtNum(d.harryPotters, d.harryPotters < 10 ? 1 : 0) })}</p>
        ${d.tokens.real ? `<p class="note">${t('c.tokens.cache', { pct: Math.round(d.tokens.cacheShare * 100) })}</p>` : ''}
        ${d.tokens.estimated ? `<p class="note">${t('c.tokens.estimated')}</p>` : ''}
        ${d.shortConversations ? `<p class="lead ghost">👻 ${t('c.tokens.ghost', { n: fmtNum(d.shortConversations) })}</p>` : ''}`,
    });
  }

  if (d.projectCount) {
    cards.push({
      id: 'projects', theme: 'mint',
      html: `<p class="kicker">${t('c.projects.kicker')}</p>
        <h2 class="display sm">${t('c.projects.title', { n: d.projectCount })}</h2>
        ${d.topProject ? `<p class="lead">${t('c.projects.top', { name: `<b>${esc(d.topProject.name)}</b>`, n: fmtNum(d.topProject.messages) })}</p>` : ''}
        ${d.longestProject ? `<p class="lead">${t('c.projects.long', { name: `<b>${esc(d.longestProject.name)}</b>`, days: d.longestProject.days })}</p>` : ''}`,
    });
  }

  const clockLine = d.nightShare >= 0.15 ? t('c.clock.night', { pct: Math.round(d.nightShare * 100) })
    : d.morningShare >= 0.25 ? t('c.clock.morning', { pct: Math.round(d.morningShare * 100) }) : t('c.clock.day');
  cards.push({
    id: 'clock', theme: 'violet',
    html: `<p class="kicker">${t('c.clock.kicker')}</p>
      <h2 class="display sm">${t('c.clock.title', { hour: fmtHour(d.peakHour) })}</h2>
      ${bars(d.hourly, d.hourly.map((_, i) => (i % 6 === 0 ? String(i) : '')), { highlight: d.peakHour, cls: 'hours' })}
      <p class="lead">${clockLine}</p>`,
  });

  cards.push({
    id: 'streak', theme: 'coral',
    html: `<p class="kicker">${t('c.streak.kicker')}</p>
      ${big(d.streak.length)}<h2 class="display sm">${t('c.streak.title', { n: d.streak.length })}</h2>
      ${d.streak.start ? `<p class="note">${t('c.streak.range', { start: fmtDate(d.streak.start), end: fmtDate(d.streak.end) })}</p>` : ''}
      <p class="lead">${t('c.streak.days', { n: d.activeDays })}</p>
      ${d.busiestDay ? `<p class="lead">${t('c.streak.busiest', { date: fmtDate(d.busiestDay.day), n: d.busiestDay.messages })}</p>` : ''}`,
  });

  const activeMonths = d.months.filter((v) => v > 0).length;
  if (activeMonths >= 2) {
    const peakM = d.months.indexOf(Math.max(...d.months));
    cards.push({
      id: 'months', theme: 'sun',
      html: `<p class="kicker">${t('c.months.kicker')}</p>
        <h2 class="display sm">${t('c.months.title', { month: months[peakM] })}</h2>
        ${bars(d.months, months.map((m) => m.slice(0, 3)), { highlight: peakM, cls: 'months' })}
        ${d.comebackMonth != null ? `<p class="lead">${t('c.months.comeback', { month: months[d.comebackMonth] })}</p>` : ''}`,
    });
  }

  if (d.toolCalls) {
    const top = d.tools.slice(0, 6);
    cards.push({
      id: 'tools', theme: 'ink',
      html: `<p class="kicker">${t('c.tools.kicker')}</p>
        <h2 class="display sm">${t('c.tools.title', { n: fmtNum(d.toolCalls) })}</h2>
        <ul class="chips">${top.map((x) => `<li><b>${esc(x.name)}</b> ${fmtNum(x.n)}</li>`).join('')}</ul>
        ${d.subagents ? `<p class="lead">${t('c.tools.agents', { n: fmtNum(d.subagents) })}</p>` : ''}`,
    });
  }

  if (roast) {
    const r = d.roast;
    const rows = ['prayer', 'shout', 'fix', 'fixChain', 'bribe', 'ultrathink', 'insult', 'polite', 'absolutelyRight'];
    const vars = { n: fmtNum(r[{ prayer: 'prayer', shouter: 'shout', briber: 'bribe', ultrathinker: 'ultrathink', fixer: 'fix', savage: 'insult' }[roastTitle] || 'polite']), chain: r.fixChain, pct: Math.round(r.politeRate * 100) };
    cards.push({
      id: 'roast', theme: 'hot',
      html: `<p class="kicker">${t('c.roast.kicker')}</p>
        <h2 class="display sm">${t(`roast.${roastTitle}.name`)}</h2>
        <p class="lead">${t(`roast.${roastTitle}.desc`, vars)}</p>
        <ul class="ledger">${rows.map((k) => `<li class="${r[k] ? '' : 'zero'}"><span>${t(`c.roast.${k}`)}</span><b>${fmtNum(r[k])}</b></li>`).join('')}</ul>`,
    });
  }

  const hero = HERO_BY_ID[picks.hero];
  cards.push({
    id: 'hero', theme: 'hero', color: hero.color,
    html: `<p class="kicker">${t('c.hero.kicker')}</p>
      <div class="badge">${heroBadge(picks.hero, hero.color)}</div>
      <h1 class="display">${t(`hero.${picks.hero}.name`)}</h1>
      <p class="lead">${t(`hero.${picks.hero}.because`, Object.fromEntries(Object.entries(picks.vars).map(([k, v]) => [k, k === 'pct' ? v : fmtNum(v)])))}</p>
      <p class="note">${t('c.hero.side', { name: t(`hero.${picks.sidekick}.name`) })}</p>`,
  });

  cards.push({
    id: 'final', theme: 'final', color: hero.color, interactive: true,
    html: `<p class="kicker">${t('c.final.kicker')}</p>
      <canvas class="share-preview" width="1080" height="1920"></canvas>
      <div class="actions">
        <button class="btn primary" data-act="download">${t('c.final.download')}</button>
        <button class="btn" data-act="share" hidden>${t('c.final.share')}</button>
        <button class="btn" data-act="party">${t('c.final.party')}</button>
      </div>`,
  });

  return cards;
}

export function countUp(el) {
  el.querySelectorAll('[data-count]').forEach((n) => {
    const target = Number(n.dataset.count);
    const start = performance.now();
    const dur = 1100;
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      n.textContent = fmtNum(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
