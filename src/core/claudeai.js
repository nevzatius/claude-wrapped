// claude.ai data export (Settings > Privacy > Export data): conversations.json
// The schema is not officially documented, so every field is read defensively.

function messageText(m) {
  if (typeof m?.text === 'string' && m.text) return m.text;
  if (Array.isArray(m?.content)) {
    return m.content.filter((b) => b && (b.type === 'text' || typeof b.text === 'string')).map((b) => b.text || '').join('\n');
  }
  return '';
}

function toolNames(m) {
  if (!Array.isArray(m?.content)) return [];
  return m.content.filter((b) => b?.type === 'tool_use' && b.name).map((b) => String(b.name));
}

// projects: optional array from projects.json, used to label project chats
export function readClaudeAiExport(builder, conversations, projects = []) {
  if (!Array.isArray(conversations)) throw new Error('conversations.json: expected an array');
  const projectNames = new Map();
  for (const p of Array.isArray(projects) ? projects : []) {
    if (p?.uuid) projectNames.set(p.uuid, p.name || null);
  }
  let seen = 0;
  for (const c of conversations) {
    const projectId = c?.project_uuid || c?.project?.uuid || null;
    const label = projectId ? (projectNames.get(projectId) || c?.project?.name || 'Project') : null;
    const conv = builder.conversation('ai', label);
    const msgs = Array.isArray(c?.chat_messages) ? c.chat_messages : [];
    for (const m of msgs) {
      const ms = Date.parse(m?.created_at || c?.created_at);
      const sender = m?.sender || m?.role;
      if (sender === 'human' || sender === 'user') {
        conv.user(ms, messageText(m));
      } else if (sender === 'assistant') {
        conv.assistant(ms, { model: m?.model || c?.model || null, tools: toolNames(m), text: messageText(m) });
      }
    }
    conv.end();
    seen += 1;
  }
  return seen;
}
