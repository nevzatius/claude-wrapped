// Claude Code transcripts: ~/.claude/projects/<project>/<session>.jsonl
// and sub-agent runs in <session>/subagents/*.jsonl.
// Works in the browser and in Node: feed it lines, it feeds the builder.

const SKIP_PREFIXES = ['<command-', '<local-command', '<system-reminder', '<bash-', '<user-prompt-submit-hook', 'Caveat:', '[Request interrupted'];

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
export function claudeCodeSession(builder, { subagent = false } = {}) {
  let conv = null;
  let started = false;
  const seenMsgIds = new Set();
  let project = null;
  let firstTs = null;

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
      const ms = Date.parse(o.timestamp);
      if (!Number.isFinite(ms)) return;
      if (firstTs == null) firstTs = ms;
      if (!project && o.cwd) project = projectLabel(o.cwd);
      const msg = o.message || {};

      if (o.type === 'assistant') {
        const id = msg.id || o.uuid;
        const content = Array.isArray(msg.content) ? msg.content : [];
        const tools = content.filter((b) => b?.type === 'tool_use').map((b) => (String(b.name || '').startsWith('mcp__') ? 'MCP' : String(b.name || '?')));
        const text = content.filter((b) => b?.type === 'text').map((b) => b.text || '').join('\n');
        const first = !seenMsgIds.has(id);
        seenMsgIds.add(id);
        // Streaming writes one line per content block; usage repeats, so count it once.
        const payload = { model: first ? msg.model : null, usage: first ? msg.usage : null, tools, text };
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
