# Unofficial Claude Wrapped

**Your year with Claude, story style.** Chats, Claude Code sessions, models, tokens, streaks, your **Claude Hero**, a roast of your prompt sins, and a **Wrapped Party** to compare with friends.

**▶ Try it: https://nevzatius.github.io/claude-wrapped/** · [Türkçe README](README.tr.md)

> Unofficial community project. Not affiliated with, endorsed by, or sponsored by Anthropic.

## Privacy first
- Everything runs **100% locally in your browser**. No server, no analytics, no uploads. The page enforces a strict Content-Security-Policy (`connect-src 'none'`), so it cannot send your data anywhere.
- No message text, file paths, or chat titles ever appear on the share card or in friend codes; they contain only aggregate numbers.
- Zero external dependencies. Plain HTML, CSS, and ES modules.

## How to use
Open the site and add one or more sources (or click **Try with sample data** to preview immediately):

| Source | How |
|---|---|
| **Claude Code** | Click *Copy path & pick folder* and select `~/.claude` (Windows: `%USERPROFILE%\.claude`), or drag the `.claude` folder onto the page. It reads `projects/`, plus `history.jsonl` and `stats-cache.json` without double-counting to recover older deleted sessions. |
| **claude.ai** | Settings → Privacy → **Export data**. Drop the zip file from the email. |
| **Terminal** | `node scan/scan.mjs` → drop the generated `wrapped-code.json`. Add `--anon` to hide project names. |

> For a full-year recap, load both your Claude Code folder and your claude.ai export zip together. To keep a full year of local transcripts next time, set `"cleanupPeriodDays": 365` in `~/.claude/settings.json`.

## What you get
1. Totals: chats, messages, hours together
2. claude.ai vs Claude Code split
3. Model quiz + animated model race
4. Live falling **Token Mountain** simulation & ghosted chats
5. Projects, peak hour, streak, busiest day, month-by-month chart, comeback month
6. Toolbox, sub-agents, and external AI calls
7. **Prompt sins**: "make no mistakes" prayers, CAPS shouting, the "still not working" loop, bribes, "ultrathink", politeness, and how many times Claude said "You're absolutely right!"
8. **Your Claude Hero**: 10 archetypes with custom SVG badges
9. Animated story transitions with an interactive roaming mascot, background music, and sound effects (with mute toggle)
10. 1080×1920 PNG share card + one-click summary copy
11. **Wrapped Party**: serverless friend comparison with invite codes, awards, and a leaderboard

## Develop
```bash
python -m http.server 5188
npm test
node scan/scan.mjs --year 2026
```
- Add a language: copy the `en` block in `src/i18n.js`, translate the values, and add a button in `index.html`.
- Add a hero: add a scorer in `src/core/heroes.js`, strings in `src/i18n.js`, a badge in `src/badges.js`, and a test in `test/core.test.js`.

## Known limits
- The claude.ai export format is undocumented; if model names or token counts are absent, tokens are estimated (`characters ÷ 4`).
- Roast detection uses phrase matching in Turkish and English.

MIT License.
