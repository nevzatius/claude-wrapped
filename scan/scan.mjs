#!/usr/bin/env node
// Claude Code -> wrapped-code.json (aggregate numbers only; no text, no paths).
// Usage: node scan/scan.mjs [--year 2026] [--dir ~/.claude/projects] [--anon] [--out wrapped-code.json]
import { createReadStream, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createBuilder } from '../src/core/summary.js';
import { claudeCodeSession, lineSplitter, isSubagentPath } from '../src/core/claudecode.js';
import { derive } from '../src/core/derive.js';
import { pickHeroes, pickRoastTitle } from '../src/core/heroes.js';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const year = Number(opt('--year', new Date().getFullYear()));
const dir = opt('--dir', join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects'));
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
    else if (n.endsWith('.jsonl') && st.mtimeMs >= Date.UTC(year, 0, 1) - 86400000) acc.push(p);
  }
  return acc;
}

function readFile(path, session) {
  return new Promise((resolve) => {
    const split = lineSplitter((l) => session.feedLine(l));
    createReadStream(path, { encoding: 'utf8', highWaterMark: 1 << 20 })
      .on('data', (c) => split.push(c))
      .on('end', () => { split.end(); session.end(); resolve(); })
      .on('error', () => { session.end(); resolve(); });
  });
}

const files = walk(dir);
if (!files.length) {
  console.error(`No Claude Code transcripts found in ${dir}`);
  process.exit(1);
}
const builder = createBuilder({ year });
let i = 0;
for (const f of files) {
  i += 1;
  if (process.stderr.isTTY) process.stderr.write(`\rReading ${i}/${files.length}`);
  await readFile(f, claudeCodeSession(builder, { subagent: isSubagentPath(f) }));
}
if (process.stderr.isTTY) process.stderr.write('\n');
const summary = builder.finish();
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
