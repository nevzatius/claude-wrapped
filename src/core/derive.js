// Derived numbers for the story cards. Pure functions over a summary.
import { dayKey } from './summary.js';

const DAY = 86400000;
export const HARRY_POTTER_WORDS = 1084000; // whole 7-book series, approx.

function sortedEntries(map) {
  return Object.entries(map || {}).sort((a, b) => b[1] - a[1]);
}

export function prettyModel(id) {
  if (!id) return '?';
  const m = String(id).replace(/^claude-/, '').replace(/-\d{8}$/, '');
  // "opus-5-5" -> "Opus 5.5", "3-5-sonnet" -> "Sonnet 3.5"
  const fam = m.match(/(opus|sonnet|haiku|fable|instant)/i)?.[1];
  const nums = m.replace(/(opus|sonnet|haiku|fable|instant)/i, '').split(/[-.]/).filter((x) => /^\d+$/.test(x));
  if (!fam) return id;
  const name = fam[0].toUpperCase() + fam.slice(1).toLowerCase();
  return nums.length ? `${name} ${nums.join('.')}` : name;
}

function streaks(days) {
  const keys = Object.keys(days).filter((k) => days[k] > 0).sort();
  let best = { length: 0, start: null, end: null };
  let cur = null;
  let prev = null;
  for (const k of keys) {
    const t = Date.parse(k + 'T12:00:00');
    if (prev != null && Math.round((t - prev) / DAY) === 1) {
      cur.length += 1;
      cur.end = k;
    } else {
      cur = { length: 1, start: k, end: k };
    }
    if (cur.length > best.length) best = { ...cur };
    prev = t;
  }
  return best;
}

export function derive(s) {
  const total = s.userMessages || 0;
  const activeDays = Object.values(s.days).filter((v) => v > 0).length;
  const spanDays = s.first != null ? Math.max(1, Math.round((s.last - s.first) / DAY) + 1) : 0;
  const busiest = sortedEntries(s.days)[0] || null;
  const peakHour = s.hours.indexOf(Math.max(...s.hours));
  const peakWeekday = s.weekdays.indexOf(Math.max(...s.weekdays));
  const night = s.hours.slice(0, 5).reduce((a, b) => a + b, 0);
  const morning = s.hours.slice(5, 10).reduce((a, b) => a + b, 0);
  const weekend = s.weekdays[0] + s.weekdays[6];

  const models = sortedEntries(s.models);
  const modelTotal = models.reduce((a, [, v]) => a + v, 0);
  const small = models.filter(([k]) => /haiku|sonnet|instant/i.test(k)).reduce((a, [, v]) => a + v, 0);

  const t = s.tokens;
  const realTokens = t.input + t.output + t.cacheRead + t.cacheWrite;
  const totalTokens = realTokens + t.estimated;

  const tools = sortedEntries(s.tools);
  const toolCalls = tools.reduce((a, [, v]) => a + v, 0);
  const delegates = sortedEntries(s.delegates);
  const web = tools.filter(([k]) => /web|fetch|browser|search/i.test(k)).reduce((a, [, v]) => a + v, 0);

  const codeUser = s.sources.code?.userMessages || 0;
  const aiUser = s.sources.ai?.userMessages || 0;

  const projects = Object.entries(s.projects)
    .filter(([k]) => k !== '(scratch)')
    .map(([name, p]) => ({ name, messages: p.messages, days: Math.round((p.last - p.first) / DAY) + 1 }));
  const topProject = [...projects].sort((a, b) => b.messages - a.messages)[0] || null;
  const longestProject = [...projects].sort((a, b) => b.days - a.days)[0] || null;

  // "Comeback": a month with activity right after a quiet month (Apple-style)
  let comebackMonth = null;
  for (let i = 1; i < 12; i++) {
    const prevM = s.months[i - 1];
    if (s.months[i] > 0 && prevM === 0 && s.months.slice(0, i - 1).some((v) => v > 0)) comebackMonth = i;
  }

  const r = s.roast;
  const rate = (n) => (total ? n / total : 0);

  return {
    year: s.year,
    first: s.first,
    firstDay: s.first != null ? dayKey(s.first) : null,
    last: s.last,
    conversations: s.conversations,
    userMessages: total,
    assistantMessages: s.assistantMessages,
    avgPerConversation: s.conversations ? total / s.conversations : 0,
    shortConversations: s.shortConversations,
    shortShare: s.conversations ? s.shortConversations / s.conversations : 0,
    longestConversation: s.longestConversation,
    hours: Math.round(s.activeMinutes / 6) / 10,
    activeMinutes: s.activeMinutes,
    sittings: s.sittings,
    activeDays,
    spanDays,
    activeDayShare: spanDays ? activeDays / spanDays : 0,
    streak: streaks(s.days),
    busiestDay: busiest ? { day: busiest[0], messages: busiest[1] } : null,
    hourly: s.hours,
    weekdays: s.weekdays,
    months: s.months,
    peakHour,
    peakWeekday,
    nightShare: total ? night / total : 0,
    morningShare: total ? morning / total : 0,
    weekendShare: total ? weekend / total : 0,
    comebackMonth,
    codeShare: total ? codeUser / total : 0,
    codeMessages: codeUser,
    aiMessages: aiUser,
    hasCode: !!s.sources.code,
    hasAi: !!s.sources.ai,
    models: models.map(([id, n]) => ({ id, name: prettyModel(id), n, share: modelTotal ? n / modelTotal : 0 })),
    topModel: models[0] ? prettyModel(models[0][0]) : null,
    distinctModels: models.length,
    smallModelShare: modelTotal ? small / modelTotal : 0,
    tokens: { ...t, total: totalTokens, real: realTokens, cacheShare: realTokens ? t.cacheRead / realTokens : 0 },
    harryPotters: (totalTokens * 0.75) / HARRY_POTTER_WORDS,
    tools: tools.map(([name, n]) => ({ name, n })),
    toolCalls,
    delegates: delegates.map(([name, n]) => ({ name, n })),
    toolsPerMessage: total ? toolCalls / total : 0,
    webShare: toolCalls ? web / toolCalls : 0,
    subagents: s.subagents,
    projectCount: projects.length,
    topProject,
    longestProject,
    roast: {
      ...r,
      prayerRate: rate(r.prayer),
      shoutRate: rate(r.shout),
      insultRate: rate(r.insult),
      bribeRate: rate(r.bribe),
      ultrathinkRate: rate(r.ultrathink),
      politeRate: rate(r.polite),
      fixRate: rate(r.fix),
    },
  };
}
