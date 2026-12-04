// Browser-side loading of the three data sources into summaries.
import { createBuilder } from './core/summary.js';
import { claudeCodeSession, lineSplitter, isSubagentPath } from './core/claudecode.js';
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

// files: FileList from <input webkitdirectory> (or dropped .jsonl files)
export async function loadClaudeCodeFiles(files, year, onProgress = () => {}) {
  const minTime = new Date(year, 0, 1).getTime() - 86400000;
  const list = [...files].filter((f) => f.name.endsWith('.jsonl') && f.lastModified >= minTime);
  const builder = createBuilder({ year });
  let i = 0;
  for (const f of list) {
    i += 1;
    onProgress(i, list.length);
    const path = f.webkitRelativePath || f.name;
    const session = claudeCodeSession(builder, { subagent: isSubagentPath(path) });
    try { await streamLines(f, (l) => session.feedLine(l)); } catch { /* skip unreadable file */ }
    session.end();
  }
  return builder.finish();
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
