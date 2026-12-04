// 1080x1920 share card drawn on a canvas. Only numbers and titles, never message text.
import { t, fmtNum, fmtCompact, fmtHour } from './i18n.js';
import { HERO_BY_ID } from './core/heroes.js';
import { heroBadgeImage } from './badges.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, system-ui, sans-serif';

function wrap(ctx, text, x, y, maxW, lh) {
  const words = String(text).split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = w;
      y += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}

export async function drawShareCard(canvas, d, picks, roastTitle, { roast = true, url = '' } = {}) {
  const ctx = canvas.getContext('2d');
  const W = 1080;
  const H = 1920;
  const hero = HERO_BY_ID[picks.hero];

  ctx.fillStyle = '#15120f';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.8, 260, 40, W * 0.8, 260, 900);
  g.addColorStop(0, hero.color);
  g.addColorStop(1, 'rgba(21,18,15,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#f6efe6';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(t('app.title', { year: d.year }).toUpperCase(), 80, 140);

  const img = heroBadgeImage(picks.hero, hero.color);
  await img.decode().catch(() => {});
  try { ctx.drawImage(img, 80, 210, 260, 260); } catch { /* badge is optional */ }

  ctx.fillStyle = hero.color;
  ctx.font = `600 38px ${FONT}`;
  ctx.fillText(t('c.hero.kicker'), 80, 560);
  ctx.fillStyle = '#f6efe6';
  ctx.font = `900 92px ${FONT}`;
  let y = wrap(ctx, t(`hero.${picks.hero}.name`), 80, 660, W - 160, 100);

  const stats = [
    [fmtNum(d.userMessages), t('c.totals.messages')],
    [fmtNum(Math.round(d.hours)), t('c.totals.hours')],
    [fmtCompact(d.tokens.total), 'tokens'],
    [d.topModel || '-', t('c.models.kicker')],
    [`${d.streak.length}`, t('c.streak.kicker')],
    [fmtHour(d.peakHour), t('c.clock.kicker')],
  ];
  y += 40;
  stats.forEach(([v, label], i) => {
    const x = 80 + (i % 2) * 470;
    const yy = y + Math.floor(i / 2) * 210;
    ctx.fillStyle = '#f6efe6';
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText(String(v), x, yy + 80, 440);
    ctx.fillStyle = 'rgba(246,239,230,.65)';
    ctx.font = `500 34px ${FONT}`;
    ctx.fillText(label, x, yy + 130, 440);
  });
  y += 3 * 210 + 40;

  if (roast) {
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.fillRect(80, y, W - 160, 170);
    ctx.fillStyle = '#ff6b4a';
    ctx.font = `600 32px ${FONT}`;
    ctx.fillText(t('c.roast.kicker'), 120, y + 60);
    ctx.fillStyle = '#f6efe6';
    ctx.font = `800 50px ${FONT}`;
    ctx.fillText(t(`roast.${roastTitle}.name`), 120, y + 125, W - 240);
  }

  ctx.fillStyle = 'rgba(246,239,230,.55)';
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText(t('c.final.cta') + (url ? ` · ${url}` : ''), 80, H - 120, W - 160);
  ctx.font = `400 24px ${FONT}`;
  ctx.fillText(t('app.disclaimer'), 80, H - 70, W - 160);
}

export function canvasBlob(canvas) {
  return new Promise((res) => canvas.toBlob(res, 'image/png'));
}
