// Browser-side loading of the three data sources into summaries.
import { createBuilder } from './core/summary.js';
import { claudeCodeSession, claudeCodeHistory, applyStatsCache, sessionIdFromPath, lineSplitter, isSubagentPath } from './core/claudecode.js';
import { readClaudeAiExport } from './core/claudeai.js';
import { readExportZip } from './core/unzip.js';

async function streamLines(file, onLine) {
  const split = lineSplitter(onLine);
  const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    split.push(value);
  }
  split.end();
}

// files: FileList from <input webkitdirectory> (or dropped .jsonl / stats-cache.json files)
export async function loadClaudeCodeFiles(files, year, onProgress = () => {}) {
  const minTime = new Date(year, 0, 1).getTime() - 86400000;
  const all = [...files];
  const rel = (f) => (f.webkitRelativePath || f.name || '').replace(/\\/g, '/');

  // Detect optional root-level history.jsonl and stats-cache.json alongside projects/
  const historyFile = all.find((f) => /(^|\/)history\.jsonl$/i.test(rel(f)));
  const statsFile = all.find((f) => /(^|\/)stats-cache\.json$/i.test(rel(f)));

  let list = all.filter((f) => f !== historyFile && f.name.endsWith('.jsonl') && f.lastModified >= minTime);
  const inProjects = list.filter((f) => /(^|\/)projects\//.test(rel(f)));
  if (inProjects.length) list = inProjects;

  const builder = createBuilder({ year });
  const seenSessions = new Set();
  const totalSteps = list.length + (historyFile ? 1 : 0) + (statsFile ? 1 : 0);
  let i = 0;

  // 1. Primary source: projects/**/*.jsonl (richest detail)
  for (const f of list) {
    i += 1;
    onProgress(i, totalSteps);
    const path = rel(f);
    const pathSid = !isSubagentPath(path) ? sessionIdFromPath(path) : null;
    if (pathSid) seenSessions.add(pathSid);
    const session = claudeCodeSession(builder, {
      subagent: isSubagentPath(path),
      onSessionId: (sid) => seenSessions.add(sid),
    });
    try { await streamLines(f, (l) => session.feedLine(l)); } catch { /* skip unreadable file */ }
    session.end();
  }

  // 2. Secondary source: history.jsonl (recovers prompts from >30d deleted sessions)
  const seenDaysFromProjects = new Set(Object.keys(builder.summary.days));
  if (historyFile) {
    i += 1;
    onProgress(i, totalSteps);
    const hist = claudeCodeHistory(builder, { seenSessions, seenDays: seenDaysFromProjects });
    try { await streamLines(historyFile, (l) => hist.feedLine(l)); } catch { /* skip unreadable file */ }
    hist.end();
  }

  const summary = builder.finish();

  // 3. Tertiary source: stats-cache.json (fills any remaining uncovered days)
  if (statsFile) {
    i += 1;
    onProgress(i, totalSteps);
    try {
      const cache = JSON.parse(await statsFile.text());
      applyStatsCache(summary, cache, new Set(Object.keys(summary.days)));
    } catch { /* skip unreadable cache */ }
  }

  return summary;
}

export async function loadClaudeAiFile(file, year) {
  let convText;
  let projText = null;
  if (/\.zip$/i.test(file.name)) {
    const out = await readExportZip(await file.arrayBuffer());
    convText = out['conversations.json'];
    projText = out['projects.json'] || null;
    if (!convText) throw new Error('conversations.json not found in zip');
  } else {
    convText = await file.text();
  }
  const builder = createBuilder({ year });
  readClaudeAiExport(builder, JSON.parse(convText), projText ? JSON.parse(projText) : []);
  return builder.finish();
}

export async function loadSummaryJson(file, year) {
  const s = JSON.parse(await file.text());
  if (s?.kind !== 'claude-wrapped/code-summary' || s.v !== 1) throw new Error('not a wrapped-code.json');
  if (s.year !== year) throw new Error(`file is for ${s.year}`);
  delete s.kind;
  return s;
}
