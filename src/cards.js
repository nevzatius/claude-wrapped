// Story cards. Each card: { id, theme, art, html, onShow(el) }.
import { t, fmtNum, fmtCompact, fmtDate, fmtHour } from './i18n.js';
import { HERO_BY_ID } from './core/heroes.js';
import { heroBadge } from './badges.js';
import { sfx } from './audio.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const big = (n, cls = '') => `<div class="big ${cls}" data-count="${n}">0</div>`;

// Inline emphasis helpers (always pass escaped strings or numbers)
const hl = (v) => `<mark class="hl">${v}</mark>`;
const num = (v) => `<strong class="em-num">${v}</strong>`;
const ed = (v) => `<em class="ed-serif">${v}</em>`;
const wavy = (v) => `<u class="wavy">${v}</u>`;
const ghostWord = (txt) => `<div class="outline-bg" aria-hidden="true">${esc(txt)}</div>`;

// Split HTML string into masked word spans for curtain-rise animation (preserves inline tags)
function curtain(html) {
  const tokens = String(html).match(/(<[^>]+>[\s\S]*?<\/[^>]+>|\S+)/g) || [];
  return tokens
    .map((tok, i) => `<span class="w-mask"><span class="w" style="--wi:${i}">${tok}</span></span>`)
    .join(' ');
}

// Wrap editorial emphasis around a known keyword in the intro title
function styleIntroTitle(raw) {
  return esc(raw).replace(/\b(epey|a lot)\b/i, (m) => ed(m));
}

// Top + bottom counter-scrolling kinetic ribbons (full-bleed inside .card)
function ribbons(topText, botText = topText) {
  const rep = (txt) => `${esc(txt)} ✳ `.repeat(4);
  return `
    <div class="ribbon ribbon-top" aria-hidden="true"><div class="ribbon-track"><span>${rep(topText)}</span><span>${rep(topText)}</span></div></div>
    <div class="ribbon ribbon-bot" aria-hidden="true"><div class="ribbon-track rev"><span>${rep(botText)}</span><span>${rep(botText)}</span></div></div>`;
}

// Rich full-bleed 360x640 animated SVG backdrops covering top, middle and bottom
const ART = {
  intro: `<svg class="card-art art-intro" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class="spin-slow" style="transform-origin:78px 112px">
      <circle cx="78" cy="112" r="76" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="6 9" opacity=".28"/>
      <path d="M78 72l8 30 30 8-30 8-8 30-8-30-30-8 30-8z" fill="currentColor" opacity=".22"/>
    </g>
    <g class="spin-rev" style="transform-origin:295px 525px">
      <circle cx="295" cy="525" r="96" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="10 10" opacity=".24"/>
      <circle cx="295" cy="525" r="56" fill="currentColor" opacity=".1"/>
      <path d="M295 480l9 34 34 9-34 9-9 34-9-34-34-9 34-9z" fill="currentColor" opacity=".2"/>
    </g>
    <path class="wave-drift" d="M-40 165Q90 120 200 165T420 165" fill="none" stroke="currentColor" stroke-width="2" opacity=".18"/>
    <path class="wave-drift rev" d="M-40 495Q90 450 200 495T420 495" fill="none" stroke="currentColor" stroke-width="2" opacity=".18"/>
  </svg>`,

  totals: `<svg class="card-art art-totals" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class="float-a">
      <circle cx="62" cy="94" r="46" fill="none" stroke="currentColor" stroke-width="3" opacity=".18"/>
      <circle cx="62" cy="94" r="22" fill="currentColor" opacity=".12"/>
      <path d="M180 78v28M166 92h28" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".2"/>
      <rect x="242" y="64" width="38" height="38" rx="9" transform="rotate(18 261 83)" fill="none" stroke="currentColor" stroke-width="3" opacity=".2"/>
    </g>
    <g class="pulse-slow" style="transform-origin:330px 310px">
      <circle cx="330" cy="310" r="150" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="8 10" opacity=".18"/>
      <circle cx="330" cy="310" r="105" fill="none" stroke="currentColor" stroke-width="2" opacity=".14"/>
    </g>
    <g class="eq-bars" opacity=".18" fill="currentColor">
      <rect x="20" y="555" width="16" height="55" rx="6"/>
      <rect x="46" y="530" width="16" height="80" rx="6"/>
      <rect x="72" y="568" width="16" height="42" rx="6"/>
      <rect x="98" y="542" width="16" height="68" rx="6"/>
      <rect x="124" y="560" width="16" height="50" rx="6"/>
      <rect x="150" y="524" width="16" height="86" rx="6"/>
      <rect x="176" y="552" width="16" height="58" rx="6"/>
      <rect x="202" y="536" width="16" height="74" rx="6"/>
      <rect x="228" y="564" width="16" height="46" rx="6"/>
      <rect x="254" y="528" width="16" height="82" rx="6"/>
      <rect x="280" y="548" width="16" height="62" rx="6"/>
      <rect x="306" y="560" width="16" height="50" rx="6"/>
      <rect x="332" y="538" width="16" height="72" rx="6"/>
    </g>
  </svg>`,

  split: `<svg class="card-art art-split" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path class="wave-drift" d="M-30 130L390 72M-30 154L390 96" stroke="currentColor" stroke-width="2" opacity=".2"/>
    <g class="float-a">
      <rect x="236" y="72" width="84" height="58" rx="12" fill="none" stroke="currentColor" stroke-width="3" opacity=".22"/>
      <path d="M254 94l12 9-12 9M274 112h24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".24"/>
    </g>
    <g class="float-b">
      <path d="M44 504h82a14 14 0 0 1 14 14v34a14 14 0 0 1-14 14H72l-22 18v-18h-6a14 14 0 0 1-14-14v-34a14 14 0 0 1 14-14z" fill="none" stroke="currentColor" stroke-width="3" opacity=".22"/>
      <circle cx="66" cy="535" r="4" fill="currentColor" opacity=".24"/>
      <circle cx="84" cy="535" r="4" fill="currentColor" opacity=".24"/>
      <circle cx="102" cy="535" r="4" fill="currentColor" opacity=".24"/>
    </g>
    <path class="wave-drift rev" d="M-30 568L390 510" stroke="currentColor" stroke-width="2" stroke-dasharray="10 10" opacity=".2"/>
  </svg>`,

  quiz: `<svg class="card-art art-quiz" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <text class="float-a" x="34" y="142" font-size="112" font-weight="900" fill="currentColor" opacity=".16">?</text>
    <text class="float-b" x="258" y="572" font-size="126" font-weight="900" fill="currentColor" opacity=".15">?</text>
    <g class="spin-slow" style="transform-origin:286px 118px">
      <circle cx="286" cy="118" r="54" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="6 8" opacity=".24"/>
    </g>
    <g class="spin-rev" style="transform-origin:70px 536px">
      <circle cx="70" cy="536" r="64" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 9" opacity=".22"/>
    </g>
  </svg>`,

  models: `<svg class="card-art art-models" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class="float-a">
      <path d="M46 112l16-30 18 22 18-22 16 30v16H46z" fill="currentColor" opacity=".18"/>
      <circle cx="80" cy="70" r="5" fill="currentColor" opacity=".24"/>
    </g>
    <g class="spin-slow" style="transform-origin:290px 105px">
      <path d="M290 66l8 28 28 8-28 8-8 28-8-28-28-8 28-8z" fill="currentColor" opacity=".16"/>
    </g>
    <g class="wave-drift" opacity=".16" fill="currentColor">
      <rect x="0" y="544" width="28" height="20"/><rect x="56" y="544" width="28" height="20"/><rect x="112" y="544" width="28" height="20"/>
      <rect x="168" y="544" width="28" height="20"/><rect x="224" y="544" width="28" height="20"/><rect x="280" y="544" width="28" height="20"/><rect x="336" y="544" width="28" height="20"/>
      <rect x="28" y="564" width="28" height="20"/><rect x="84" y="564" width="28" height="20"/><rect x="140" y="564" width="28" height="20"/>
      <rect x="196" y="564" width="28" height="20"/><rect x="252" y="564" width="28" height="20"/><rect x="308" y="564" width="28" height="20"/>
    </g>
  </svg>`,

  tokens: `<canvas class="token-sim" width="360" height="640" aria-hidden="true"></canvas>`,

  projects: `<svg class="card-art art-projects" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class="float-a" opacity=".24">
      <path d="M52 104L126 78L192 122L110 142Z" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="52" cy="104" r="7" fill="currentColor"/><circle cx="126" cy="78" r="9" fill="currentColor"/>
      <circle cx="192" cy="122" r="6" fill="currentColor"/><circle cx="110" cy="142" r="7" fill="currentColor"/>
    </g>
    <g class="float-b" opacity=".22">
      <path d="M168 532L248 498L318 548L228 576Z" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="168" cy="532" r="7" fill="currentColor"/><circle cx="248" cy="498" r="10" fill="currentColor"/>
      <circle cx="318" cy="548" r="6" fill="currentColor"/><circle cx="228" cy="576" r="8" fill="currentColor"/>
    </g>
  </svg>`,

  clock: `<svg class="card-art art-clock" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class="float-a">
      <path d="M74 72a28 28 0 1 0 26 40A22 22 0 0 1 74 72z" fill="currentColor" opacity=".24"/>
      <circle cx="118" cy="82" r="3.5" fill="currentColor" opacity=".32"/>
      <circle cx="136" cy="106" r="2.5" fill="currentColor" opacity=".25"/>
    </g>
    <g class="spin-slow" style="transform-origin:180px 585px">
      <circle cx="180" cy="585" r="115" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 10" opacity=".25"/>
      <circle cx="180" cy="585" r="82" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".18"/>
    </g>
    <g class="clock-hand" style="transform-origin:180px 585px">
      <path d="M180 585V510" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".28"/>
    </g>
  </svg>`,

  streak: `<svg class="card-art art-streak" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class="pulse-slow" style="transform-origin:78px 104px">
      <path d="M78 58c16 24 28 40 28 62a30 30 0 1 1-60 0c0-16 8-28 15-38 2 12 8 18 12 18-3-14 0-28 5-42z" fill="currentColor" opacity=".2"/>
    </g>
    <g class="wave-drift" opacity=".18">
      <path d="M-20 560Q40 500 100 560T220 560T340 560T420 560V640H-20Z" fill="currentColor"/>
    </g>
    <g class="wave-drift rev" opacity=".12">
      <path d="M-20 582Q40 526 100 582T220 582T340 582T420 582V640H-20Z" fill="currentColor"/>
    </g>
  </svg>`,

  months: `<svg class="card-art art-months" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path class="wave-drift" d="M-40 104Q50 62 140 104T320 104T460 104" fill="none" stroke="currentColor" stroke-width="3" opacity=".22"/>
    <path class="wave-drift rev" d="M-40 128Q50 86 140 128T320 128T460 128" fill="none" stroke="currentColor" stroke-width="2" opacity=".16"/>
    <path class="wave-drift" d="M-40 532Q50 490 140 532T320 532T460 532" fill="none" stroke="currentColor" stroke-width="3" opacity=".22"/>
    <path class="wave-drift rev" d="M-40 558Q50 516 140 558T320 558T460 558" fill="none" stroke="currentColor" stroke-width="2" opacity=".16"/>
  </svg>`,

  tools: `<svg class="card-art art-tools" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect x="18" y="54" width="324" height="532" rx="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="8 8" opacity=".18"/>
    <g class="float-a" font-family="monospace" font-weight="800" font-size="16" fill="currentColor" opacity=".18">
      <text x="36" y="102">&gt;_ run()</text>
      <text x="238" y="556">{ tools++ }</text>
      <text x="36" y="556">0x2026</text>
    </g>
  </svg>`,

  roast: `<svg class="card-art art-roast" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path class="wave-drift" d="M-40 84L400 44" stroke="currentColor" stroke-width="14" stroke-dasharray="22 16" opacity=".16"/>
    <path class="wave-drift rev" d="M-40 596L400 556" stroke="currentColor" stroke-width="14" stroke-dasharray="22 16" opacity=".16"/>
  </svg>`,

  hero: `<svg class="card-art art-hero" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class="spin-slow" style="transform-origin:180px 260px">
      <circle cx="180" cy="260" r="158" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="5 9" opacity=".26"/>
      <circle cx="180" cy="260" r="228" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="12 12" opacity=".18"/>
    </g>
    <g class="spin-rev" style="transform-origin:180px 260px" opacity=".12" stroke="currentColor" stroke-width="2">
      <line x1="180" y1="20" x2="180" y2="500"/>
      <line x1="-40" y1="260" x2="400" y2="260"/>
      <line x1="20" y1="100" x2="340" y2="420"/>
      <line x1="340" y1="100" x2="20" y2="420"/>
    </g>
  </svg>`,

  final: `<svg class="card-art art-final" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect x="16" y="48" width="328" height="544" rx="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="6 10" opacity=".18"/>
    <g class="float-a" fill="currentColor" opacity=".24">
      <circle cx="52" cy="96" r="5"/><rect x="292" y="88" width="12" height="12" rx="3" transform="rotate(25 298 94)"/>
      <circle cx="304" cy="542" r="6"/><rect x="46" y="532" width="12" height="12" rx="3" transform="rotate(-18 52 538)"/>
    </g>
  </svg>`,
};

const GHOST_HEIGHTS = [28, 46, 34, 62, 42, 68, 38, 54, 30, 50, 40];

// Real-time falling token waterfall that piles up into a mountain scaled to total tokens
function runTokenMountain(cardEl, totalTokens) {
  const cv = cardEl.querySelector('.token-sim');
  if (!cv) return null;
  const ctx = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;

  // Scale mountain target height logarithmically: ~50K -> 16%, 10M -> 34%, 2B+ -> 56% of card
  const logVal = Math.log10(Math.max(10000, totalTokens || 10000));
  const scale = Math.max(0.16, Math.min(0.58, (logVal - 4) / 5.6 * 0.44 + 0.16));

  const COLS = 72;
  const colW = W / COLS;
  const heights = new Float32Array(COLS);
  const targetProfile = new Float32Array(COLS);
  for (let i = 0; i < COLS; i++) {
    const nx = (i / (COLS - 1)) * 2 - 1; // -1 .. 1
    // Main central peak + secondary shoulder peak for natural mountain silhouette
    const mainPeak = Math.exp(-(nx * nx) / 0.34);
    const sidePeak = 0.52 * Math.exp(-((nx + 0.42) * (nx + 0.42)) / 0.16);
    const rightRidge = 0.42 * Math.exp(-((nx - 0.48) * (nx - 0.48)) / 0.18);
    targetProfile[i] = Math.min(1, Math.max(mainPeak, sidePeak, rightRidge) * 0.92 + 0.08) * (H * scale);
  }

  const totalMassGoal = targetProfile.reduce((a, b) => a + b, 0);
  let depositedMass = 0;

  const COLORS = ['#ffd23f', '#ff9a5c', '#ff6b4a', '#5ef0bb', '#f8f2e8'];
  const drops = [];
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    for (let i = 0; i < COLS; i++) heights[i] = targetProfile[i];
    depositedMass = totalMassGoal;
  }

  const BAR_X = 34;
  const BAR_Y = 58;
  const BAR_W = W - 68;
  const BAR_H = 10;

  let raf = 0;
  let running = true;
  let frame = 0;

  function relaxSand() {
    const maxSlope = 4.2;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < COLS - 1; i++) {
        const diff = heights[i] - heights[i + 1];
        if (Math.abs(diff) > maxSlope) {
          const move = (Math.abs(diff) - maxSlope) * 0.38 * Math.sign(diff);
          heights[i] -= move;
          heights[i + 1] += move;
        }
      }
    }
  }

  function step() {
    if (!running) return;
    frame += 1;
    const progress = Math.min(1, depositedMass / Math.max(1, totalMassGoal));

    // Spawn falling token grains from the top dispenser bar while bar still has tokens
    if (progress < 1) {
      const spawnCount = Math.ceil(4 + scale * 9);
      for (let s = 0; s < spawnCount; s++) {
        // Bias horizontal spawn toward columns that still need height
        const u = (Math.random() + Math.random()) * 0.5; // bell-ish 0..1
        const jitter = (Math.random() - 0.5) * 0.32;
        const normX = Math.max(0.03, Math.min(0.97, u + jitter));
        const x = BAR_X + normX * BAR_W;
        drops.push({
          x,
          y: BAR_Y + BAR_H + Math.random() * 8,
          vx: (W * 0.5 - x) * 0.0025 + (Math.random() - 0.5) * 0.7,
          vy: 3.8 + Math.random() * 3.6,
          sz: 2.6 + Math.random() * 2.6,
          c: COLORS[(frame + s) % COLORS.length],
        });
      }
    }

    ctx.clearRect(0, 0, W, H);

    // 1. Draw top token reservoir bar (drains as mountain builds)
    const remain = Math.max(0, 1 - progress);
    ctx.fillStyle = 'rgba(248, 242, 232, 0.1)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(BAR_X, BAR_Y, BAR_W, BAR_H, 5);
    else ctx.rect(BAR_X, BAR_Y, BAR_W, BAR_H);
    ctx.fill();

    if (remain > 0.005) {
      const grad = ctx.createLinearGradient(BAR_X, 0, BAR_X + BAR_W, 0);
      grad.addColorStop(0, '#ff6b4a');
      grad.addColorStop(0.5, '#ffd23f');
      grad.addColorStop(1, '#2fd39b');
      ctx.fillStyle = grad;
      const rw = BAR_W * remain;
      const rx = BAR_X + (BAR_W - rw) * 0.5; // drains symmetrically toward center spout
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, BAR_Y, rw, BAR_H, 5);
      else ctx.rect(rx, BAR_Y, rw, BAR_H);
      ctx.fill();
    }

    // 2. Update & draw falling token particles
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i];
      p.vy += 0.28;
      p.x += p.vx;
      p.y += p.vy;
      const ci = Math.max(0, Math.min(COLS - 1, Math.floor(p.x / colW)));
      const groundY = H - heights[ci];
      if (p.y >= groundY) {
        const gain = Math.min(4.6, Math.max(1.2, (targetProfile[ci] - heights[ci]) * 0.14 + 1.1));
        if (heights[ci] < targetProfile[ci] * 1.06) {
          heights[ci] += gain;
          depositedMass += gain;
        }
        drops.splice(i, 1);
        continue;
      }
      ctx.fillStyle = p.c;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(p.x - p.sz * 0.5, p.y - p.sz * 0.5, p.sz, p.sz * 1.35);
    }
    ctx.globalAlpha = 1;

    relaxSand();

    // 3. Draw accumulated token mountain (back shadow ridge + glowing front pile)
    const mGrad = ctx.createLinearGradient(0, H - H * scale, 0, H);
    mGrad.addColorStop(0, 'rgba(255, 210, 63, 0.42)');
    mGrad.addColorStop(0.45, 'rgba(255, 107, 74, 0.30)');
    mGrad.addColorStop(1, 'rgba(47, 211, 155, 0.16)');

    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let i = 0; i < COLS; i++) {
      const cx = i * colW + colW * 0.5;
      const cy = H - heights[i];
      ctx.lineTo(cx, cy);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Glowing crest line along the mountain ridge
    ctx.strokeStyle = 'rgba(255, 210, 63, 0.62)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < COLS; i++) {
      const cx = i * colW + colW * 0.5;
      const cy = H - heights[i];
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();

    if (progress < 1 || drops.length > 0) {
      raf = requestAnimationFrame(step);
    }
  }

  raf = requestAnimationFrame(step);
  return () => { running = false; cancelAnimationFrame(raf); };
}

function bars(values, labels, { highlight = -1, cls = '', ghostBefore = 0, sqrtScale = false } = {}) {
  const max = Math.max(1, ...values);
  return `<div class="bars ${cls}">${values.map((v, i) => {
    const isGhost = v === 0 && i < ghostBefore;
    const pct = isGhost
      ? GHOST_HEIGHTS[i % GHOST_HEIGHTS.length]
      : v === 0 ? 0 : (sqrtScale ? Math.max(12, Math.sqrt(v / max) * 100) : (v / max) * 100);
    const title = isGhost ? `${esc(labels[i])}: ${t('c.months.noData')}` : `${esc(labels[i])}: ${v}`;
    return `<div class="bar ${i === highlight ? 'hi' : ''} ${isGhost ? 'ghost-bar' : ''}" style="--i:${i}" title="${title}">
      <span style="--h:${pct}%"></span><em>${esc(labels[i])}</em>
    </div>`;
  }).join('')}</div>`;
}

export function buildCards(d, picks, roastTitle, { roast = true } = {}) {
  const cards = [];
  const months = t('months');

  // 1. INTRO — Curtain word reveal + editorial serif + highlighter date
  cards.push({
    id: 'intro', theme: 'ink',
    art: `${ART.intro}${ribbons(`WRAPPED ${d.year}`, `CLAUDE RECAP ${d.year}`)}${ghostWord(d.year)}`,
    html: `<p class="kicker">${t('c.intro.kicker', { year: d.year })}</p>
      <h1 class="display fx-curtain">${curtain(styleIntroTitle(t('c.intro.title')))}</h1>
      <p class="lead">${t('c.intro.first', { date: hl(esc(fmtDate(d.firstDay))) })}</p>
      ${d.hasCode && !d.hasAi && d.spanDays <= 35 ? `<p class="note">${t('c.intro.codeNote', { date: esc(fmtDate(d.firstDay)) })}</p>` : ''}`,
  });

  // 2. TOTALS — Staggered stat rows + clean emphasis movie count
  const movies = fmtNum(Math.max(1, Math.round(d.hours / 2)));
  cards.push({
    id: 'totals', theme: 'coral',
    art: `${ART.totals}${ribbons(t('c.totals.kicker').toUpperCase(), `${d.year} WRAPPED`)}${ghostWord('STATS')}`,
    html: `<p class="kicker">${t('c.totals.kicker')}</p>
      <div class="stack">
        <div class="stat-row" style="--i:0"><span class="stat-ico" aria-hidden="true">💬</span><div>${big(d.conversations, 'fx-spring')}<p class="label">${t('c.totals.conversations')}</p></div></div>
        <div class="stat-row" style="--i:1"><span class="stat-ico" aria-hidden="true">⚡</span><div>${big(d.userMessages, 'fx-spring')}<p class="label">${t('c.totals.messages')}</p></div></div>
        <div class="stat-row" style="--i:2"><span class="stat-ico" aria-hidden="true">⏱</span><div>${big(Math.round(d.hours), 'fx-spring')}<p class="label">${t('c.totals.hours')}</p></div></div>
      </div>
      <p class="note joke-pill">${t('c.totals.joke', { movies: num(esc(movies)) })}</p>`,
  });

  // 3. SPLIT — Staggered side-by-side split boxes + terminal typewriter verdict
  if (d.hasAi && d.hasCode) {
    const pc = Math.round(d.codeShare * 100);
    const verdict = pc >= 65 ? 'c.split.verdictCode' : pc <= 35 ? 'c.split.verdictAi' : 'c.split.verdictMix';
    cards.push({
      id: 'split', theme: 'mint',
      art: `${ART.split}${ribbons('CHAT ⇄ TERMINAL', 'CLAUDE.AI ⇄ CODE')}${ghostWord('VS')}`,
      html: `<p class="kicker">${t('c.split.kicker')}</p>
        <div class="split"><div style="--w:${100 - pc}%; --i:0"><b>${100 - pc}%</b><span>✦ ${t('c.split.ai')}</span></div>
        <div style="--w:${pc}%; --i:1"><b>${pc}%</b><span>&gt;_ ${t('c.split.code')}</span></div></div>
        <h2 class="display sm fx-type">${esc(t(verdict))}<span class="caret" aria-hidden="true">▌</span></h2>`,
    });
  }

  // 4. QUIZ — Curtain word reveal + staggered option buttons
  if (d.models.length >= 2) {
    const opts = d.models.slice(0, 4).map((m) => m.name).sort(() => Math.random() - 0.5);
    cards.push({
      id: 'quiz', theme: 'violet', interactive: true,
      art: `${ART.quiz}${ribbons(t('c.quiz.kicker').toUpperCase(), 'OPUS ✳ SONNET ✳ HAIKU')}${ghostWord('QUIZ')}`,
      html: `<p class="kicker">${t('c.quiz.kicker')}</p>
        <h2 class="display sm fx-curtain">${curtain(esc(t('c.quiz.title')))}</h2>
        <div class="quiz">${opts.map((o, i) => `<button style="--i:${i}" data-opt="${esc(o)}">${esc(o)}</button>`).join('')}</div>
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

  // 5. MODELS — Stamp slam + highlighter model winner
  if (d.models.length) {
    const top = d.models.slice(0, 5);
    const max = top[0].n;
    cards.push({
      id: 'models', theme: 'sun',
      art: `${ART.models}${ribbons(t('c.models.kicker').toUpperCase(), String(d.topModel || 'CLAUDE').toUpperCase())}${ghostWord('#1')}`,
      html: `<p class="kicker">${t('c.models.kicker')}</p>
        <h2 class="display sm fx-stamp">${t('c.models.title', { model: hl(esc(d.topModel)) })}</h2>
        <ol class="race">${top.map((m, i) => `<li style="--w:${(m.n / max) * 100}%; --i:${i}">
          <span class="race-head"><span class="race-name">${i === 0 ? '★ ' : ''}${esc(m.name)}</span><span class="race-n">${t('c.models.msgs', { n: fmtNum(m.n) })}</span></span>
          <span class="race-track"><span class="race-bar"></span></span></li>`).join('')}</ol>`,
    });
  }

  // 6. TOKENS — Live falling token mountain simulation + clean inline numbers
  if (d.tokens.total > 0) {
    const hpNum = fmtNum(d.harryPotters, d.harryPotters < 10 ? 1 : 0);
    cards.push({
      id: 'tokens', theme: 'ink',
      art: `${ART.tokens}${ribbons(`${fmtCompact(d.tokens.total)} TOKENS`, t('c.tokens.kicker').toUpperCase())}`,
      html: `<p class="kicker">${t('c.tokens.kicker')}</p>
        <h2 class="display fx-spring">${t('c.tokens.title', { n: ed(esc(fmtCompact(d.tokens.total))) })}</h2>
        <p class="lead">${t('c.tokens.hp', { n: hl(esc(hpNum)) })}</p>
        ${d.tokens.real ? `<p class="note">${t('c.tokens.cache', { pct: num(Math.round(d.tokens.cacheShare * 100)) })}</p>` : ''}
        ${d.tokens.estimated ? `<p class="note">${t('c.tokens.estimated')}</p>` : ''}
        ${d.shortConversations ? `<p class="lead ghost">👻 ${t('c.tokens.ghost', { n: wavy(esc(fmtNum(d.shortConversations))) })}</p>` : ''}`,
      onShow(el) {
        return runTokenMountain(el, d.tokens.total);
      },
    });
  }

  // 7. PROJECTS — Curtain reveal + staggered project boxes + clean counts
  if (d.projectCount) {
    cards.push({
      id: 'projects', theme: 'mint',
      art: `${ART.projects}${ribbons(t('c.projects.kicker').toUpperCase(), `${d.projectCount} PROJECTS`)}${ghostWord('BUILD')}`,
      html: `<p class="kicker">${t('c.projects.kicker')}</p>
        <h2 class="display sm fx-curtain">${curtain(t('c.projects.title', { n: ed(esc(d.projectCount)) }))}</h2>
        <div class="project-cards">
          ${d.topProject ? `<p class="lead proj-box" style="--i:0">${t('c.projects.top', { name: hl(`<b>${esc(d.topProject.name)}</b>`), n: num(esc(fmtNum(d.topProject.messages))) })}</p>` : ''}
          ${d.longestProject ? `<p class="lead proj-box" style="--i:1">${t('c.projects.long', { name: hl(`<b>${esc(d.longestProject.name)}</b>`), days: num(esc(d.longestProject.days)) })}</p>` : ''}
        </div>`,
    });
  }

  // 8. CLOCK — Spring reveal + clean emphasized hour & percentage
  const clockLine = d.nightShare >= 0.15
    ? t('c.clock.night', { pct: hl(Math.round(d.nightShare * 100)) })
    : d.morningShare >= 0.25
      ? t('c.clock.morning', { pct: hl(Math.round(d.morningShare * 100)) })
      : esc(t('c.clock.day'));
  cards.push({
    id: 'clock', theme: 'violet',
    art: `${ART.clock}${ribbons(fmtHour(d.peakHour), '24H RHYTHM')}${ghostWord(fmtHour(d.peakHour))}`,
    html: `<p class="kicker">${t('c.clock.kicker')}</p>
      <h2 class="display sm fx-spring">${t('c.clock.title', { hour: hl(esc(fmtHour(d.peakHour))) })}</h2>
      ${bars(d.hourly, d.hourly.map((_, i) => (i % 6 === 0 ? String(i) : '')), { highlight: d.peakHour, cls: 'hours' })}
      <p class="lead">${clockLine}</p>`,
  });

  // 9. STREAK — Stamp slam + clean active days + highlighted busiest day
  cards.push({
    id: 'streak', theme: 'coral',
    art: `${ART.streak}${ribbons(`${d.streak.length} DAYS`, t('c.streak.kicker').toUpperCase())}${ghostWord('STREAK')}`,
    html: `<p class="kicker">${t('c.streak.kicker')}</p>
      ${big(d.streak.length, 'streak-num fx-spring')}<h2 class="display sm fx-stamp">${esc(t('c.streak.title', { n: d.streak.length }))}</h2>
      ${d.streak.start ? `<p class="note range-pill">${esc(t('c.streak.range', { start: fmtDate(d.streak.start), end: fmtDate(d.streak.end) }))}</p>` : ''}
      <p class="lead">${t('c.streak.days', { n: num(esc(fmtNum(d.activeDays))) })}</p>
      ${d.busiestDay ? `<p class="lead">${t('c.streak.busiest', { date: hl(esc(fmtDate(d.busiestDay.day))), n: num(esc(fmtNum(d.busiestDay.messages))) })}</p>` : ''}`,
  });

  // 10. MONTHS — Curtain reveal + highlighted peak month + wavy comeback
  const activeMonths = d.months.filter((v) => v > 0).length;
  if (activeMonths >= 2) {
    const peakM = d.months.indexOf(Math.max(...d.months));
    const firstM = d.months.findIndex((v) => v > 0);
    cards.push({
      id: 'months', theme: 'sun',
      art: `${ART.months}${ribbons(months[peakM].toUpperCase(), `${d.year} TIMELINE`)}${ghostWord(d.year)}`,
      html: `<p class="kicker">${t('c.months.kicker')}</p>
        <h2 class="display sm fx-curtain">${curtain(t('c.months.title', { month: hl(esc(months[peakM])) }))}</h2>
        ${bars(d.months, months.map((m) => m.slice(0, 3)), { highlight: peakM, cls: 'months', ghostBefore: firstM, sqrtScale: true })}
        ${d.comebackMonth != null ? `<p class="lead">${t('c.months.comeback', { month: wavy(esc(months[d.comebackMonth])) })}</p>` : ''}
        ${firstM > 0 ? `<p class="note">${t('c.months.ghostNote')}</p>` : ''}`,
    });
  }

  // 11. TOOLS — Terminal typewriter + blinking cursor + clean sub-agent count
  if (d.toolCalls) {
    const top = d.tools.slice(0, 6);
    const delegates = (d.delegates || []).slice(0, 5);
    cards.push({
      id: 'tools', theme: 'ink',
      art: `${ART.tools}${ribbons('TOOLBOX', 'READ ✳ EDIT ✳ BASH')}${ghostWord('>_')}`,
      html: `<div class="term-dots" aria-hidden="true"><i></i><i></i><i></i></div>
        <p class="kicker">${t('c.tools.kicker')}</p>
        <h2 class="display sm fx-type">${esc(t('c.tools.title', { n: fmtNum(d.toolCalls) }))}<span class="caret" aria-hidden="true">▌</span></h2>
        <ul class="chips">${top.map((x, i) => `<li style="--i:${i}"><b>${esc(x.name)}</b> <span>${fmtNum(x.n)}</span></li>`).join('')}</ul>
        ${d.subagents ? `<p class="lead">${t('c.tools.agents', { n: num(esc(fmtNum(d.subagents))) })}</p>` : ''}
        ${delegates.length ? `<div class="delegates-box"><p class="note">${t('c.tools.delegates')}</p><ul class="chips delegate-chips">${delegates.map((x, i) => `<li style="--i:${i + top.length}">✦ <b>${esc(x.name)}</b> <span>${fmtNum(x.n)}</span></li>`).join('')}</ul></div>` : ''}`,
    });
  }

  // 12. ROAST — Stamp slam badge + quote bubble + staggered ledger rows
  if (roast) {
    const r = d.roast;
    const rows = ['prayer', 'shout', 'fix', 'fixChain', 'bribe', 'ultrathink', 'insult', 'polite', 'absolutelyRight'];
    const rawN = fmtNum(r[{ prayer: 'prayer', shouter: 'shout', briber: 'bribe', ultrathinker: 'ultrathink', fixer: 'fix', savage: 'insult' }[roastTitle] || 'polite']);
    const vars = { n: hl(esc(rawN)), chain: num(esc(r.fixChain)), pct: hl(Math.round(r.politeRate * 100)) };
    cards.push({
      id: 'roast', theme: 'hot',
      art: `${ART.roast}${ribbons('ROAST MODE 🔥', t('c.roast.kicker').toUpperCase())}${ghostWord('ROAST')}`,
      html: `<p class="kicker">${t('c.roast.kicker')}</p>
        <h2 class="display sm fx-stamp stamp-box">${esc(t(`roast.${roastTitle}.name`))}</h2>
        <p class="lead quote-bubble">${t(`roast.${roastTitle}.desc`, vars)}</p>
        <ul class="ledger">${rows.map((k, i) => `<li style="--i:${i}" class="${r[k] ? '' : 'zero'}"><span>${t(`c.roast.${k}`)}</span><b>${fmtNum(r[k])}</b></li>`).join('')}</ul>`,
    });
  }

  // 13. HERO — Cinematic letter-lock + shimmer sweep + clean emphasized numbers
  const hero = HERO_BY_ID[picks.hero];
  const heroVars = Object.fromEntries(
    Object.entries(picks.vars).map(([k, v]) => [k, num(esc(k === 'pct' ? v : fmtNum(v)))]),
  );
  cards.push({
    id: 'hero', theme: 'hero', color: hero.color,
    art: `${ART.hero}${ribbons(t(`hero.${picks.hero}.name`).toUpperCase(), `WRAPPED ${d.year}`)}${ghostWord('HERO')}`,
    html: `<p class="kicker">${t('c.hero.kicker')}</p>
      <div class="badge">${heroBadge(picks.hero, hero.color)}</div>
      <h1 class="display fx-shimmer">${esc(t(`hero.${picks.hero}.name`))}</h1>
      <p class="lead">${t(`hero.${picks.hero}.because`, heroVars)}</p>
      <p class="note side-pill">${t('c.hero.side', { name: ed(esc(t(`hero.${picks.sidekick}.name`))) })}</p>`,
  });

  // 14. FINAL — Curtain reveal + staggered action buttons
  cards.push({
    id: 'final', theme: 'final', color: hero.color, interactive: true,
    art: `${ART.final}${ribbons(`WRAPPED ${d.year}`, 'SHARE YOUR RECAP')}`,
    html: `<p class="kicker">${t('c.final.kicker')}</p>
      <canvas class="share-preview" width="1080" height="1920"></canvas>
      <div class="actions">
        <button class="btn primary" style="--i:0" data-act="download">${t('c.final.download')}</button>
        <button class="btn" style="--i:1" data-act="copy-text">${t('c.final.copyText')}</button>
        <button class="btn" style="--i:2" data-act="share" hidden>${t('c.final.share')}</button>
        <button class="btn" style="--i:3" data-act="party">${t('c.final.party')}</button>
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
