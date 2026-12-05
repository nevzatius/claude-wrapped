// Claude Code transcripts: ~/.claude/projects/<project>/<session>.jsonl
// and sub-agent runs in <session>/subagents/*.jsonl.
// Works in the browser and in Node: feed it lines, it feeds the builder.

import { dayKey } from './summary.js';

const SKIP_PREFIXES = ['<command-', '<local-command', '<system-reminder', '<bash-', '<user-prompt-submit-hook', 'Caveat:', '[Request interrupted'];

// Detect when Claude invokes another AI CLI/agent via Bash, MCP, or Agent tool.
const DELEGATE_CMDS = [
  ['Codex', /(?:^|[;&|\n"'\/\\(\s])(?:@openai\/)?codex(?:\.(?:exe|cmd|ps1))?(?=\s+(?:exec|chat|review|run|--|-|"|')|\s*$)/i],
  ['Antigravity', /(?:^|[;&|\n"'\/\\(\s])(?:antigravity|agy)(?:\.(?:exe|cmd|ps1))?(?=\s+(?:chat|run|ask|exec|agent|serve|version|--|-|"|')|\s*$)/i],
  ['Gemini CLI', /(?:^|[;&|\n"'\/\\(\s])(?:@google\/)?gemini(?:\.(?:exe|cmd|ps1))?(?=\s+(?:-p|--prompt|chat|run|--|-|"|')|\s*$)/i],
  ['Aider', /(?:^|[;&|\n"'\/\\(\s])aider(?:\.(?:exe|cmd|ps1))?(?=\s+(?:--|-|"|')|\s*$)/i],
  ['OpenCode', /(?:^|[;&|\n"'\/\\(\s])opencode(?:\.(?:exe|cmd|ps1))?(?=\s+(?:run|--|-|"|')|\s*$)/i],
  ['Cursor', /(?:^|[;&|\n"'\/\\(\s])cursor-agent(?:\.(?:exe|cmd|ps1))?(?=\s|$)/i],
  ['Ollama', /\bollama\s+run\b/i],
];

const DELEGATE_MCP = [
  ['Codex', /codex/i],
  ['Antigravity', /antigravity|agy/i],
  ['Gemini', /gemini/i],
  ['Cursor', /cursor/i],
  ['Aider', /aider/i],
  ['OpenCode', /opencode/i],
  ['Ollama', /ollama/i],
];

function detectDelegates(content) {
  const found = [];
  for (const b of content) {
    if (b?.type !== 'tool_use') continue;
    const name = String(b.name || '');
    if (name === 'Bash' || name === 'bash') {
      const cmd = String(b.input?.command || '');
      if (!cmd) continue;
      for (const [label, re] of DELEGATE_CMDS) {
        if (re.test(cmd)) found.push(label);
      }
    } else if (name.startsWith('mcp__')) {
      const server = name.split('__')[1] || '';
      for (const [label, re] of DELEGATE_MCP) {
        if (re.test(server)) { found.push(label); break; }
      }
    } else if (name === 'Agent' || name === 'Task') {
      const sub = String(b.input?.subagent_type || '');
      for (const [label, re] of DELEGATE_MCP) {
        if (re.test(sub)) { found.push(label); break; }
      }
    }
  }
  return found;
}

function promptText(message) {
  const c = message?.content;
  if (typeof c === 'string') return c;
  if (!Array.isArray(c)) return null;
  if (c.some((b) => b?.type === 'tool_result')) return null; // tool output, not a human prompt
  const texts = c.filter((b) => b?.type === 'text').map((b) => b.text || '');
  return texts.length ? texts.join('\n') : null;
}

export function projectLabel(cwd) {
  if (!cwd) return null;
  const norm = String(cwd).replace(/\\/g, '/');
  if (/\/scratch(\/|$|-)|\/tmp\/|\/temp\//i.test(norm)) return '(scratch)';
  const parts = norm.split('/').filter(Boolean);
  return parts[parts.length - 1] || null;
}

// Returns a session object with feedLine(line) and end().
export function claudeCodeSession(builder, { subagent = false, onSessionId = null } = {}) {
  let conv = null;
  let started = false;
  const seenMsgIds = new Set();
  let project = null;
  let firstTs = null;
  let reportedSid = false;

  function ensureConv() {
    if (!conv) conv = builder.conversation('code', project);
    return conv;
  }

  return {
    feedLine(line) {
      if (!line || line.length < 20) return;
      if (!line.includes('"type":"user"') && !line.includes('"type":"assistant"')) return;
      let o;
      try { o = JSON.parse(line); } catch { return; }
      if (o.type !== 'user' && o.type !== 'assistant') return;
      if (!reportedSid && typeof o.sessionId === 'string' && o.sessionId) {
        reportedSid = true;
        onSessionId?.(o.sessionId);
      }
      const ms = Date.parse(o.timestamp);
      if (!Number.isFinite(ms)) return;
      if (firstTs == null) firstTs = ms;
      if (!project && o.cwd) project = projectLabel(o.cwd);
      const msg = o.message || {};

      if (o.type === 'assistant') {
        const id = msg.id || o.uuid;
        const content = Array.isArray(msg.content) ? msg.content : [];
        const tools = content.filter((b) => b?.type === 'tool_use').map((b) => (String(b.name || '').startsWith('mcp__') ? 'MCP' : String(b.name || '?')));
        const delegates = detectDelegates(content);
        const text = content.filter((b) => b?.type === 'text').map((b) => b.text || '').join('\n');
        const first = !seenMsgIds.has(id);
        seenMsgIds.add(id);
        // Streaming writes one line per content block; usage repeats, so count it once.
        const payload = { model: first ? msg.model : null, usage: first ? msg.usage : null, tools, delegates, text };
        if (subagent || o.isSidechain) {
          ensureConv().subagent(ms, payload);
        } else {
          ensureConv().assistant(ms, { ...payload, newMessage: first });
        }
        started = true;
        return;
      }

      // user
      if (subagent || o.isSidechain || o.isMeta || o.isCompactSummary) return;
      const text = promptText(msg);
      if (text == null) return;
      const trimmed = text.trimStart();
      if (SKIP_PREFIXES.some((p) => trimmed.startsWith(p))) return;
      ensureConv().user(ms, text);
      started = true;
    },
    end() {
      if (subagent && started && firstTs != null) builder.countSubagentRun(firstTs);
      conv?.end();
    },
  };
}

// Parse ~/.claude/history.jsonl lines, skipping sessions already processed from projects/.
// Real schema: { display, pastedContents, timestamp (epoch ms), project, sessionId }
export function claudeCodeHistory(builder, { seenSessions = new Set(), seenDays = new Set() } = {}) {
  const convs = new Map();

  return {
    feedLine(line) {
      if (!line || line.length < 10) return;
      let o;
      try { o = JSON.parse(line); } catch { return; }
      const rawTs = o.timestamp;
      const ms = typeof rawTs === 'number' ? rawTs : Date.parse(rawTs);
      if (!Number.isFinite(ms)) return;
      const sid = typeof o.sessionId === 'string' && o.sessionId ? o.sessionId : null;
      if (sid && seenSessions.has(sid)) return;
      const dk = dayKey(ms);
      if (!sid && seenDays.has(dk)) return;
      const text = typeof o.display === 'string' ? o.display : '';
      if (!text.trim()) return;
      const trimmed = text.trimStart();
      if (SKIP_PREFIXES.some((p) => trimmed.startsWith(p))) return;
      const proj = projectLabel(o.project);
      const key = sid || `${dk}::${proj || ''}`;
      let conv = convs.get(key);
      if (!conv) {
        conv = builder.conversation('code', proj);
        convs.set(key, conv);
      }
      conv.user(ms, text);
    },
    end() {
      for (const conv of convs.values()) conv.end();
      convs.clear();
    },
  };
}

// Fill missing days (not present in projects/ or history.jsonl) from ~/.claude/stats-cache.json.
// Never double-counts days already covered by more detailed sources.
export function applyStatsCache(summary, cache, seenDays = new Set()) {
  if (!cache || typeof cache !== 'object') return summary;
  const yearPrefix = `${summary.year}-`;
  const covered = new Set([...seenDays, ...Object.keys(summary.days || {})]);
  const addedDays = new Set();

  const ensureCodeSrc = () => {
    summary.sources.code ||= { conversations: 0, userMessages: 0, assistantMessages: 0 };
    return summary.sources.code;
  };

  if (Array.isArray(cache.dailyActivity)) {
    for (const entry of cache.dailyActivity) {
      const date = typeof entry?.date === 'string' ? entry.date : '';
      if (!date.startsWith(yearPrefix) || covered.has(date)) continue;
      const msgs = Number(entry.messageCount) || 0;
      const sess = Number(entry.sessionCount) || 0;
      const tools = Number(entry.toolCallCount) || 0;
      if (msgs <= 0 && sess <= 0 && tools <= 0) continue;

      const ms = Date.parse(`${date}T12:00:00`);
      if (!Number.isFinite(ms)) continue;
      const d = new Date(ms);
      const src = ensureCodeSrc();

      if (msgs > 0) {
        summary.days[date] = (summary.days[date] || 0) + msgs;
        summary.userMessages += msgs;
        src.userMessages += msgs;
        summary.months[d.getMonth()] += msgs;
        summary.weekdays[d.getDay()] += msgs;
      }
      if (sess > 0) {
        summary.conversations += sess;
        src.conversations += sess;
        summary.sittings += sess;
        summary.activeMinutes += sess * 2;
      } else if (msgs > 0) {
        summary.activeMinutes += 2;
      }
      if (tools > 0) {
        summary.tools.Other = (summary.tools.Other || 0) + tools;
      }
      summary.first = summary.first == null ? ms : Math.min(summary.first, ms);
      summary.last = summary.last == null ? ms : Math.max(summary.last, ms);
      addedDays.add(date);
    }
  }

  if (Array.isArray(cache.dailyModelTokens)) {
    for (const entry of cache.dailyModelTokens) {
      const date = typeof entry?.date === 'string' ? entry.date : '';
      if (!date.startsWith(yearPrefix) || covered.has(date)) continue;
      const byModel = entry.tokensByModel;
      if (!byModel || typeof byModel !== 'object') continue;
      for (const [modelId, val] of Object.entries(byModel)) {
        if (!modelId || modelId.startsWith('<')) continue;
        if (typeof val === 'number' && val > 0) {
          summary.tokens.estimated += val;
          summary.models[modelId] = (summary.models[modelId] || 0) + 1;
        } else if (val && typeof val === 'object') {
          const inp = Number(val.inputTokens ?? val.input_tokens) || 0;
          const out = Number(val.outputTokens ?? val.output_tokens) || 0;
          const cr = Number(val.cacheReadInputTokens ?? val.cache_read_input_tokens) || 0;
          const cw = Number(val.cacheCreationInputTokens ?? val.cache_creation_input_tokens) || 0;
          if (inp + out + cr + cw > 0) {
            summary.tokens.input += inp;
            summary.tokens.output += out;
            summary.tokens.cacheRead += cr;
            summary.tokens.cacheWrite += cw;
            summary.models[modelId] = (summary.models[modelId] || 0) + 1;
          }
        }
      }
      if (!addedDays.has(date)) {
        const ms = Date.parse(`${date}T12:00:00`);
        if (Number.isFinite(ms)) {
          summary.first = summary.first == null ? ms : Math.min(summary.first, ms);
          summary.last = summary.last == null ? ms : Math.max(summary.last, ms);
        }
      }
    }
  }

  return summary;
}

export function sessionIdFromPath(path) {
  const m = String(path || '').match(/([0-9a-f-]{36})\.jsonl$/i);
  return m ? m[1] : null;
}

// Split a stream of text chunks into lines.
export function lineSplitter(onLine) {
  let rest = '';
  return {
    push(chunk) {
      rest += chunk;
      let i;
      while ((i = rest.indexOf('\n')) >= 0) {
        onLine(rest.slice(0, i));
        rest = rest.slice(i + 1);
      }
    },
    end() {
      if (rest) onLine(rest);
      rest = '';
    },
  };
}

export function isSubagentPath(path) {
  return /[\\/]subagents[\\/][^\\/]+\.jsonl$/i.test(path);
}
