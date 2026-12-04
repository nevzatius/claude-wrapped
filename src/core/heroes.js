// Claude Heroes: fictional archetypes. Each hero scores 0..1 from the derived
// stats; the best score is your hero, the runner-up is your sidekick.
// Names and "because you…" lines live in the i18n files (keys: hero.<id>.*).

const clamp = (x) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

export const HEROES = [
  {
    id: 'night', color: '#7c6cff',
    score: (d) => clamp((d.nightShare - 0.08) / 0.3),
    because: (d) => ({ pct: Math.round(d.nightShare * 100) }),
  },
  {
    id: 'terminal', color: '#2fd39b',
    score: (d) => clamp(d.codeShare) * 0.6 + clamp(d.toolsPerMessage / 8) * 0.4 - (d.hasCode ? 0 : 1),
    because: (d) => ({ pct: Math.round(d.codeShare * 100), tools: d.toolCalls }),
  },
  {
    id: 'endless', color: '#ff8a3d',
    score: (d) => clamp((d.avgPerConversation - 5) / 25) * 0.7 + clamp(d.longestConversation / 300) * 0.3,
    because: (d) => ({ avg: Math.round(d.avgPerConversation), max: d.longestConversation }),
  },
  {
    id: 'spark', color: '#ffd23f',
    score: (d) => clamp((d.shortShare - 0.15) / 0.45) * 0.6 + clamp(d.conversations / Math.max(1, d.activeDays) / 5) * 0.4,
    because: (d) => ({ convs: d.conversations, pct: Math.round(d.shortShare * 100) }),
  },
  {
    id: 'marathon', color: '#ff4d6d',
    score: (d) => clamp(d.streak.length / 30) * 0.6 + clamp(d.activeDayShare) * 0.4 - (d.activeDays < 7 ? 0.5 : 0),
    because: (d) => ({ streak: d.streak.length, days: d.activeDays }),
  },
  {
    id: 'conductor', color: '#3fa7ff',
    score: (d) => clamp(d.subagents / Math.max(1, d.conversations) / 1.5) * 0.8 + clamp(d.subagents / 100) * 0.2,
    because: (d) => ({ agents: d.subagents }),
  },
  {
    id: 'collector', color: '#c86bff',
    score: (d) => clamp((d.distinctModels - 1) / 4) * 0.6 + clamp(1 - (d.models[0]?.share ?? 1)) * 0.8,
    because: (d) => ({ models: d.distinctModels }),
  },
  {
    id: 'frugal', color: '#9be15d',
    score: (d) => clamp((d.smallModelShare - 0.3) / 0.6) * 0.8 + (d.tokens.cacheShare > 0.9 ? 0.1 : 0),
    because: (d) => ({ pct: Math.round(d.smallModelShare * 100) }),
  },
  {
    id: 'explorer', color: '#28d7e8',
    score: (d) => clamp(d.webShare / 0.2),
    because: (d) => ({ pct: Math.round(d.webShare * 100) }),
  },
  {
    id: 'weekend', color: '#ff6bd6',
    score: (d) => clamp((d.weekendShare - 0.3) / 0.35),
    because: (d) => ({ pct: Math.round(d.weekendShare * 100) }),
  },
];

export const HERO_BY_ID = Object.fromEntries(HEROES.map((h) => [h.id, h]));

export function pickHeroes(d) {
  const ranked = HEROES.map((h) => ({ id: h.id, score: h.score(d) })).sort((a, b) => b.score - a.score);
  const [main, side] = ranked;
  return {
    hero: main.id,
    sidekick: side.id,
    ranked,
    vars: HERO_BY_ID[main.id].because(d),
    sideVars: HERO_BY_ID[side.id].because(d),
  };
}

// Roast title — the "prompt sins" verdict.
export const ROAST_TITLES = ['prayer', 'shouter', 'briber', 'ultrathinker', 'fixer', 'savage', 'gentleman', 'zen'];

export function pickRoastTitle(d) {
  const r = d.roast;
  if (!d.userMessages) return 'zen';
  const cands = [
    ['savage', r.insultRate / 0.01, r.insult >= 3],
    ['prayer', r.prayerRate / 0.02, r.prayer >= 2],
    ['briber', r.bribeRate / 0.005, r.bribe >= 2],
    ['shouter', r.shoutRate / 0.03, r.shout >= 3],
    ['ultrathinker', r.ultrathinkRate / 0.02, r.ultrathink >= 3],
    ['fixer', r.fixRate / 0.08, r.fix >= 5],
  ].filter(([, , ok]) => ok).sort((a, b) => b[1] - a[1]);
  if (cands.length && cands[0][1] >= 1) return cands[0][0];
  if (r.politeRate >= 0.15 && r.insult === 0) return 'gentleman';
  return cands[0]?.[0] || 'zen';
}
