// 1080x1920 share card drawn on a canvas. Only numbers and titles, never message text.
import { t, fmtNum, fmtCompact, fmtHour } from './i18n.js';
import { HERO_BY_ID } from './core/heroes.js';
import { heroBadgeImage } from './badges.js';

const FONT = '"Bricolage Grotesque", "Segoe UI", "Helvetica Neue", Arial, system-ui, sans-serif';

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

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function drawShareCard(canvas, d, picks, roastTitle, { roast = true, url = '' } = {}) {
  try { await document.fonts?.ready; } catch { /* ignore */ }
  const ctx = canvas.getContext('2d');
  const W = 1080;
  const H = 1920;
  const hero = HERO_BY_ID[picks.hero];

  // Background + ambient glow
  ctx.fillStyle = '#14110e';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.82, 260, 40, W * 0.82, 260, 960);
  g.addColorStop(0, hero.color);
  g.addColorStop(0.55, 'rgba(20,17,14,0.45)');
  g.addColorStop(1, 'rgba(20,17,14,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative rings
  ctx.save();
  ctx.strokeStyle = 'rgba(248,242,232,0.08)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W - 140, 260, 260, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([12, 16]);
  ctx.beginPath();
  ctx.arc(W - 140, 260, 340, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Outer editorial frame
  ctx.strokeStyle = 'rgba(248,242,232,0.14)';
  ctx.lineWidth = 3;
  roundRect(ctx, 40, 40, W - 80, H - 80, 44);
  ctx.stroke();

  // Header pill
  ctx.fillStyle = 'rgba(248,242,232,0.1)';
  roundRect(ctx, 80, 96, 540, 68, 34);
  ctx.fill();
  ctx.fillStyle = '#f8f2e8';
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(`✳ ${t('app.title', { year: d.year }).toUpperCase()}`, 112, 142, 480);

  // Hero badge
  const img = heroBadgeImage(picks.hero, hero.color);
  await img.decode().catch(() => {});
  try { ctx.drawImage(img, 80, 204, 250, 250); } catch { /* badge is optional */ }

  ctx.fillStyle = hero.color;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(t('c.hero.kicker').toUpperCase(), 80, 530);
  ctx.fillStyle = '#f8f2e8';
  ctx.font = `900 86px ${FONT}`;
  let y = wrap(ctx, t(`hero.${picks.hero}.name`), 80, 624, W - 160, 94);

  // 2x3 stat cards
  const stats = [
    [fmtNum(d.userMessages), t('c.totals.messages')],
    [fmtNum(Math.round(d.hours)), t('c.totals.hours')],
    [fmtCompact(d.tokens.total), 'tokens'],
    [d.topModel || '-', t('c.models.kicker')],
    [`${d.streak.length}`, t('c.streak.kicker')],
    [fmtHour(d.peakHour), t('c.clock.kicker')],
  ];
  y += 28;
  stats.forEach(([v, label], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 80 + col * 470;
    const yy = y + row * 212;
    ctx.fillStyle = 'rgba(248,242,232,0.07)';
    roundRect(ctx, x, yy, 446, 184, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(248,242,232,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f8f2e8';
    ctx.font = `900 72px ${FONT}`;
    ctx.fillText(String(v), x + 28, yy + 96, 390);
    ctx.fillStyle = 'rgba(248,242,232,.68)';
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(label, x + 28, yy + 148, 390);
  });
  y += 3 * 212 + 24;

  // Roast ribbon
  if (roast) {
    ctx.fillStyle = 'rgba(255,61,127,0.16)';
    roundRect(ctx, 80, y, W - 160, 174, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,61,127,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ff6b9d';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(t('c.roast.kicker').toUpperCase(), 116, y + 60);
    ctx.fillStyle = '#f8f2e8';
    ctx.font = `900 48px ${FONT}`;
    ctx.fillText(t(`roast.${roastTitle}.name`), 116, y + 126, W - 240);
  }

  // Footer
  ctx.fillStyle = 'rgba(248,242,232,.62)';
  ctx.font = `600 28px ${FONT}`;
  ctx.fillText(t('c.final.cta') + (url ? ` · ${url}` : ''), 80, H - 122, W - 160);
  ctx.fillStyle = 'rgba(248,242,232,.42)';
  ctx.font = `400 22px ${FONT}`;
  ctx.fillText(t('app.disclaimer'), 80, H - 76, W - 160);
}

export function canvasBlob(canvas) {
  return new Promise((res) => canvas.toBlob(res, 'image/png'));
}
