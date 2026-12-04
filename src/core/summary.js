// Summary builder: turns message events into an aggregate-only summary.
// A summary never contains message text, file paths or titles — only counts.
import { normalize, countMatches, isShouting } from './patterns.js';

export const SUMMARY_VERSION = 1;
const GAP_MS = 30 * 60 * 1000; // messages closer than 30 min belong to one sitting
const MIN_SITTING_MIN = 2;

export function dayKey(ms) {
  const d = new Date(ms);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function emptySummary(year) {
  return {
    v: SUMMARY_VERSION,
    year,
    sources: {}, // { ai: {conversations, userMessages}, code: {...} }
    first: null, // ms
    last: null,
    conversations: 0,
    shortConversations: 0, // ≤1 user message
    longestConversation: 0, // user messages
    userMessages: 0,
    assistantMessages: 0,
    userChars: 0,
    days: {}, // 'YYYY-MM-DD' -> user messages
    hours: Array(24).fill(0),
    weekdays: Array(7).fill(0), // 0 = Sunday
    months: Array(12).fill(0),
    activeMinutes: 0,
    sittings: 0,
    models: {}, // model -> assistant messages
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, estimated: 0 },
    projects: {}, // label -> { messages, first, last }
    tools: {}, // tool name -> calls
    delegates: {}, // external AI CLIs/MCPs invoked by Claude (Codex, Antigravity, Gemini...)
    subagents: 0,
    roast: {
      prayer: 0, fix: 0, fixChain: 0, insult: 0, bribe: 0, ultrathink: 0, polite: 0,
      shout: 0, absolutelyRight: 0,
    },
  };
}

export function createBuilder({ year = new Date().getFullYear() } = {}) {
  const s = emptySummary(year);
  const stamps = [];
  const inYear = (ms) => Number.isFinite(ms) && new Date(ms).getFullYear() === year;

  function touchProject(label, ms) {
    if (!label) return;
    const p = (s.projects[label] ||= { messages: 0, first: ms, last: ms });
    p.messages += 1;
    p.first = Math.min(p.first, ms);
    p.last = Math.max(p.last, ms);
  }

  return {
    summary: s,
    // A conversation (claude.ai chat or Claude Code session). Returns a handle.
    conversation(source, project = null) {
      const c = { source, project, user: 0, counted: false, chain: 0 };
      const src = (s.sources[source] ||= { conversations: 0, userMessages: 0, assistantMessages: 0 });
      const ensureCounted = () => {
        if (c.counted) return;
        c.counted = true;
        s.conversations += 1;
        src.conversations += 1;
      };
      return {
        user(ms, text) {
          if (!inYear(ms)) return;
          ensureCounted();
          c.user += 1;
          src.userMessages += 1;
          s.userMessages += 1;
          stamps.push(ms);
          s.first = s.first == null ? ms : Math.min(s.first, ms);
          s.last = s.last == null ? ms : Math.max(s.last, ms);
          const d = new Date(ms);
          const k = dayKey(ms);
          s.days[k] = (s.days[k] || 0) + 1;
          s.hours[d.getHours()] += 1;
          s.weekdays[d.getDay()] += 1;
          s.months[d.getMonth()] += 1;
          touchProject(c.project, ms);
          const raw = String(text || '');
          s.userChars += raw.length;
          const n = normalize(raw);
          for (const key of ['prayer', 'insult', 'bribe', 'ultrathink', 'polite']) {
            s.roast[key] += countMatches(key, n) > 0 ? 1 : 0;
          }
          if (isShouting(raw)) s.roast.shout += 1;
          if (countMatches('fix', n) > 0) {
            s.roast.fix += 1;
            c.chain += 1;
            s.roast.fixChain = Math.max(s.roast.fixChain, c.chain);
          } else {
            c.chain = 0;
          }
        },
        // newMessage=false: another streamed block of a reply already counted
        assistant(ms, { model = null, usage = null, tools = [], delegates = [], text = '', newMessage = true } = {}) {
          if (!inYear(ms)) return;
          ensureCounted();
          if (newMessage) {
            src.assistantMessages += 1;
            s.assistantMessages += 1;
            stamps.push(ms);
          }
          if (model && !model.startsWith('<')) s.models[model] = (s.models[model] || 0) + 1;
          if (usage) {
            s.tokens.input += usage.input_tokens || 0;
            s.tokens.output += usage.output_tokens || 0;
            s.tokens.cacheRead += usage.cache_read_input_tokens || 0;
            s.tokens.cacheWrite += usage.cache_creation_input_tokens || 0;
          } else if (text && newMessage) {
            s.tokens.estimated += Math.round(String(text).length / 4);
          }
          for (const t of tools) s.tools[t] = (s.tools[t] || 0) + 1;
          for (const dg of delegates) s.delegates[dg] = (s.delegates[dg] || 0) + 1;
          if (text && countMatches('absolutelyRight', normalize(text)) > 0) s.roast.absolutelyRight += 1;
        },
        // tokens/models/tools of a sub-agent run (no user prompts of its own)
        subagent(ms, { model = null, usage = null, tools = [], delegates = [] } = {}) {
          if (!inYear(ms)) return;
          stamps.push(ms);
          if (model && !model.startsWith('<')) s.models[model] = (s.models[model] || 0) + 1;
          if (usage) {
            s.tokens.input += usage.input_tokens || 0;
            s.tokens.output += usage.output_tokens || 0;
            s.tokens.cacheRead += usage.cache_read_input_tokens || 0;
            s.tokens.cacheWrite += usage.cache_creation_input_tokens || 0;
          }
          for (const t of tools) s.tools[t] = (s.tools[t] || 0) + 1;
          for (const dg of delegates) s.delegates[dg] = (s.delegates[dg] || 0) + 1;
        },
        end() {
          if (!c.counted) return;
          if (c.user <= 1) s.shortConversations += 1;
          s.longestConversation = Math.max(s.longestConversation, c.user);
        },
      };
    },
    countSubagentRun(ms) {
      if (inYear(ms)) s.subagents += 1;
    },
    finish() {
      stamps.sort((a, b) => a - b);
      let start = null;
      let prev = null;
      let minutes = 0;
      let sittings = 0;
      for (const t of stamps) {
        if (prev == null || t - prev > GAP_MS) {
          if (start != null) minutes += Math.max(MIN_SITTING_MIN, (prev - start) / 60000);
          start = t;
          sittings += 1;
        }
        prev = t;
      }
      if (start != null) minutes += Math.max(MIN_SITTING_MIN, (prev - start) / 60000);
      s.activeMinutes = Math.round(minutes);
      s.sittings = sittings;
      return s;
    },
  };
}

// Merge several summaries (e.g. claude.ai + Claude Code) of the same year.
export function mergeSummaries(list) {
  const valid = list.filter(Boolean);
  if (valid.length === 1) return structuredClone(valid[0]);
  const out = emptySummary(valid[0]?.year ?? new Date().getFullYear());
  const addMap = (dst, src) => {
    for (const [k, v] of Object.entries(src || {})) dst[k] = (dst[k] || 0) + v;
  };
  for (const s of valid) {
    for (const [k, v] of Object.entries(s.sources)) {
      const d = (out.sources[k] ||= { conversations: 0, userMessages: 0, assistantMessages: 0 });
      d.conversations += v.conversations;
      d.userMessages += v.userMessages;
      d.assistantMessages += v.assistantMessages || 0;
    }
    if (s.first != null) out.first = out.first == null ? s.first : Math.min(out.first, s.first);
    if (s.last != null) out.last = out.last == null ? s.last : Math.max(out.last, s.last);
    for (const k of ['conversations', 'shortConversations', 'userMessages', 'assistantMessages',
      'userChars', 'activeMinutes', 'sittings', 'subagents']) out[k] += s[k] || 0;
    out.longestConversation = Math.max(out.longestConversation, s.longestConversation);
    addMap(out.days, s.days);
    s.hours.forEach((v, i) => { out.hours[i] += v; });
    s.weekdays.forEach((v, i) => { out.weekdays[i] += v; });
    s.months.forEach((v, i) => { out.months[i] += v; });
    addMap(out.models, s.models);
    addMap(out.tokens, s.tokens);
    addMap(out.tools, s.tools);
    addMap(out.delegates, s.delegates);
    for (const [k, v] of Object.entries(s.roast)) {
      out.roast[k] = k === 'fixChain' ? Math.max(out.roast[k], v) : out.roast[k] + v;
    }
    for (const [k, p] of Object.entries(s.projects)) {
      const d = out.projects[k];
      if (!d) out.projects[k] = { ...p };
      else {
        d.messages += p.messages;
        d.first = Math.min(d.first, p.first);
        d.last = Math.max(d.last, p.last);
      }
    }
  }
  return out;
}
