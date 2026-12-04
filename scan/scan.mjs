#!/usr/bin/env node
// Claude Code -> wrapped-code.json (aggregate numbers only; no text, no paths).
// Usage: node scan/scan.mjs [--year 2026] [--dir ~/.claude/projects] [--anon] [--out wrapped-code.json]
import { createReadStream, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createBuilder } from '../src/core/summary.js';
import { claudeCodeSession, claudeCodeHistory, applyStatsCache, sessionIdFromPath, lineSplitter, isSubagentPath } from '../src/core/claudecode.js';
import { derive } from '../src/core/derive.js';
import { pickHeroes, pickRoastTitle } from '../src/core/heroes.js';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const year = Number(opt('--year', new Date().getFullYear()));
const configDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
const dir = opt('--dir', join(configDir, 'projects'));
const rootDir = /[\\/]projects[\\/]?$/i.test(dir) ? dirname(dir) : dir;
const out = opt('--out', 'wrapped-code.json');
const anon = args.includes('--anon');

function walk(d, acc = []) {
  let names = [];
  try { names = readdirSync(d); } catch { return acc; }
  for (const n of names) {
    const p = join(d, n);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, acc);
    else if (n.endsWith('.jsonl') && n !== 'history.jsonl' && st.mtimeMs >= Date.UTC(year, 0, 1) - 86400000) acc.push(p);
  }
  return acc;
}

function readLines(path, sink) {
  return new Promise((resolve) => {
    const split = lineSplitter((l) => sink.feedLine(l));
    createReadStream(path, { encoding: 'utf8', highWaterMark: 1 << 20 })
      .on('data', (c) => split.push(c))
      .on('end', () => { split.end(); sink.end(); resolve(); })
      .on('error', () => { sink.end(); resolve(); });
  });
}

const files = walk(dir);
const historyPath = join(rootDir, 'history.jsonl');
const statsPath = join(rootDir, 'stats-cache.json');
const hasHistory = existsSync(historyPath);
const hasStats = existsSync(statsPath);

if (!files.length && !hasHistory && !hasStats) {
  console.error(`No Claude Code transcripts found in ${dir}`);
  process.exit(1);
}
const builder = createBuilder({ year });
const seenSessions = new Set();
let i = 0;
for (const f of files) {
  i += 1;
  if (process.stderr.isTTY) process.stderr.write(`\rReading ${i}/${files.length}`);
  const sub = isSubagentPath(f);
  const pathSid = !sub ? sessionIdFromPath(f) : null;
  if (pathSid) seenSessions.add(pathSid);
  await readLines(f, claudeCodeSession(builder, { subagent: sub, onSessionId: (sid) => seenSessions.add(sid) }));
}
if (process.stderr.isTTY) process.stderr.write('\n');

const seenDaysFromProjects = new Set(Object.keys(builder.summary.days));
if (hasHistory) {
  await readLines(historyPath, claudeCodeHistory(builder, { seenSessions, seenDays: seenDaysFromProjects }));
}

const summary = builder.finish();
if (hasStats) {
  try {
    const cache = JSON.parse(readFileSync(statsPath, 'utf8'));
    applyStatsCache(summary, cache, new Set(Object.keys(summary.days)));
  } catch { /* skip unreadable cache */ }
}
if (anon) {
  const renamed = {};
  Object.entries(summary.projects).forEach(([k, v], n) => {
    renamed[k === '(scratch)' ? k : `Project ${n + 1}`] = v;
  });
  summary.projects = renamed;
}
writeFileSync(out, JSON.stringify({ kind: 'claude-wrapped/code-summary', ...summary }));

const d = derive(summary);
const h = pickHeroes(d);
console.log(`\n  Claude Code ${year}`);
console.log(`  sessions ${d.conversations} | prompts ${d.userMessages} | ~${d.hours} h | ${d.activeDays} active days`);
console.log(`  top model ${d.topModel} | tokens ${(d.tokens.total / 1e6).toFixed(1)}M | sub-agents ${d.subagents}`);
console.log(`  hero: ${h.hero} (sidekick: ${h.sidekick}) | roast: ${pickRoastTitle(d)}`);
console.log(`  data since ${d.firstDay} (Claude Code deletes old sessions after ~30 days by default)`);
console.log(`\n  Saved ${out} -> drop it on the Wrapped page.\n`);
