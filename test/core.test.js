import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, countMatches, isShouting } from '../src/core/patterns.js';
import { createBuilder, mergeSummaries } from '../src/core/summary.js';
import { claudeCodeSession, claudeCodeHistory, applyStatsCache } from '../src/core/claudecode.js';
import { readClaudeAiExport } from '../src/core/claudeai.js';
import { derive, prettyModel } from '../src/core/derive.js';
import { pickHeroes, pickRoastTitle, HEROES } from '../src/core/heroes.js';
import { encodeProfile, decodeProfile, profileFromDerived, partyAwards } from '../src/core/party.js';
import { listZip, readExportZip } from '../src/core/unzip.js';
import { deflateRawSync } from 'node:zlib';

const has = (k, s) => countMatches(k, normalize(s)) > 0;

test('roast patterns: TR + EN, whole phrases only', () => {
  assert.ok(has('prayer', 'Build me GTA 7. Make no mistakes.'));
  assert.ok(has('prayer', 'LÜTFEN HATA YAPMA'));
  assert.ok(!has('prayer', 'hata yapmadan önce testleri çalıştır'));
  assert.ok(has('fix', 'hâlâ çalışmıyor'));
  assert.ok(!has('fix', 'düzeltme planı hazır mı')); // "düzeltme" is not "düzelt"
  assert.ok(has('polite', 'Teşekkürler!'));
  assert.ok(has('polite', 'İyi, teşekkür ederim'));
  assert.ok(has('absolutelyRight', "You're absolutely right!"));
  assert.ok(!has('insult', 'malzeme listesi'));
  assert.ok(isShouting('NEDEN HALA ÇALIŞMIYOR BU'));
  assert.ok(isShouting('olmadı!!!'));
  assert.ok(!isShouting('Bir API anahtarı'));
});

const ts = (d, h) => new Date(2026, 10, d, h, 0, 0).toISOString();

function codeLines() {
  return [
    { type: 'user', cwd: 'D:\\proj\\demo', timestamp: ts(1, 2), message: { role: 'user', content: 'MAKE NO MISTAKES, BUILD IT' } },
    { type: 'assistant', timestamp: ts(1, 2), message: { id: 'm1', model: 'claude-opus-5-5', content: [{ type: 'thinking', thinking: '' }], usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100 } } },
    { type: 'assistant', timestamp: ts(1, 2), message: { id: 'm1', model: 'claude-opus-5-5', content: [{ type: 'tool_use', name: 'Bash' }], usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100 } } },
    { type: 'user', timestamp: ts(1, 2), message: { role: 'user', content: [{ type: 'tool_result', content: 'still not working' }] } },
    { type: 'user', timestamp: ts(1, 3), message: { role: 'user', content: 'still not working' } },
    { type: 'user', timestamp: ts(1, 3), message: { role: 'user', content: 'hala çalışmıyor' } },
    { type: 'assistant', timestamp: ts(1, 3), message: { id: 'm2', model: 'claude-sonnet-5-5', content: [{ type: 'text', text: "You're absolutely right!" }], usage: { input_tokens: 1, output_tokens: 1 } } },
    { type: 'user', timestamp: ts(1, 3), message: { role: 'user', content: '<command-name>/clear</command-name>' } },
    { type: 'user', timestamp: ts(1, 3), isSidechain: true, message: { role: 'user', content: 'agent prompt' } },
  ].map((o) => JSON.stringify(o));
}

test('Claude Code session parsing', () => {
  const b = createBuilder({ year: 2026 });
  const s = claudeCodeSession(b);
  codeLines().forEach((l) => s.feedLine(l));
  s.end();
  const sum = b.finish();
  assert.equal(sum.userMessages, 3);
  assert.equal(sum.assistantMessages, 2);
  assert.equal(sum.tokens.input, 11); // streamed usage counted once
  assert.equal(sum.tokens.cacheRead, 100);
  assert.deepEqual(sum.tools, { Bash: 1 });
  assert.equal(sum.roast.prayer, 1);
  assert.equal(sum.roast.shout, 1);
  assert.equal(sum.roast.fixChain, 2);
  assert.equal(sum.roast.absolutelyRight, 1);
  assert.deepEqual(Object.keys(sum.projects), ['demo']);
  const json = JSON.stringify(sum);
  assert.ok(!json.includes('MISTAKES') && !json.includes('proj\\\\demo'), 'no text or paths in summary');
});

test('claude.ai export parsing + merge', () => {
  const b = createBuilder({ year: 2026 });
  readClaudeAiExport(b, [
    { uuid: 'c1', created_at: ts(2, 14), chat_messages: [
      { sender: 'human', created_at: ts(2, 14), text: 'Merhaba, lütfen yardım et' },
      { sender: 'assistant', created_at: ts(2, 14), text: 'Tabii ki!' },
    ] },
    { uuid: 'c2', created_at: '2025-03-01T10:00:00Z', chat_messages: [{ sender: 'human', created_at: '2025-03-01T10:00:00Z', text: 'old' }] },
  ]);
  const ai = b.finish();
  assert.equal(ai.conversations, 1); // 2025 chat ignored
  assert.equal(ai.roast.polite, 1);
  assert.ok(ai.tokens.estimated > 0);

  const b2 = createBuilder({ year: 2026 });
  const s = claudeCodeSession(b2);
  codeLines().forEach((l) => s.feedLine(l));
  s.end();
  const merged = mergeSummaries([ai, b2.finish()]);
  assert.equal(merged.userMessages, 4);
  const d = derive(merged);
  assert.equal(d.codeShare, 0.75);
  assert.equal(d.activeDays, 2);
  assert.equal(d.streak.length, 2);
});

test('model names', () => {
  assert.equal(prettyModel('claude-opus-5-5'), 'Opus 5.5');
  assert.equal(prettyModel('claude-3-5-sonnet-20241022'), 'Sonnet 3.5');
  assert.equal(prettyModel('claude-haiku-4-5'), 'Haiku 4.5');
});

// Build a derived-stats object with neutral values, then push one signal.
function base(over = {}) {
  const d = derive(createBuilder({ year: 2026 }).finish());
  return Object.assign(d, {
    userMessages: 1000, conversations: 100, avgPerConversation: 10, longestConversation: 40,
    shortShare: 0.1, activeDays: 60, activeDayShare: 0.3, streak: { length: 5 },
    nightShare: 0.05, weekendShare: 0.28, codeShare: 0.1, hasCode: true, toolsPerMessage: 0.5,
    subagents: 2, distinctModels: 1, models: [{ share: 1 }], smallModelShare: 0.2, webShare: 0.01,
    tokens: { total: 1e6, cacheShare: 0.5 },
  }, over);
}

test('every hero can win', () => {
  const signals = {
    night: { nightShare: 0.5 },
    terminal: { codeShare: 1, toolsPerMessage: 10 },
    endless: { avgPerConversation: 60, longestConversation: 400 },
    spark: { shortShare: 0.7, conversations: 600 },
    marathon: { streak: { length: 60 }, activeDayShare: 1 },
    conductor: { subagents: 400 },
    collector: { distinctModels: 6, models: [{ share: 0.25 }] },
    frugal: { smallModelShare: 1 },
    explorer: { webShare: 0.4 },
    weekend: { weekendShare: 0.8 },
  };
  assert.equal(Object.keys(signals).length, HEROES.length);
  for (const [id, over] of Object.entries(signals)) {
    assert.equal(pickHeroes(base(over)).hero, id, id);
  }
});

test('roast titles', () => {
  const r = (o) => ({ prayer: 0, fix: 0, fixChain: 0, insult: 0, bribe: 0, ultrathink: 0, polite: 0, shout: 0, absolutelyRight: 0,
    prayerRate: 0, shoutRate: 0, insultRate: 0, bribeRate: 0, ultrathinkRate: 0, politeRate: 0, fixRate: 0, ...o });
  assert.equal(pickRoastTitle({ userMessages: 100, roast: r({ prayer: 10, prayerRate: 0.1 }) }), 'prayer');
  assert.equal(pickRoastTitle({ userMessages: 100, roast: r({ polite: 40, politeRate: 0.4 }) }), 'gentleman');
  assert.equal(pickRoastTitle({ userMessages: 100, roast: r({}) }), 'zen');
});

test('party code round-trip and validation', () => {
  const d = base();
  d.year = 2026;
  d.hours = 12; d.peakHour = 3; d.projectCount = 4; d.toolCalls = 50; d.topModel = 'Opus 5.5';
  d.roast = { prayer: 3, shout: 1, insult: 0, bribe: 0, ultrathink: 0, polite: 9, fix: 2, fixChain: 1, absolutelyRight: 4 };
  const p = profileFromDerived(d, pickHeroes(d), 'gentleman', 'Nevzat<script>');
  const code = encodeProfile(p);
  assert.ok(code.startsWith('cw1.'));
  const back = decodeProfile(`https://x.github.io/claude-wrapped/#p=${code}`);
  assert.equal(back.nick, 'Nevzatscript'.slice(0, 20));
  assert.equal(back.polite, 9);
  assert.throws(() => decodeProfile('cw1.bm9wZQ'));
  const tampered = JSON.parse(Buffer.from(code.slice(4), 'base64url').toString());
  tampered[6] = -5;
  assert.throws(() => decodeProfile('cw1.' + Buffer.from(JSON.stringify(tampered)).toString('base64url')));
  const awards = partyAwards([p, { ...p, nick: 'B', polite: 20 }]);
  assert.equal(awards.find((a) => a.award === 'polite').winner.nick, 'B');
});

function makeZip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameBuf = Buffer.from(name);
    const data = deflateRawSync(Buffer.from(text));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18); local.writeUInt16LE(nameBuf.length, 26);
    parts.push(local, nameBuf, data);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20);
    c.writeUInt16LE(nameBuf.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  const buf = Buffer.concat([...parts, cd, end]);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
}

test('zip reader', async () => {
  const zip = makeZip({ 'data/conversations.json': '[{"a":"ğüş"}]', 'users.json': '[]' });
  assert.equal(listZip(zip).length, 2);
  const out = await readExportZip(zip);
  assert.equal(out['conversations.json'], '[{"a":"ğüş"}]');
});

test('projects/ + history.jsonl deduplicates sessionId and adds older prompts', () => {
  const b = createBuilder({ year: 2026 });
  const seenSessions = new Set();
  const s = claudeCodeSession(b, { onSessionId: (sid) => seenSessions.add(sid) });
  // One recent session from projects/ with sessionId = 'sess-recent'
  s.feedLine(JSON.stringify({
    type: 'user',
    sessionId: 'sess-recent',
    cwd: 'D:\\proj\\alpha',
    timestamp: new Date(2026, 10, 10, 14, 0, 0).toISOString(),
    message: { role: 'user', content: 'Build the dashboard please' },
  }));
  s.end();
  assert.ok(seenSessions.has('sess-recent'));

  const seenDays = new Set(Object.keys(b.summary.days));
  const h = claudeCodeHistory(b, { seenSessions, seenDays });
  const histLines = [
    // Duplicate sessionId -> MUST be skipped
    { display: 'Build the dashboard please', pastedContents: {}, timestamp: new Date(2026, 10, 10, 14, 0, 0).getTime(), project: 'D:\\proj\\alpha', sessionId: 'sess-recent' },
    // Older deleted session in same year -> MUST be included (2 prompts in same session)
    { display: 'LÜTFEN HATA YAPMA', pastedContents: {}, timestamp: new Date(2026, 2, 15, 2, 30, 0).getTime(), project: 'D:\\proj\\legacy', sessionId: 'sess-old-1' },
    { display: 'teşekkürler!', pastedContents: {}, timestamp: new Date(2026, 2, 15, 2, 35, 0).getTime(), project: 'D:\\proj\\legacy', sessionId: 'sess-old-1' },
    // Previous year -> MUST be ignored
    { display: 'old year prompt', pastedContents: {}, timestamp: new Date(2025, 5, 1, 10, 0, 0).getTime(), project: 'D:\\proj\\ancient', sessionId: 'sess-2025' },
  ];
  histLines.forEach((o) => h.feedLine(JSON.stringify(o)));
  h.end();

  const sum = b.finish();
  assert.equal(sum.userMessages, 3); // 1 from projects/ + 2 from older history session (duplicate skipped)
  assert.equal(sum.conversations, 2); // sess-recent + sess-old-1
  assert.equal(sum.days['2026-11-10'], 1); // not double-counted
  assert.equal(sum.days['2026-03-15'], 2);
  assert.equal(sum.roast.prayer, 1);
  assert.equal(sum.roast.polite, 3); // "please" + "LÜTFEN" + "teşekkürler"
  assert.ok(sum.projects.alpha && sum.projects.legacy && !sum.projects.ancient);
  const d = derive(sum);
  assert.ok(d.spanDays > 35); // recovers older span so codeNote won't fire unnecessarily
  const json = JSON.stringify(sum);
  assert.ok(!json.includes('Build the dashboard') && !json.includes('HATA YAPMA') && !json.includes('proj\\\\legacy'), 'no raw text or paths in summary');
});

test('stats-cache.json fills missing days without double-counting existing days', () => {
  const b = createBuilder({ year: 2026 });
  const s = claudeCodeSession(b);
  s.feedLine(JSON.stringify({
    type: 'user',
    sessionId: 'sess-1',
    cwd: 'D:\\proj\\alpha',
    timestamp: new Date(2026, 10, 10, 12, 0, 0).toISOString(),
    message: { role: 'user', content: 'hello' },
  }));
  s.end();
  const sum = b.finish();
  assert.equal(sum.days['2026-11-10'], 1);

  const cache = {
    version: 1,
    dailyActivity: [
      // Already covered by projects/ -> MUST be skipped
      { date: '2026-11-10', messageCount: 25, sessionCount: 4, toolCallCount: 40 },
      // Missing earlier day in 2026 -> MUST be added
      { date: '2026-01-20', messageCount: 14, sessionCount: 2, toolCallCount: 18 },
      // Different year -> MUST be ignored
      { date: '2025-12-30', messageCount: 50, sessionCount: 5, toolCallCount: 10 },
    ],
    dailyModelTokens: [
      // Already covered -> MUST be skipped
      { date: '2026-11-10', tokensByModel: { 'claude-opus-4-5': 999999 } },
      // Missing earlier day -> MUST be added
      { date: '2026-01-20', tokensByModel: { 'claude-sonnet-4-5': 120000 } },
    ],
  };

  applyStatsCache(sum, cache, new Set(Object.keys(sum.days)));
  assert.equal(sum.days['2026-11-10'], 1); // unchanged!
  assert.equal(sum.days['2026-01-20'], 14);
  assert.equal(sum.days['2025-12-30'], undefined);
  assert.equal(sum.userMessages, 15);
  assert.equal(sum.conversations, 3); // 1 + 2
  assert.equal(sum.tools.Other, 18);
  assert.equal(sum.tokens.estimated, 120000);
  assert.equal(sum.models['claude-opus-4-5'], undefined);
  assert.equal(sum.models['claude-sonnet-4-5'], 1);
});

test('detects delegated external AI agents (Codex, Antigravity, Gemini) without leaking commands', () => {
  const b = createBuilder({ year: 2026 });
  const s = claudeCodeSession(b);
  const t0 = new Date(2026, 10, 12, 15, 0, 0).toISOString();
  const lines = [
    { type: 'user', sessionId: 'del-1', cwd: 'D:\\proj\\x', timestamp: t0, message: { role: 'user', content: 'review it' } },
    { type: 'assistant', timestamp: t0, message: { id: 'a1', model: 'claude-sonnet-4-5', content: [
      { type: 'tool_use', name: 'Bash', input: { command: 'codex exec "secret prompt text"' } },
      { type: 'tool_use', name: 'Bash', input: { command: 'agy chat "check ui"' } },
      { type: 'tool_use', name: 'mcp__gemini__ask', input: { prompt: 'hello' } },
      // File path mentioning codex should NOT be counted as a CLI call
      { type: 'tool_use', name: 'Bash', input: { command: 'cat ./notes/codex-guide.md' } },
    ] } },
  ];
  lines.forEach((o) => s.feedLine(JSON.stringify(o)));
  s.end();
  const sum = b.finish();
  assert.deepEqual(sum.delegates, { Codex: 1, Antigravity: 1, Gemini: 1 });
  const d = derive(sum);
  assert.equal(d.delegates.length, 3);
  assert.ok(!JSON.stringify(sum).includes('secret prompt text'), 'no command text in summary');
});
