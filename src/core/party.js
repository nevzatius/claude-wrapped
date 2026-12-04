// Friend codes for "Wrapped Party": only aggregate numbers, never text or paths.
// The code travels in the URL fragment (#p=...), which browsers never send to a server.
import { HERO_BY_ID, ROAST_TITLES } from './heroes.js';

const PREFIX = 'cw1.';
// [key, max] — values are integers clamped to [0, max]
const NUM_FIELDS = [
  ['userMessages', 5e6], ['conversations', 1e6], ['hours', 9000], ['activeDays', 366],
  ['streak', 366], ['tokensM', 1e6], ['distinctModels', 50], ['nightPct', 100], ['weekendPct', 100],
  ['codePct', 100], ['peakHour', 23], ['projects', 10000], ['toolCalls', 1e7], ['subagents', 1e6],
  ['prayer', 1e6], ['shout', 1e6], ['insult', 1e6], ['bribe', 1e6], ['ultrathink', 1e6],
  ['polite', 1e6], ['fix', 1e6], ['fixChain', 1e5], ['absolutelyRight', 1e6],
];

export function profileFromDerived(d, picks, roastTitle, nick) {
  return {
    nick: String(nick || 'Anon').slice(0, 20),
    year: d.year,
    hero: picks.hero,
    sidekick: picks.sidekick,
    roastTitle,
    topModel: String(d.topModel || '').slice(0, 24),
    userMessages: d.userMessages,
    conversations: d.conversations,
    hours: Math.round(d.hours),
    activeDays: d.activeDays,
    streak: d.streak.length,
    tokensM: Math.round(d.tokens.total / 1e6),
    distinctModels: d.distinctModels,
    nightPct: Math.round(d.nightShare * 100),
    weekendPct: Math.round(d.weekendShare * 100),
    codePct: Math.round(d.codeShare * 100),
    peakHour: d.peakHour,
    projects: d.projectCount,
    toolCalls: d.toolCalls,
    subagents: d.subagents,
    prayer: d.roast.prayer,
    shout: d.roast.shout,
    insult: d.roast.insult,
    bribe: d.roast.bribe,
    ultrathink: d.roast.ultrathink,
    polite: d.roast.polite,
    fix: d.roast.fix,
    fixChain: d.roast.fixChain,
    absolutelyRight: d.roast.absolutelyRight,
  };
}

function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s) {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(pad);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeProfile(p) {
  const arr = [p.nick, p.year, p.hero, p.sidekick, p.roastTitle, p.topModel, ...NUM_FIELDS.map(([k]) => p[k] ?? 0)];
  return PREFIX + b64urlEncode(JSON.stringify(arr));
}

// Throws on anything malformed. Accepts a bare code or a full link.
export function decodeProfile(input) {
  let code = String(input || '').trim();
  const m = code.match(/[#&?]p=([A-Za-z0-9._-]+)/);
  if (m) code = m[1];
  if (!code.startsWith(PREFIX)) throw new Error('bad-code');
  let arr;
  try { arr = JSON.parse(b64urlDecode(code.slice(PREFIX.length))); } catch { throw new Error('bad-code'); }
  if (!Array.isArray(arr) || arr.length !== 6 + NUM_FIELDS.length) throw new Error('bad-code');
  const [nick, year, hero, sidekick, roastTitle, topModel] = arr;
  if (!HERO_BY_ID[hero] || !HERO_BY_ID[sidekick] || !ROAST_TITLES.includes(roastTitle)) throw new Error('bad-code');
  if (!Number.isInteger(year) || year < 2023 || year > 2100) throw new Error('bad-code');
  const p = {
    nick: String(nick).replace(/[<>&"]/g, '').slice(0, 20) || 'Anon',
    year, hero, sidekick, roastTitle,
    topModel: String(topModel).replace(/[<>&"]/g, '').slice(0, 24),
  };
  NUM_FIELDS.forEach(([k, max], i) => {
    const v = arr[6 + i];
    if (!Number.isFinite(v) || v < 0 || v > max) throw new Error('bad-code');
    p[k] = Math.round(v);
  });
  return p;
}

// Group awards: which friend tops which stat. Returns [{award, winner, value}]
export const AWARDS = [
  ['messages', 'userMessages'], ['hours', 'hours'], ['tokens', 'tokensM'], ['night', 'nightPct'],
  ['streak', 'streak'], ['agents', 'subagents'], ['prayer', 'prayer'], ['shout', 'shout'],
  ['polite', 'polite'], ['fix', 'fixChain'], ['absolutelyRight', 'absolutelyRight'], ['insult', 'insult'],
];

export function partyAwards(profiles) {
  const out = [];
  for (const [award, key] of AWARDS) {
    const sorted = [...profiles].sort((a, b) => b[key] - a[key]);
    if (!sorted.length || sorted[0][key] <= 0) continue;
    out.push({ award, key, winner: sorted[0], value: sorted[0][key], ranking: sorted });
  }
  return out;
}
