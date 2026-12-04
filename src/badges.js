// Simple SVG badges for the heroes (placeholder art until the design pass).
const ICONS = {
  night: '<path d="M70 30a34 34 0 1 0 30 50A28 28 0 0 1 70 30z" fill="currentColor"/><circle cx="106" cy="40" r="4" fill="currentColor"/><circle cx="92" cy="22" r="3" fill="currentColor"/>',
  terminal: '<rect x="22" y="34" width="96" height="72" rx="10" fill="none" stroke="currentColor" stroke-width="8"/><path d="M40 58l16 12-16 12M64 84h28" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>',
  endless: '<path d="M70 70c-12-16-34-22-44-8s2 32 18 26 26-34 44-36 26 12 20 24-26 14-38-6" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>',
  spark: '<path d="M78 18L36 80h30l-6 42 44-64H74z" fill="currentColor"/>',
  marathon: '<path d="M30 112V28M30 32h66l-12 18 12 18H30" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>',
  conductor: '<path d="M28 110L96 40" stroke="currentColor" stroke-width="8" stroke-linecap="round"/><circle cx="100" cy="36" r="8" fill="currentColor"/><path d="M58 30q10 10 0 20M74 92q14 0 22 12M40 60q-10 10 0 22" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
  collector: '<path d="M70 20l26 22-26 22-26-22zM40 66l22 18-22 18-22-18zM100 66l22 18-22 18-22-18z" fill="currentColor"/>',
  frugal: '<circle cx="70" cy="70" r="40" fill="none" stroke="currentColor" stroke-width="9"/><path d="M70 46v48M58 56h18a8 8 0 0 1 0 16H62a8 8 0 0 0 0 16h20" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>',
  explorer: '<circle cx="70" cy="70" r="42" fill="none" stroke="currentColor" stroke-width="8"/><path d="M92 48L78 78 48 92l14-30z" fill="currentColor"/>',
  weekend: '<circle cx="70" cy="70" r="20" fill="currentColor"/><path d="M70 22v14M70 104v14M22 70h14M104 70h14M36 36l10 10M94 94l10 10M36 104l10-10M94 46l10-10" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>',
};

export function heroBadge(id, color) {
  return `<svg viewBox="0 0 140 140" width="160" height="160" role="img" aria-hidden="true" style="color:${color}">
    <circle cx="70" cy="70" r="66" fill="rgba(255,255,255,.08)" stroke="currentColor" stroke-width="3"/>${ICONS[id] || ''}</svg>`;
}

export function heroBadgeImage(id, color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140" style="color:${color}"><g color="${color}">
    <circle cx="70" cy="70" r="66" fill="rgba(255,255,255,.12)" stroke="${color}" stroke-width="3"/>${(ICONS[id] || '').replaceAll('currentColor', color)}</g></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return img;
}
