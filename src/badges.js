// Detailed single-color SVG badges for the 10 heroes (140x140 viewBox, currentColor).
const ICONS = {
  night: `
    <path d="M74 28a36 36 0 1 0 34 52A30 30 0 0 1 74 28z" fill="currentColor"/>
    <path d="M104 30l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="currentColor"/>
    <circle cx="90" cy="24" r="3" fill="currentColor" opacity=".8"/>
    <circle cx="112" cy="54" r="2.5" fill="currentColor" opacity=".6"/>
    <path d="M36 104h68" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".35"/>`,
  terminal: `
    <rect x="24" y="34" width="92" height="72" rx="12" fill="none" stroke="currentColor" stroke-width="6"/>
    <line x1="24" y1="50" x2="116" y2="50" stroke="currentColor" stroke-width="3" opacity=".45"/>
    <circle cx="36" cy="42" r="2.5" fill="currentColor"/>
    <circle cx="45" cy="42" r="2.5" fill="currentColor" opacity=".7"/>
    <circle cx="54" cy="42" r="2.5" fill="currentColor" opacity=".4"/>
    <path d="M40 66l15 11-15 11M64 88h28" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
  endless: `
    <path d="M70 70c-12-18-36-24-44-8s4 34 20 26 24-34 44-36 28 14 20 28-26 14-40-10" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
    <circle cx="42" cy="70" r="5" fill="currentColor" opacity=".65"/>
    <circle cx="98" cy="70" r="5" fill="currentColor" opacity=".65"/>`,
  spark: `
    <path d="M80 18L36 78h28l-6 44 46-62H74z" fill="currentColor"/>
    <path d="M34 38l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="currentColor" opacity=".75"/>
    <circle cx="106" cy="96" r="3.5" fill="currentColor" opacity=".65"/>`,
  marathon: `
    <path d="M34 112V28" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
    <path d="M34 32h66l-13 18 13 18H34" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/>
    <path d="M24 112h24" stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity=".5"/>
    <circle cx="62" cy="50" r="5" fill="currentColor"/>`,
  conductor: `
    <path d="M30 108L94 42" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
    <path d="M94 42l12-12" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" opacity=".6"/>
    <circle cx="96" cy="40" r="8" fill="currentColor"/>
    <path d="M52 28q14 10 2 24M74 88q16-2 26 12M36 58q-12 12 0 26" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity=".8"/>
    <circle cx="108" cy="64" r="3" fill="currentColor" opacity=".7"/>`,
  collector: `
    <path d="M70 20l26 22-26 22-26-22z" fill="currentColor"/>
    <path d="M40 66l22 19-22 19-22-19z" fill="currentColor" opacity=".78"/>
    <path d="M100 66l22 19-22 19-22-19z" fill="currentColor" opacity=".58"/>
    <circle cx="70" cy="42" r="5" fill="#15120f" opacity=".35"/>`,
  frugal: `
    <circle cx="70" cy="70" r="40" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="7"/>
    <circle cx="70" cy="70" r="30" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 5" opacity=".55"/>
    <path d="M70 46v48M58 56h18a8 8 0 0 1 0 16H62a8 8 0 0 0 0 16h20" fill="none" stroke="currentColor" stroke-width="6.5" stroke-linecap="round"/>`,
  explorer: `
    <circle cx="70" cy="70" r="42" fill="none" stroke="currentColor" stroke-width="6.5"/>
    <path d="M70 20v10M70 110v10M20 70h10M110 70h10" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".6"/>
    <path d="M94 46L78 78 46 94l16-32z" fill="currentColor"/>
    <circle cx="70" cy="70" r="5" fill="#15120f"/>`,
  weekend: `
    <circle cx="70" cy="70" r="22" fill="currentColor"/>
    <circle cx="70" cy="70" r="32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="4 6" opacity=".55"/>
    <path d="M70 20v14M70 106v14M20 70h14M106 70h14M35 35l10 10M95 95l10 10M35 105l10-10M95 45l10-10" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>`,
};

function frameSvg(id, color, forDataUri = false) {
  const icon = forDataUri ? (ICONS[id] || '').replaceAll('currentColor', color) : (ICONS[id] || '');
  const stroke = forDataUri ? color : 'currentColor';
  return `
    <circle cx="70" cy="70" r="65" fill="rgba(255,255,255,.07)" stroke="${stroke}" stroke-width="2.5" stroke-opacity=".85"/>
    <circle cx="70" cy="70" r="57" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="3 6" stroke-opacity=".45"/>
    ${icon}`;
}

export function heroBadge(id, color) {
  return `<svg viewBox="0 0 140 140" width="160" height="160" role="img" aria-hidden="true" style="color:${color}">${frameSvg(id, color, false)}</svg>`;
}

export function heroBadgeImage(id, color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140" style="color:${color}"><g color="${color}">${frameSvg(id, color, true)}</g></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return img;
}
